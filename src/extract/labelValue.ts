import { findBankName } from './banks';
import type { CompiledRule, Target } from './labels';
import { cleanText, looksLikeAccount, looksLikeMoney, normalizeAccount, normalizeStatus } from './normalize';
import type { FieldKey, OcrLine } from './types';
import { GAP } from './types';

/** A raw (not yet normalized) value found for a target. */
export interface Candidate {
  target: Exclude<Target, '_sender' | '_receiver' | '_ignore'>;
  value: string;
  /** 0..1 */
  score: number;
  priority: number;
  line: number;
}

interface LabelHit {
  rule: CompiledRule;
  /** text after the label and its separators */
  rest: string;
  length: number;
}

/** Longest matching label at the start of `text`; ties go to the higher-priority rule. */
export function matchLabel(text: string, rules: CompiledRule[]): LabelHit | null {
  let best: LabelHit | null = null;
  for (const rule of rules) {
    const m = rule.re.exec(text);
    if (!m) continue;
    const length = m[0].length;
    if (
      !best ||
      length > best.length ||
      (length === best.length && rule.priority > best.rule.priority)
    ) {
      best = { rule, rest: text.slice(length).trim(), length };
    }
  }
  return best;
}

/** Lines that end a multi-line value: another label, money, a status banner. */
function isStopLine(text: string, rules: CompiledRule[]): boolean {
  return !!matchLabel(text, rules) || looksLikeMoney(text) || !!normalizeStatus(text);
}

export interface Party {
  name?: string;
  bank?: string;
  account?: string;
}

/**
 * Split party text such as ["BUDI SANTOSO", "BCA - 1234 **** 5678"] or
 * ["1234567890 a/n BUDI"] into name, bank and account.
 */
export function parseParty(parts: string[]): Party {
  const party: Party = {};
  for (const raw of parts) {
    for (let piece of raw.split(/\s{2,}|\s[|/]\s|\s-\s|\s–\s|\(|\)/)) {
      piece = cleanText(piece.replace(/\ba\.?\/n\.?\b|\batas nama\b/gi, ' '));
      if (!piece) continue;
      if (looksLikeAccount(piece)) {
        const acct = normalizeAccount(piece);
        if (acct && !party.account) {
          party.account = acct;
          // "BCA 1234567890" — the remainder may still name the bank or person
          const rest = cleanText(piece.replace(/[\d*•·xX][\d*•·xX\s-]{4,}[\d*xX]/, ' '));
          if (rest) assignNameOrBank(party, rest);
          continue;
        }
      }
      assignNameOrBank(party, piece);
    }
  }
  return party;
}

function assignNameOrBank(party: Party, text: string) {
  const bank = findBankName(text);
  // Treat as a bank when the text is short and mostly the bank name ("Bank BCA", "BRI").
  if (bank && !party.bank && text.replace(/\bbank\b/i, '').trim().split(/\s+/).length <= 3) {
    party.bank = bank.name;
    return;
  }
  if (!party.name && /[A-Za-z]{2,}/.test(text)) party.name = text;
}

/**
 * Walk OCR lines and pull "Label: value" pairs. Handles three layouts seen in bank
 * apps: value on the same line, value on the next line, and grid rows where a line
 * of labels is followed by a line of values.
 */
export function extractLabelValues(lines: OcrLine[], rules: CompiledRule[]): Candidate[] {
  const out: Candidate[] = [];
  const consumed = new Set<number>();

  const push = (target: Candidate['target'], value: string, conf: number, rule: CompiledRule, line: number, weight = 1) => {
    const v = cleanText(value);
    if (!v) return;
    out.push({ target, value: v, score: (conf / 100) * weight, priority: rule.priority, line });
  };

  const pushParty = (kind: '_sender' | '_receiver', parts: string[], conf: number, rule: CompiledRule, line: number) => {
    const p = parseParty(parts);
    const pre = kind === '_sender' ? 'sender' : 'receiver';
    // Party-derived values are less certain than explicitly labelled ones.
    if (p.name) push(`${pre}Name` as FieldKey, p.name, conf, rule, line, 0.85);
    if (p.bank) push(`${pre}Bank` as FieldKey, p.bank, conf, rule, line, 0.85);
    if (p.account) push(`${pre}Account` as FieldKey, p.account, conf, rule, line, 0.85);
  };

  for (let i = 0; i < lines.length; i++) {
    if (consumed.has(i)) continue;
    const line = lines[i];
    const text = line.text.trim();
    if (!text) continue;

    // Grid layout: "Tanggal    Waktu" followed by "14 Des 2026    10:22 WIB"
    const cells = text.split(GAP).map((c) => c.trim()).filter(Boolean);
    if (cells.length >= 2 && i + 1 < lines.length) {
      const hits = cells.map((c) => matchLabel(c, rules));
      const nextCells = lines[i + 1].text.split(GAP).map((c) => c.trim()).filter(Boolean);
      if (hits.every((h) => h && !h.rest) && nextCells.length === cells.length) {
        hits.forEach((h, k) => {
          const t = h!.rule.target;
          if (t === '_ignore') return;
          if (t === '_sender' || t === '_receiver') pushParty(t, [nextCells[k]], lines[i + 1].confidence, h!.rule, i + 1);
          else push(t, nextCells[k], lines[i + 1].confidence, h!.rule, i + 1);
        });
        consumed.add(i + 1);
        continue;
      }
    }

    const hit = matchLabel(text, rules);
    if (!hit) continue;
    const target = hit.rule.target;

    // Collect the value: rest of this line, else the following line(s).
    const isParty = target === '_sender' || target === '_receiver';
    const valueParts: string[] = hit.rest ? [hit.rest] : [];
    let conf = line.confidence;
    // Parties may continue over up to 3 lines (name / bank / account); a plain
    // field only looks at the next line when its own line has no value.
    const maxParts = isParty ? 3 : 1;
    for (let j = i + 1; j < lines.length && valueParts.length < maxParts; j++) {
      const next = lines[j].text.trim();
      if (!next) continue;
      // Never swallow another label. A party stops at money/status lines; a plain
      // field takes them ("Nominal" ⏎ "Rp 100.000").
      if (matchLabel(next, rules) || (isParty && isStopLine(next, rules))) break;
      valueParts.push(next);
      conf = Math.min(conf, lines[j].confidence);
      consumed.add(j);
    }
    if (!valueParts.length || target === '_ignore') continue;

    if (target === '_sender' || target === '_receiver') {
      pushParty(target, valueParts, conf, hit.rule, i);
    } else {
      push(target, valueParts.join(' '), conf, hit.rule, i);
    }
  }
  return out;
}
