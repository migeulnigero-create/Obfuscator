use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn encrypt_vm_payload(
    raw_bytes: &[u8],
    sbox: &[u8],
    master_key: u32,
    lcg_a: u32,
    lcg_c: u32,
    stream_mul: u32,
    feistel_key1: u32,
    feistel_key2: u32,
    chk_init: u32,
    chk_prime: u32,
) -> Vec<u8> {
    let n = raw_bytes.len();
    let mut checksum = chk_init & 0xFFFFF;
    for &b in raw_bytes {
        checksum = (checksum ^ (b as u32)) & 0xFFFFF;
        checksum = checksum.wrapping_mul(chk_prime) & 0xFFFFF;
    }

    let mut enc = Vec::with_capacity(n + 4);
    let mut ks = master_key & 0xFFFFF;
    for (i, &b) in raw_bytes.iter().enumerate() {
        ks = (ks.wrapping_mul(lcg_a).wrapping_add(lcg_c)) & 0xFFFFF;
        let mask = (((ks >> 12) ^ ((i as u32).wrapping_mul(stream_mul))) & 0xFF) as u8;
        let sub = sbox.get((b ^ mask) as usize).copied().unwrap_or(b ^ mask);
        enc.push(sub);
    }

    if n > 1 {
        for i in 1..n {
            let add = enc[i - 1].wrapping_add((feistel_key1 & 0xFF) as u8);
            enc[i] ^= add;
        }
        for i in (0..n - 1).rev() {
            let add = enc[i + 1].wrapping_add((feistel_key2 & 0xFF) as u8);
            enc[i] ^= add;
        }
    }

    enc.extend_from_slice(&checksum.to_le_bytes());
    enc
}

#[wasm_bindgen]
pub fn base64_encode_custom(bytes: &[u8], alpha: &[u8]) -> String {
    if alpha.len() < 64 {
        return String::new();
    }
    let mut out = String::with_capacity(((bytes.len() + 2) / 3) * 4);
    let mut i = 0;
    while i < bytes.len() {
        let b0 = bytes[i] as u32;
        let b1 = if i + 1 < bytes.len() { bytes[i + 1] as u32 } else { 0 };
        let b2 = if i + 2 < bytes.len() { bytes[i + 2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;

        out.push(alpha[((n >> 18) & 63) as usize] as char);
        out.push(alpha[((n >> 12) & 63) as usize] as char);
        out.push(alpha[((n >> 6) & 63) as usize] as char);
        out.push(alpha[(n & 63) as usize] as char);
        i += 3;
    }
    out
}
