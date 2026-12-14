# Struk Transfer

Desktop app (Tauri + React) that reads a bank transfer screenshot from any Indonesian
bank or e-wallet, lets you check the data, and prints a clean receipt on a 58 mm or
80 mm ESC/POS thermal printer with your shop name as header and a custom footer.

OCR runs **offline** (Tesseract, Indonesian + English). Optionally, an Anthropic API key
enables Claude as a fallback (`Otomatis`) or primary (`Selalu AI`) reader.

## Develop

```bash
pnpm install           # also copies OCR models into public/ocr
pnpm dev               # UI in the browser (prints save a .bin file)
pnpm tauri dev         # desktop app (needs Rust: https://rustup.rs)
pnpm test              # parser, layout, ESC/POS and real-OCR tests
pnpm ocr shot.png      # print OCR rows + parsed fields for a screenshot
pnpm tauri build       # installers (.msi/.exe on Windows, .dmg on macOS)
```

## How a receipt is read

`src/ocr` → preprocess (upscale, grayscale, dark-mode invert, contrast) → Tesseract →
words regrouped into visual rows (`rows.ts`, keeps "Label ... value" together).

`src/extract/parse.ts` → detect the bank (`detectBank.ts`) → match labels from the bank
profile plus the universal Indonesian label list (`labels.ts`) → normalize values
(`normalize.ts`: Rp amounts, Indonesian dates, OCR digit fixes) → generic fallbacks and
amount/fee/total arithmetic (`generic.ts`).

Every field carries a confidence; low ones are highlighted in the review form and nothing
prints without the user seeing the data. Each processed image is kept in history.

## Adding or tuning a bank

1. Run `pnpm ocr path/to/screenshot.png` and look at the rows and fields.
2. Add or edit `src/extract/profiles/<bank>.ts`: labels the bank uses → field.
   Bank names/aliases for detection live in `src/extract/banks.ts`.
3. Copy the printed rows (with their ` 92 | ` confidence prefix) into
   `tests/fixtures/<bank>.txt` and add expectations to `tests/parse.test.ts`.
   Put the screenshot in `tests/fixtures/images/` and add it to
   `tests/ocr.integration.test.ts` for an end-to-end check.

`pnpm ocr` runs the same preprocessing as the app (`src/ocr/enhance.ts`, via sharp
instead of a canvas), so what it prints is what the app reads.

## Printing

Settings → Printer: an installed printer (USB/Bluetooth driver; bytes are sent RAW),
a network printer (IP, port 9100), or "file" to save the ESC/POS bytes for testing.
