# LuauVM Obfuscator & Rust/WASM Runner

Rust + WebAssembly hızlandırmalı, Web Worker tabanlı (UI dondurmayan), tam Luau sözdizimi destekli VM obfuscator ve tarayıcı içi Roblox Studio Runner.

## Öne Çıkan Özellikler
- **Rust + WebAssembly (`rust-core/`)**: 3 turlu LCG + S-Box + Feistel şifreleme ve özel Base64 kodlama WASM üzerinde çalışır.
- **Web Worker (`src/worker.js`)**: Hem obfuscation hem Fengari Lua VM çalıştırma arka plan thread'inde yürür; site kasmaz.
- **Tam Özelleştirme**: `varPrefix` (ör. `"yazı"` -> `yazi_...`), 5 değişken stili (`lIlI`, `random`, `hex`, `underscore`, `short`), uzunluk, sahte opcode sayısı, decoy prototype sayısı, özel tamper mesajı ve watermark.
- **Gelişmiş Koruma**: Double VMify (`VM²`), gizli Anti-Tamper, Anti-Hook (`debug.getinfo` / fonksiyon bütünlüğü) ve Anti-Dump (bytecode bellek temizleme).

## GitHub Pages ile Yayınlama
1. Tüm dosyaları (`.github` ve `rust-core` dahil) GitHub reponun ana dizinine yükle.
2. **Settings → Pages → Source** ayarını **GitHub Actions** yap.
3. `.github/workflows/pages.yml` otomatik olarak Rust WASM'ı derler, `tests/run_tests.js` testlerini çalıştırır ve Pages'e yayınlar.
