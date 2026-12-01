use crate::personal::{validation, Failure};
use std::{
    io::Read,
    path::{Component, Path, PathBuf},
};

pub enum OpenTarget {
    Folder(String),
    Url(String),
    Document(String),
}

pub fn local_path(path: &Path) -> bool {
    path.is_absolute()
        && path.to_str().is_some_and(validation::project_path)
        && {
            #[cfg(windows)]
            {
                matches!(path.components().next(), Some(Component::Prefix(prefix)) if matches!(prefix.kind(), std::path::Prefix::Disk(_)))
            }
            #[cfg(not(windows))]
            {
                matches!(path.components().next(), Some(Component::RootDir))
            }
        }
}

pub fn real_path(path: &Path) -> Result<PathBuf, Failure> {
    if !local_path(path) {
        return Err(Failure::invalid("请选择本机磁盘上的绝对路径。"));
    }
    let path = path
        .canonicalize()
        .map_err(|_| Failure::invalid("路径不存在或当前无法访问。"))?;
    #[cfg(windows)]
    let path = {
        let text = path
            .to_str()
            .ok_or_else(|| Failure::invalid("当前路径无法打开。"))?;
        PathBuf::from(text.strip_prefix(r"\\?\").unwrap_or(text))
    };
    if !local_path(&path) {
        return Err(Failure::invalid("该路径指向非本机位置。"));
    }
    Ok(path)
}

pub fn open(target: OpenTarget, parent: isize) -> Result<(), Failure> {
    let address = match target {
        OpenTarget::Folder(value) => {
            let path = real_path(Path::new(&value))?;
            if !path.is_dir() {
                return Err(Failure::invalid("已关联的路径不是文件夹。"));
            }
            path.to_string_lossy().into_owned()
        }
        OpenTarget::Url(value) => {
            if !validation::project_url(&value) {
                return Err(Failure::invalid("请选择有效的 HTTP 或 HTTPS 链接。"));
            }
            url::Url::parse(&value)
                .expect("URL already parsed")
                .to_string()
        }
        OpenTarget::Document(value) => {
            let path = real_path(Path::new(&value))?;
            if !path.is_file()
                || !path
                    .extension()
                    .and_then(|extension| extension.to_str())
                    .is_some_and(|extension| {
                        [
                            "md", "markdown", "txt", "pdf", "csv", "tsv", "docx", "xlsx", "pptx",
                            "png", "jpg", "jpeg", "webp", "gif",
                        ]
                        .contains(&extension.to_ascii_lowercase().as_str())
                    })
            {
                return Err(Failure::invalid("仅可打开支持的本地文档或图片。"));
            }
            path.to_string_lossy().into_owned()
        }
    };
    platform::open(&address, parent)
}

pub fn select_attachment(parent: isize, cap: usize) -> Result<Option<(String, Vec<u8>)>, Failure> {
    let Some(path) = platform::file(parent, None, None)? else {
        return Ok(None);
    };
    let path = real_path(&path)?;
    let name = path
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| Failure::invalid("附件名称无法读取。"))?
        .to_owned();
    let file = std::fs::File::open(path).map_err(|_| Failure::invalid("无法读取所选附件。"))?;
    if !file
        .metadata()
        .is_ok_and(|meta| meta.is_file() && meta.len() <= cap as u64)
    {
        return Err(Failure::invalid("请选择不超过 20 MiB 的普通文件。"));
    }
    let mut bytes = Vec::new();
    file.take(cap as u64 + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| Failure::invalid("无法读取所选附件。"))?;
    if bytes.len() > cap {
        return Err(Failure::invalid("请选择不超过 20 MiB 的普通文件。"));
    }
    Ok(Some((name, bytes)))
}

pub fn zip_file(parent: isize) -> Result<Option<PathBuf>, Failure> {
    platform::file(parent, Some("zip"), None)?
        .map(|path| real_path(&path))
        .transpose()
}

pub fn directory(parent: isize) -> Result<Option<PathBuf>, Failure> {
    platform::directory(parent)?
        .map(|path| real_path(&path))
        .transpose()
}

pub fn save_destination(
    parent: isize,
    filename: &str,
    app_data: &Path,
) -> Result<Option<PathBuf>, Failure> {
    let leaf = Path::new(filename)
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("导出文件");
    let ext = Path::new(leaf).extension().and_then(|ext| ext.to_str());
    let Some(path) = platform::file(parent, ext, Some(leaf))? else {
        return Ok(None);
    };
    let folder = real_path(
        path.parent()
            .ok_or_else(|| Failure::invalid("选择的保存位置无效。"))?,
    )?;
    let destination = folder.join(
        path.file_name()
            .ok_or_else(|| Failure::invalid("选择的文件名无效。"))?,
    );
    if folder.starts_with(real_path(app_data)?) {
        return Err(Failure::invalid("请选择应用数据目录之外的保存位置。"));
    }
    if destination
        .extension()
        .and_then(|value| value.to_str())
        .map(str::to_ascii_lowercase)
        != ext.map(str::to_ascii_lowercase)
    {
        return Err(Failure::invalid("请保留导出文件的扩展名。"));
    }
    if destination.exists() {
        let actual = real_path(&destination)?;
        if actual != destination || !actual.is_file() {
            return Err(Failure::invalid("请选择普通文件作为保存目标。"));
        }
    }
    Ok(Some(destination))
}

pub fn save(parent: isize, filename: &str, bytes: &[u8], app_data: &Path) -> Result<bool, Failure> {
    let Some(destination) = save_destination(parent, filename, app_data)? else {
        return Ok(false);
    };
    let folder = destination.parent().expect("File destination has a parent");
    let temporary = folder.join(format!(".personalos-{}.partial", crate::assets::new_id()));
    let result = (|| -> std::io::Result<()> {
        use std::io::Write;
        let mut output = std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&temporary)?;
        output.write_all(bytes)?;
        output.sync_all()?;
        drop(output);
        std::fs::rename(&temporary, destination)
    })();
    if result.is_err() {
        let _ = std::fs::remove_file(temporary);
    }
    result.map_err(|_| Failure::invalid("无法写入所选位置。"))?;
    Ok(true)
}

