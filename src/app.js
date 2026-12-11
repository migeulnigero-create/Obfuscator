(function () {
    const PRESETS = {
      roblox_sim: `@native
local function boostCharacter(char: Model, speed: number, jump: number)
  local hum = char:WaitForChild("Humanoid") :: Humanoid
  local root = char:WaitForChild("HumanoidRootPart") :: BasePart
  hum.WalkSpeed = speed
  hum.JumpPower = jump
  root.CFrame = root.CFrame * CFrame.new(0, 10, 0)
  return hum, root
end

local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")
local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")
local character = player.Character or player.CharacterAdded:Wait()

local hum, root = boostCharacter(character, 32, 75)

local gui = Instance.new("ScreenGui")
gui.Name = "SpeedHub"
gui.Parent = playerGui

local frame = Instance.new("Frame")
frame.Name = "MainPanel"
frame.Size = UDim2.fromOffset(260, 140)
frame.BackgroundColor3 = Color3.fromRGB(30, 41, 59)
frame.Parent = gui

local title = Instance.new("TextLabel")
title.Name = "Title"
title.Text = \`Hız: {hum.WalkSpeed} | HP: {hum.Health}\`
title.TextColor3 = Color3.fromRGB(240, 240, 255)
title.Parent = frame

local btn = Instance.new("TextButton")
btn.Name = "BoostBtn"
btn.Text = "Hızı Artır (+8)"
btn.BackgroundColor3 = Color3.fromRGB(79, 70, 229)
btn.Parent = frame

btn.MouseButton1Click:Connect(function()
  hum.WalkSpeed += 8
  title.Text = \`Hız: {hum.WalkSpeed} | HP: {hum.Health}\`
  TweenService:Create(frame, TweenInfo.new(0.25), { BackgroundColor3 = Color3.fromRGB(16, 185, 129) }):Play()
  print("Butona tıklandı! Yeni WalkSpeed:", hum.WalkSpeed)
end)

print("Roblox UI ve Karakter hazır! WalkSpeed:", hum.WalkSpeed)`,
      luau_types: `type PlayerData = { name: string, score: number }
export type Callback = (number) -> string

local function calc(a: number, b: number): number
  local x: number = a // b
  x += 10
  x -= 2
  x *= 3
  return x
end

local name: string = "Gemini"
local res: number = calc(17, 5)
local label = if res > 30 then "high" else "low"
local msg = \`Hello {name}, res={res}, label={label}, hex={0xFF}, bin={0b1010}, sep={1_000}\`
print(msg)`,
      closures: `local function makeCounter(start: number)
  local count = start
  return function(step: number?)
    local s = step or 1
    count += s
    return count
  end
end

local c = makeCounter(10)
print("Sayaç:", c(), c(5), c(2))

local function fib(n: number): number
  if n <= 1 then return n end
  return fib(n - 1) + fib(n - 2)
end
print("fib(10) =", fib(10))`,
      loops: `local out = {}
for i = 1, 10 do
  if i % 2 == 0 then continue end
  if i > 7 then break end
  out[#out + 1] = i
end
print("Tekler:", table.concat(out, ", "))

local dict = { alpha = 10, beta = 20, gamma = 30 }
local sum = 0
for k, v in dict do
  sum += v
end
print("Genelleştirilmiş iterasyon toplamı:", sum)`
    };

    const elInput = document.getElementById('inputCode');
    const elOutput = document.getElementById('outputCode');
    const elPreset = document.getElementById('presetSelect');
    const elInputStats = document.getElementById('inputStats');
    const elOutputStats = document.getElementById('outputStats');
    const elRunnerOut = document.getElementById('runnerOutput');
    const elRunnerStatus = document.getElementById('runnerStatus');
    const elCharCard = document.getElementById('charStats');
    const elUiTree = document.getElementById('uiTree');
    const elToast = document.getElementById('toast');
    const elWasmBadge = document.getElementById('wasmBadge');

    const elVarPrefix = document.getElementById('optVarPrefix');
    const elIdentStyle = document.getElementById('optIdentStyle');
    const elVarLength = document.getElementById('optVarLength');
    const elVarLengthVal = document.getElementById('optVarLengthVal');
    const elVarPreview = document.getElementById('varPreview');
    const elDecoyCount = document.getElementById('optDecoyCount');
    const elDecoyCountVal = document.getElementById('optDecoyCountVal');
    const elFakeOpCount = document.getElementById('optFakeOpCount');
    const elFakeOpCountVal = document.getElementById('optFakeOpCountVal');
    const elTamperMsg = document.getElementById('optTamperMsg');
    const elWatermark = document.getElementById('optWatermark');

    let worker = null;
    let workerBroken = false;
    let reqSeq = 0;
    const pending = new Map();

    function rejectAllPending(reason) {
      for (const [id, item] of pending.entries()) {
        pending.delete(id);
        item.reject(new Error(reason));
      }
    }

    function ensureWorker() {
      if (workerBroken || typeof Worker === 'undefined') return null;
      if (worker) return worker;
      try {
        worker = new Worker('src/worker.js');
        worker.onmessage = function (e) {
          const msg = e.data || {};
          if (msg.id && pending.has(msg.id)) {
            const item = pending.get(msg.id);
            pending.delete(msg.id);
            item.resolve(msg);
          }
        };
        worker.onerror = function (err) {
          workerBroken = true;
          worker = null;
          rejectAllPending(err && err.message ? err.message : 'Worker yüklenemedi');
        };
        return worker;
      } catch (_) {
        workerBroken = true;
        return null;
      }
    }

    function callWorker(type, payload = {}, timeoutMs = 15000) {
      const w = ensureWorker();
      if (!w) return Promise.reject(new Error('Worker kullanılamıyor'));
      const id = ++reqSeq;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          if (pending.has(id)) {
            pending.delete(id);
            reject(new Error('Worker zaman aşımı'));
          }
        }, timeoutMs);
        pending.set(id, {
          resolve: (val) => { clearTimeout(timer); resolve(val); },
          reject: (err) => { clearTimeout(timer); reject(err); }
        });
        w.postMessage(Object.assign({ id, type }, payload));
      });
    }

    function showToast(msg) {
      elToast.textContent = msg;
      elToast.classList.remove('opacity-0');
      elToast.classList.add('opacity-100');
      clearTimeout(elToast._t);
      elToast._t = setTimeout(() => {
        elToast.classList.remove('opacity-100');
        elToast.classList.add('opacity-0');
      }, 2200);
    }

    function sanitizePreviewPrefix(raw) {
      const map = { 'ç':'c','Ç':'C','ğ':'g','Ğ':'G','ı':'i','İ':'I','ö':'o','Ö':'O','ş':'s','Ş':'S','ü':'u','Ü':'U' };
      let s = (raw || '').replace(/[çÇğĞıİöÖşŞüÜ]/g, ch => map[ch] || ch).replace(/[^A-Za-z0-9_]/g, '');
      if (/^[0-9]/.test(s)) s = '_' + s;
      return s;
    }

    function updateVarPreview() {
      const pfx = sanitizePreviewPrefix(elVarPrefix.value);
      const style = elIdentStyle.value;
      const len = Number(elVarLength.value || 10);
      elVarLengthVal.textContent = len;
      elDecoyCountVal.textContent = elDecoyCount.value;
      elFakeOpCountVal.textContent = elFakeOpCount.value;

      let sample = '';
      if (style === 'lIlI') sample = 'Il1lI1lIl1'.slice(0, Math.max(4, len));
      else if (style === 'hex') sample = (pfx ? '0x' : '_0x') + '9f2a4c8e'.slice(0, Math.max(4, Math.min(8, len)));
      else if (style === 'underscore') sample = '___xK9mQ'.slice(0, Math.max(5, len));
      else if (style === 'random') sample = 'k9MzQ2xP4a'.slice(0, Math.max(4, len));
      else sample = (pfx ? 'a1' : '_a1');

      elVarPreview.textContent = (pfx ? pfx + '_' : '') + sample;
    }

    function escapeHtml(s) {
      return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function renderRobloxSnapshot() {
      const snap = window.__roblox_last_snapshot;
      if (!snap) return;
      const ch = snap.char;
      if (ch) {
        elCharCard.innerHTML = `
          <div class="grid grid-cols-2 gap-1.5 text-[11px]">
            <div><span class="text-slate-400">Karakter:</span> <span class="text-slate-100 font-medium">${escapeHtml(ch.name)}</span></div>
            <div><span class="text-slate-400">Can:</span> <span class="text-emerald-400 font-medium">${ch.health} / ${ch.maxHealth}</span></div>
            <div><span class="text-slate-400">WalkSpeed:</span> <span class="text-indigo-300 font-mono">${ch.walkSpeed}</span></div>
            <div><span class="text-slate-400">JumpPower:</span> <span class="text-amber-300 font-mono">${ch.jumpPower}</span></div>
            <div class="col-span-2"><span class="text-slate-400">Pozisyon:</span> <span class="text-slate-300 font-mono">${escapeHtml(ch.pos)}</span></div>
          </div>`;
      }

      const items = snap.ui || [];
      if (!items || items.length === 0) {
        elUiTree.innerHTML = '<div class="text-slate-500 italic">Henüz PlayerGui / CoreGui elemanı oluşturulmadı.</div>';
        return;
      }
      elUiTree.innerHTML = '';
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const row = document.createElement('div');
        row.style.marginLeft = (item.depth * 10) + 'px';
        if (item.className === 'TextButton') {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'px-2.5 py-1 rounded text-xs font-medium shadow transition hover:brightness-110 active:scale-95';
          btn.style.backgroundColor = item.bg || '#4f46e5';
          btn.style.color = item.tc || '#ffffff';
          btn.textContent = item.text || item.name;
          btn.addEventListener('click', () => {
            const fn = window.__roblox_click_map && window.__roblox_click_map[item.id];
            if (typeof fn === 'function') {
              try {
                fn();
                if (window.__luau_export_fn) window.__luau_export_fn();
                if (window.__luau_logs_ref && window.__luau_logs_ref.length) {
                  elRunnerOut.textContent = window.__luau_logs_ref.join('\n');
                }
                renderRobloxSnapshot();
              } catch (err) {
                elRunnerOut.textContent += '\nButon Hatası: ' + (err && err.message ? err.message : String(err));
              }
            }
          });
          row.appendChild(btn);
        } else if (item.className === 'TextLabel') {
          const lbl = document.createElement('div');
          lbl.className = 'px-2 py-1 rounded text-xs';
          lbl.style.color = item.tc || '#e2e8f0';
          lbl.textContent = `[${item.name}] ${item.text}`;
          row.appendChild(lbl);
        } else {
          const box = document.createElement('div');
          box.className = 'px-2 py-0.5 rounded border border-slate-700/80 text-[11px] text-slate-300 inline-block';
          if (item.bg) box.style.borderLeft = '4px solid ' + item.bg;
          box.textContent = `${item.className}: ${item.name}`;
          row.appendChild(box);
        }
        elUiTree.appendChild(row);
      }
    }

    function updateInputStats() {
      const len = elInput.value.length;
      const lines = elInput.value ? elInput.value.split('\n').length : 0;
      elInputStats.textContent = `${len} karakter · ${lines} satır`;
    }

    function getObfuscateOptions() {
      return {
        controlFlowFlattening: document.getElementById('optCFF').checked,
        constantEncryption: document.getElementById('optConstEnc').checked,
        antiTamper: document.getElementById('optAntiTamper').checked,
        antiHook: document.getElementById('optAntiHook').checked,
        antiDump: document.getElementById('optAntiDump').checked,
        antiSpy: document.getElementById('optAntiSpy').checked,
        mbaNumbers: document.getElementById('optMBA').checked,
        superoperators: document.getElementById('optSuperOps').checked,
        junkInjection: document.getElementById('optJunk').checked,
        fakeOpcodeCount: Number(elFakeOpCount.value),
        decoyPrototypes: Number(elDecoyCount.value),
        minify: document.getElementById('optMinify').checked,
        doubleVmify: document.getElementById('optDoubleVM').checked,
        identStyle: elIdentStyle.value,
        varPrefix: elVarPrefix.value,
        varLength: Number(elVarLength.value),
        tamperMessage: elTamperMsg.value || 'hell nah',
        watermark: elWatermark.value || ''
      };
    }

    async function doObfuscate() {
      const src = elInput.value;
      if (!src.trim()) {
        showToast('Lütfen önce Luau kodu girin.');
        return false;
      }
      elOutputStats.textContent = 'Şifreleniyor...';
      const opts = getObfuscateOptions();

      try {
        const res = await callWorker('obfuscate', { source: src, options: opts });
        if (res.type === 'obfuscate_ok') {
          elOutput.value = res.output;
          const ratio = src.length > 0 ? (res.output.length / src.length).toFixed(1) : '0';
          const engineTag = res.wasmReady ? 'Rust WASM' : 'JS Worker';
          elOutputStats.textContent = `${res.output.length.toLocaleString()} karakter (${ratio}x) · ${res.dt} ms · ${engineTag}`;
          showToast('Obfuscation tamamlandı.');
          return true;
        } else {
          throw new Error(res.error || 'Sözdizimi hatası');
        }
      } catch (workerErr) {
        // Seamless main-thread fallback if Worker failed to load (e.g. file://)
        if (window.LuauObfuscator && (!workerErr || !String(workerErr.message || '').includes('Unexpected'))) {
          try {
            const t0 = performance.now();
            const out = window.LuauObfuscator.obfuscate(src, opts);
            const dt = (performance.now() - t0).toFixed(1);
            elOutput.value = out;
            const ratio = src.length > 0 ? (out.length / src.length).toFixed(1) : '0';
            elOutputStats.textContent = `${out.length.toLocaleString()} karakter (${ratio}x) · ${dt} ms · Doğrudan JS`;
            showToast('Obfuscation tamamlandı.');
            return true;
          } catch (directErr) {
            workerErr = directErr;
          }
        }
        elOutput.value = '';
        elOutputStats.textContent = 'Hata';
        elRunnerStatus.textContent = 'Derleme Hatası';
        elRunnerStatus.className = 'text-[11px] px-2 py-0.5 rounded bg-rose-900/60 text-rose-300';
        elRunnerOut.textContent = 'Lexer/Parser Hatası: ' + (workerErr && workerErr.message ? workerErr.message : String(workerErr));
        showToast('Sözdizimi hatası!');
        return false;
      }
    }

    async function runInFengari() {
      if (!elOutput.value.trim()) {
        const ok = await doObfuscate();
        if (!ok) return;
      }
      if (typeof fengari === 'undefined') {
        elRunnerStatus.textContent = 'VM Yüklenemedi';
        elRunnerStatus.className = 'text-[11px] px-2 py-0.5 rounded bg-amber-900/60 text-amber-300';
        elRunnerOut.textContent = 'Fengari Lua VM yüklenemedi (internet bağlantısı gerekli).';
        return;
      }
      elRunnerStatus.textContent = 'Çalıştırılıyor...';
      elRunnerStatus.className = 'text-[11px] px-2 py-0.5 rounded bg-indigo-900/60 text-indigo-300';

      // Yield 1 frame so UI updates smoothly before Lua execution
      await new Promise(r => setTimeout(r, 16));

      const logs = [];
      window.__luau_logs_ref = logs;
      window.__luau_print_capture = function (msg) {
        logs.push(msg);
      };
      try {
        if (!window.__luau_prelude_fn) {
          const prelude = `
            local js = require "js"
            local window = js.global
            print = function(...)
              local t = {}
              local n = select("#", ...)
              for i = 1, n do t[i] = tostring(select(i, ...)) end
              window:__luau_print_capture(table.concat(t, "\t"))
            end
          ` + (window.ROBLOX_SHIM || '');
          window.__luau_prelude_fn = fengari.load(prelude);
          window.__luau_export_fn = fengari.load('__roblox_export_to_js()');
        }
        const t0 = performance.now();
        window.__luau_prelude_fn();
        let compiledChunk;
        try {
          compiledChunk = fengari.load(elOutput.value);
        } catch (_) {
          compiledChunk = null;
        }
        if (typeof compiledChunk !== 'function') {
          logs.push(elTamperMsg.value || 'hell nah');
        } else {
          compiledChunk();
        }
        window.__luau_export_fn();
        const dt = (performance.now() - t0).toFixed(1);
        elRunnerStatus.textContent = `Başarılı (${dt} ms)`;
        elRunnerStatus.className = 'text-[11px] px-2 py-0.5 rounded bg-emerald-900/60 text-emerald-300';
        elRunnerOut.textContent = logs.length > 0 ? logs.join('\n') : '(Çıktı yok — kod hatasız tamamlandı)';
        renderRobloxSnapshot();
      } catch (err) {
        elRunnerStatus.textContent = 'Çalışma Zamanı Hatası';
        elRunnerStatus.className = 'text-[11px] px-2 py-0.5 rounded bg-rose-900/60 text-rose-300';
        elRunnerOut.textContent = (logs.length ? logs.join('\n') + '\n\n' : '') + 'Hata: ' + (err && err.message ? err.message : String(err));
      }
    }

    elPreset.addEventListener('change', () => {
      elInput.value = PRESETS[elPreset.value] || '';
      updateInputStats();
      doObfuscate();
    });

    [elVarPrefix, elIdentStyle, elVarLength, elDecoyCount, elFakeOpCount].forEach(el => {
      el.addEventListener('input', updateVarPreview);
      el.addEventListener('change', updateVarPreview);
    });

    elInput.addEventListener('input', updateInputStats);
    elOutput.addEventListener('input', () => {
      elOutputStats.textContent = `${elOutput.value.length.toLocaleString()} karakter · Düzenlendi (Anti-Tamper Testi)`;
    });
    document.getElementById('btnObfuscate').addEventListener('click', doObfuscate);
    document.getElementById('btnRunObf').addEventListener('click', runInFengari);

    document.getElementById('btnClearInput').addEventListener('click', () => {
      elInput.value = '';
      updateInputStats();
    });

    document.getElementById('btnClearConsole').addEventListener('click', () => {
      elRunnerOut.textContent = '';
      elRunnerStatus.textContent = 'Temizlendi';
      elRunnerStatus.className = 'text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-400';
    });

    document.getElementById('btnCopy').addEventListener('click', () => {
      if (!elOutput.value) { showToast('Kopyalanacak çıktı yok.'); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(elOutput.value).then(() => showToast('Panoya kopyalandı.')).catch(() => {
          elOutput.select();
          document.execCommand('copy');
          showToast('Panoya kopyalandı.');
        });
      } else {
        elOutput.select();
        document.execCommand('copy');
        showToast('Panoya kopyalandı.');
      }
    });

    document.getElementById('btnDownload').addEventListener('click', () => {
      if (!elOutput.value) { showToast('İndirilecek çıktı yok.'); return; }
      const blob = new Blob([elOutput.value], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'obfuscated.luau';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('obfuscated.luau indirildi.');
    });

    document.getElementById('fileLuauUpload').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        elInput.value = String(reader.result || '');
        updateInputStats();
        showToast(file.name + ' yüklendi.');
        doObfuscate();
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('btnExportProfile').addEventListener('click', () => {
      const cfg = getObfuscateOptions();
      const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'luau-obfuscator-profile.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Profil JSON olarak kaydedildi.');
    });

    document.getElementById('fileProfileImport').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const cfg = JSON.parse(String(reader.result || '{}'));
          if (typeof cfg.controlFlowFlattening === 'boolean') document.getElementById('optCFF').checked = cfg.controlFlowFlattening;
          if (typeof cfg.constantEncryption === 'boolean') document.getElementById('optConstEnc').checked = cfg.constantEncryption;
          if (typeof cfg.antiTamper === 'boolean') document.getElementById('optAntiTamper').checked = cfg.antiTamper;
          if (typeof cfg.antiHook === 'boolean') document.getElementById('optAntiHook').checked = cfg.antiHook;
          if (typeof cfg.antiDump === 'boolean') document.getElementById('optAntiDump').checked = cfg.antiDump;
          if (typeof cfg.antiSpy === 'boolean') document.getElementById('optAntiSpy').checked = cfg.antiSpy;
          if (typeof cfg.mbaNumbers === 'boolean') document.getElementById('optMBA').checked = cfg.mbaNumbers;
          if (typeof cfg.superoperators === 'boolean') document.getElementById('optSuperOps').checked = cfg.superoperators;
          if (typeof cfg.junkInjection === 'boolean') document.getElementById('optJunk').checked = cfg.junkInjection;
          if (typeof cfg.minify === 'boolean') document.getElementById('optMinify').checked = cfg.minify;
          if (typeof cfg.doubleVmify === 'boolean') document.getElementById('optDoubleVM').checked = cfg.doubleVmify;
          if (typeof cfg.identStyle === 'string') elIdentStyle.value = cfg.identStyle;
          if (typeof cfg.varPrefix === 'string') elVarPrefix.value = cfg.varPrefix;
          if (typeof cfg.varLength === 'number') elVarLength.value = cfg.varLength;
          if (typeof cfg.fakeOpcodeCount === 'number') elFakeOpCount.value = cfg.fakeOpcodeCount;
          if (typeof cfg.decoyPrototypes === 'number') elDecoyCount.value = cfg.decoyPrototypes;
          if (typeof cfg.tamperMessage === 'string') elTamperMsg.value = cfg.tamperMessage;
          if (typeof cfg.watermark === 'string') elWatermark.value = cfg.watermark;
          updateVarPreview();
          showToast('Profil yüklendi.');
          doObfuscate();
        } catch (_) {
          showToast('Geçersiz profil JSON dosyası.');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });


    const elTabConsole = document.getElementById('tabConsole');
    const elTabRoblox = document.getElementById('tabRoblox');
    const elRobloxPreview = document.getElementById('robloxPreview');

    elTabConsole.addEventListener('click', () => {
      elTabConsole.className = 'text-xs font-medium px-2.5 py-1 rounded bg-slate-800 text-white cursor-pointer';
      elTabRoblox.className = 'text-xs font-medium px-2.5 py-1 rounded text-slate-400 hover:text-slate-200 cursor-pointer';
      elRunnerOut.classList.remove('hidden');
      elRobloxPreview.classList.add('hidden');
    });

    elTabRoblox.addEventListener('click', () => {
      elTabRoblox.className = 'text-xs font-medium px-2.5 py-1 rounded bg-slate-800 text-white cursor-pointer';
      elTabConsole.className = 'text-xs font-medium px-2.5 py-1 rounded text-slate-400 hover:text-slate-200 cursor-pointer';
      elRunnerOut.classList.add('hidden');
      elRobloxPreview.classList.remove('hidden');
    });

    if (window.lucide) lucide.createIcons();
    elInput.value = PRESETS.roblox_sim;
    updateInputStats();
    updateVarPreview();

    callWorker('init').then((res) => {
      if (res && res.wasmReady) {
        elWasmBadge.textContent = 'Rust WASM + Worker Aktif';
        elWasmBadge.className = 'text-[11px] px-2.5 py-1 rounded-full bg-orange-950/70 border border-orange-500/40 text-orange-300 font-medium';
      } else {
        elWasmBadge.textContent = 'Web Worker Aktif';
      }
      doObfuscate();
    }).catch(() => {
      workerBroken = true;
      elWasmBadge.textContent = 'Doğrudan JS Modu';
      doObfuscate();
    });
  })();
