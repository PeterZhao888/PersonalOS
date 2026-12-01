use std::{ptr::null_mut, slice, sync::Mutex};
use windows_sys::Win32::{
    Foundation::{GetLastError, ERROR_NOT_FOUND},
    Security::Credentials::*,
};

const TEMPLATE_TARGET: &str = "PersonalOS.Template/Market/GoldAPI";

pub enum Store {
    Windows,
    Isolated(Mutex<Option<String>>),
}

impl Store {
    pub fn new(isolated: bool) -> Self {
        if isolated {
            Self::Isolated(Mutex::new(None))
        } else {
            Self::Windows
        }
    }

    pub fn read(&self) -> Result<Option<String>, &'static str> {
        match self {
            Self::Windows => read(TEMPLATE_TARGET),
            Self::Isolated(value) => value.lock().map(|key| key.clone()).map_err(|_| "credential_storage"),
        }
    }

    pub fn save(&self, key: Option<&str>) -> Result<(), &'static str> {
        if key.is_some_and(|value| !valid(value)) {
            return Err("invalid_key");
        }
        match self {
            Self::Windows => save(TEMPLATE_TARGET, key),
            Self::Isolated(value) => {
                *value.lock().map_err(|_| "credential_storage")? = key.map(str::to_owned);
                Ok(())
            }
        }
    }
}

pub fn valid(value: &str) -> bool {
    (8..=256).contains(&value.len()) && value.bytes().all(|b| b.is_ascii_graphic())
}

fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain([0]).collect()
}

fn read(target: &str) -> Result<Option<String>, &'static str> {
    let mut raw: *mut CREDENTIALW = null_mut();
    // CredReadW returns an owned allocation, which is always released below.
    unsafe {
        if CredReadW(wide(target).as_ptr(), CRED_TYPE_GENERIC, 0, &mut raw) == 0 {
            return if GetLastError() == ERROR_NOT_FOUND {
                Ok(None)
            } else {
                Err("credential_storage")
            };
        }
        let credential = &*raw;
        let result = if credential.CredentialBlobSize == 0 || credential.CredentialBlob.is_null() {
            Err("credential_storage")
        } else {
            let bytes = slice::from_raw_parts(
                credential.CredentialBlob,
                credential.CredentialBlobSize as usize,
            );
            std::str::from_utf8(bytes)
                .ok()
                .filter(|value| valid(value))
                .map(|value| Some(value.to_owned()))
                .ok_or("credential_storage")
        };
        CredFree(raw.cast());
        result
    }
}

fn save(target: &str, key: Option<&str>) -> Result<(), &'static str> {
    let mut target = wide(target);
    // The Windows Credential Manager copies these buffers during the synchronous call.
    unsafe {
        if let Some(key) = key {
            let credential = CREDENTIALW {
                Type: CRED_TYPE_GENERIC,
                TargetName: target.as_mut_ptr(),
                CredentialBlobSize: key.len() as u32,
                CredentialBlob: key.as_ptr().cast_mut(),
                Persist: CRED_PERSIST_LOCAL_MACHINE,
                ..Default::default()
            };
            if CredWriteW(&credential, 0) == 0 {
                return Err("credential_storage");
            }
        } else if CredDeleteW(target.as_ptr(), CRED_TYPE_GENERIC, 0) == 0
            && GetLastError() != ERROR_NOT_FOUND
        {
            return Err("credential_storage");
        }
    }
    Ok(())
}