#[cfg(windows)]
mod platform {
    use super::*;
    use std::{
        ffi::OsString,
        os::windows::ffi::{OsStrExt, OsStringExt},
        ptr::{null, null_mut},
    };
    use windows_sys::Win32::{
        System::Com::{CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_APARTMENTTHREADED},
        UI::{
            Controls::Dialogs::{
                CommDlgExtendedError, GetOpenFileNameW, GetSaveFileNameW, OFN_EXPLORER,
                OFN_FILEMUSTEXIST, OFN_HIDEREADONLY, OFN_NOCHANGEDIR, OFN_OVERWRITEPROMPT,
                OFN_PATHMUSTEXIST, OPENFILENAMEW,
            },
            Shell::{
                SHBrowseForFolderW, SHGetPathFromIDListW, ShellExecuteW, BIF_NEWDIALOGSTYLE,
                BIF_RETURNONLYFSDIRS, BROWSEINFOW,
            },
            WindowsAndMessaging::SW_SHOWNORMAL,
        },
    };

    fn wide(value: &str) -> Vec<u16> {
        std::ffi::OsStr::new(value)
            .encode_wide()
            .chain([0])
            .collect()
    }

    fn from_buffer(value: &[u16]) -> PathBuf {
        PathBuf::from(OsString::from_wide(
            &value[..value
                .iter()
                .position(|unit| *unit == 0)
                .unwrap_or(value.len())],
        ))
    }

