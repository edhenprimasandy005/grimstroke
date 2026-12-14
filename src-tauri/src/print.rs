//! Raw ESC/POS output. The frontend builds the bytes; this module only moves them
//! to a printer: an OS print queue (RAW datatype, so the driver doesn't rasterize
//! them), a network printer on port 9100, or a file for debugging.

use std::io::Write;
use std::net::{TcpStream, ToSocketAddrs};
use std::time::Duration;
use tauri::Manager;

#[tauri::command]
pub fn print_tcp(host: String, port: u16, data: Vec<u8>) -> Result<(), String> {
    let addr = (host.as_str(), port)
        .to_socket_addrs()
        .map_err(|e| e.to_string())?
        .next()
        .ok_or("alamat printer tidak valid")?;
    let mut stream = TcpStream::connect_timeout(&addr, Duration::from_secs(5)).map_err(|e| format!("printer tidak terhubung: {e}"))?;
    stream.set_write_timeout(Some(Duration::from_secs(10))).ok();
    stream.write_all(&data).map_err(|e| e.to_string())?;
    stream.flush().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_receipt_file(app: tauri::AppHandle, name: String, data: Vec<u8>) -> Result<String, String> {
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    let safe: String = name.chars().filter(|c| c.is_ascii_alphanumeric() || "-_.".contains(*c)).collect();
    let path = dir.join(if safe.is_empty() { "struk.bin".into() } else { safe });
    std::fs::write(&path, data).map_err(|e| e.to_string())?;
    Ok(path.display().to_string())
}

#[tauri::command]
pub fn list_printers() -> Result<Vec<String>, String> {
    platform::list_printers()
}

#[tauri::command]
pub fn print_raw(printer: String, data: Vec<u8>) -> Result<(), String> {
    platform::print_raw(&printer, &data)
}

#[cfg(not(windows))]
mod platform {
    use std::io::Write;
    use std::process::{Command, Stdio};

    /// CUPS: `lpstat -e` lists destination names.
    pub fn list_printers() -> Result<Vec<String>, String> {
        let out = Command::new("lpstat").arg("-e").output().map_err(|e| e.to_string())?;
        Ok(String::from_utf8_lossy(&out.stdout).lines().map(str::trim).filter(|l| !l.is_empty()).map(String::from).collect())
    }

    /// `lp -o raw` passes the ESC/POS bytes through without filtering.
    pub fn print_raw(printer: &str, data: &[u8]) -> Result<(), String> {
        let mut child = Command::new("lp")
            .args(["-d", printer, "-o", "raw"])
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|e| e.to_string())?;
        child.stdin.take().ok_or("lp stdin")?.write_all(data).map_err(|e| e.to_string())?;
        let out = child.wait_with_output().map_err(|e| e.to_string())?;
        if out.status.success() {
            Ok(())
        } else {
            Err(String::from_utf8_lossy(&out.stderr).trim().to_string())
        }
    }
}

#[cfg(windows)]
mod platform {
    use windows::core::{PCWSTR, PWSTR};
    use windows::Win32::Graphics::Printing::{
        ClosePrinter, EndDocPrinter, EndPagePrinter, EnumPrintersW, OpenPrinterW, StartDocPrinterW, StartPagePrinter,
        WritePrinter, DOC_INFO_1W, PRINTER_ENUM_CONNECTIONS, PRINTER_ENUM_LOCAL, PRINTER_HANDLE, PRINTER_INFO_4W,
    };

    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    pub fn list_printers() -> Result<Vec<String>, String> {
        unsafe {
            let flags = PRINTER_ENUM_LOCAL | PRINTER_ENUM_CONNECTIONS;
            let (mut needed, mut count) = (0u32, 0u32);
            // First call reports the buffer size.
            let _ = EnumPrintersW(flags, PCWSTR::null(), 4, None, &mut needed, &mut count);
            if needed == 0 {
                return Ok(vec![]);
            }
            let mut buf = vec![0u8; needed as usize];
            EnumPrintersW(flags, PCWSTR::null(), 4, Some(&mut buf), &mut needed, &mut count).map_err(|e| e.to_string())?;
            let infos = std::slice::from_raw_parts(buf.as_ptr() as *const PRINTER_INFO_4W, count as usize);
            Ok(infos.iter().filter_map(|i| i.pPrinterName.to_string().ok()).collect())
        }
    }

    pub fn print_raw(printer: &str, data: &[u8]) -> Result<(), String> {
        let name = wide(printer);
        let mut doc_name = wide("Struk Transfer");
        let mut datatype = wide("RAW");
        unsafe {
            let mut handle = PRINTER_HANDLE::default();
            OpenPrinterW(PCWSTR(name.as_ptr()), &mut handle, None).map_err(|e| format!("printer tidak ditemukan: {e}"))?;
            let result = (|| {
                let info = DOC_INFO_1W {
                    pDocName: PWSTR(doc_name.as_mut_ptr()),
                    pOutputFile: PWSTR::null(),
                    pDatatype: PWSTR(datatype.as_mut_ptr()),
                };
                if StartDocPrinterW(handle, 1, &info as *const DOC_INFO_1W as *const _) == 0 {
                    return Err("StartDocPrinter gagal".to_string());
                }
                let ok = StartPagePrinter(handle).as_bool() && {
                    let mut written = 0u32;
                    WritePrinter(handle, data.as_ptr() as *const _, data.len() as u32, &mut written).as_bool()
                        && written as usize == data.len()
                };
                let _ = EndPagePrinter(handle);
                let _ = EndDocPrinter(handle);
                if ok { Ok(()) } else { Err("gagal mengirim data ke printer".to_string()) }
            })();
            let _ = ClosePrinter(handle);
            result
        }
    }
}
