# LuauVM Obfuscator & Roblox Runner

Tam Luau sözdizimi desteği (`--!strict`, tip tanımları, `::` cast, `+=`, `//`, string interpolation, `continue`, jenerik `for`), 3 turlu LCG + S-Box + Feistel şifrelemeli sanal makine (VM), **Double VMify (VM²)**, gizli anti-tamper (`hell nah`) koruması ve tarayıcı içi **Roblox Studio + Fengari Lua Runner** arayüzü.

## Proje Yapısı

```text
.
├── .github/workflows/pages.yml  # Otomatik test + GitHub Pages deploy iş akışı
├── .nojekyll                    # Jekyll işlemeyi devre dışı bırakır
├── index.html                   # Ana arayüz
├── src/
│   ├── obfuscator_engine.js     # Luau Lexer, Parser, VM Compiler & Şifreleme Motoru
│   ├── app.js                   # UI kontrolcüsü, Roblox Studio shim & Lua Runner
│   └── styles.css               # Arayüz stilleri
└── tests/
    └── run_tests.js             # Node.js motor doğrulama testleri
```

## GitHub Pages ile Yayınlama

1. Bu klasördeki tüm dosyaları (`.github` klasörü dahil) GitHub reponun ana dizinine yükle (`main` veya `master` dalına pushla).
2. Reponda **Settings → Pages** bölümüne git.
3. **Build and deployment → Source** seçeneğini **GitHub Actions** olarak değiştir.
4. `.github/workflows/pages.yml` her push'ta önce `node tests/run_tests.js` testlerini çalıştırır, ardından siteyi otomatik olarak GitHub Pages'e yayınlar.