    pub fn file(
        parent: isize,
        ext: Option<&str>,
        filename: Option<&str>,
    ) -> Result<Option<PathBuf>, Failure> {
        let mut buffer = vec![0; 32768];
        if let Some(filename) = filename {
            let initial = wide(filename);
            buffer[..initial.len()].copy_from_slice(&initial);
        }
        let filter = wide(if ext == Some("zip") {
            "ZIP 备份\0*.zip\0\0"
        } else {
            "所有文件\0*.*\0\0"
        });
        let extension = ext.map(wide);
        let mut dialog = OPENFILENAMEW {
            lStructSize: std::mem::size_of::<OPENFILENAMEW>() as u32,
            hwndOwner: parent as _,
            lpstrFilter: filter.as_ptr(),
            nFilterIndex: 1,
            lpstrFile: buffer.as_mut_ptr(),
            nMaxFile: buffer.len() as u32,
            lpstrDefExt: extension.as_ref().map_or(null(), |value| value.as_ptr()),
            Flags: OFN_EXPLORER
                | OFN_NOCHANGEDIR
                | OFN_PATHMUSTEXIST
                | OFN_HIDEREADONLY
                | if filename.is_some() {
                    OFN_OVERWRITEPROMPT
                } else {
                    OFN_FILEMUSTEXIST
                },
            ..Default::default()
        };
        let success = unsafe {
            if filename.is_some() {
                GetSaveFileNameW(&mut dialog)
            } else {
                GetOpenFileNameW(&mut dialog)
            }
        };
        if success != 0 {
            return Ok(Some(from_buffer(&buffer)));
        }
        if unsafe { CommDlgExtendedError() } == 0 {
            return Ok(None);
        }
        Err(Failure::invalid("Windows 文件选择器暂时不可用。"))
    }

    pub fn directory(parent: isize) -> Result<Option<PathBuf>, Failure> {
        let mut folder = [0; 260];
        let mut label = [0; 260];
        let title = wide("选择本地备份目录");
        let info = BROWSEINFOW {
            hwndOwner: parent as _,
            lpszTitle: title.as_ptr(),
            pszDisplayName: label.as_mut_ptr(),
            ulFlags: BIF_RETURNONLYFSDIRS | BIF_NEWDIALOGSTYLE,
            ..Default::default()
        };
        unsafe {
            let init = CoInitializeEx(null_mut(), COINIT_APARTMENTTHREADED as _);
            if init < 0 {
                return Err(Failure::invalid("Windows 文件夹选择器暂时不可用。"));
            }
            let selected = SHBrowseForFolderW(&info);
            let result =
                !selected.is_null() && SHGetPathFromIDListW(selected, folder.as_mut_ptr()) != 0;
            if !selected.is_null() {
                CoTaskMemFree(selected.cast());
            }
            CoUninitialize();
            Ok(result.then(|| from_buffer(&folder)))
        }
    }

    pub fn open(value: &str, parent: isize) -> Result<(), Failure> {
        let address = wide(value);
        let operation = wide("open");
        let result = unsafe {
            ShellExecuteW(
                parent as _,
                operation.as_ptr(),
                address.as_ptr(),
                null(),
                null(),
                SW_SHOWNORMAL,
            )
        };
        if result as isize <= 32 {
            return Err(Failure::invalid("Windows 无法打开该项。"));
        }
        Ok(())
    }
}

#[cfg(not(windows))]
mod platform {
    use super::*;
    pub fn file(_: isize, _: Option<&str>, _: Option<&str>) -> Result<Option<PathBuf>, Failure> {
        Err(Failure::invalid("文件选择器在 Windows 桌面版可用。"))
    }
    pub fn directory(_: isize) -> Result<Option<PathBuf>, Failure> {
        Err(Failure::invalid("文件夹选择器在 Windows 桌面版可用。"))
    }
    pub fn open(_: &str, _: isize) -> Result<(), Failure> {
        Err(Failure::invalid("请在 Windows 桌面版打开项目关联项。"))
    }
}

#[cfg(windows)]
pub fn parent(window: &tauri::WebviewWindow) -> isize {
    window.hwnd().map_or(0, |handle| handle.0 as isize)
}
#[cfg(not(windows))]
pub fn parent(_: &tauri::WebviewWindow) -> isize {
    0
}
