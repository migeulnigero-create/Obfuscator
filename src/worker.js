/* Web Worker: runs Rust/WASM obfuscation & Fengari Lua VM off the main UI thread */
importScripts('https://cdn.jsdelivr.net/npm/fengari-web@0.1.4/dist/fengari-web.min.js');
importScripts('./obfuscator_engine.js');
importScripts('./roblox_shim.js');

let wasmCore = null;
let wasmInitAttempted = false;
let preludeFn = null;
let exportFn = null;

async function ensureWasm() {
  if (wasmInitAttempted) return wasmCore;
  wasmInitAttempted = true;
  try {
    const mod = await import('../pkg/rust_core.js');
    await mod.default();
    wasmCore = {
      encrypt_vm_payload: mod.encrypt_vm_payload,
      base64_encode_custom: mod.base64_encode_custom,
      compute_vm_hash: mod.compute_vm_hash,
      encode_proto_instructions: mod.encode_proto_instructions,
      shuffle_u8_array: mod.shuffle_u8_array
    };
  } catch (_) {
    wasmCore = null;
  }
  return wasmCore;
}

function serializeSnapshot(rawSnap) {
  if (!rawSnap) return null;
  const ui = [];
  if (rawSnap.ui && typeof rawSnap.ui.length === 'number') {
    for (let i = 0; i < rawSnap.ui.length; i++) {
      const it = rawSnap.ui[i];
      ui.push({
        id: it.id,
        className: it.className,
        name: it.name,
        text: it.text,
        visible: it.visible,
        depth: it.depth,
        bg: it.bg,
        tc: it.tc
      });
    }
  }
  return {
    char: rawSnap.char ? {
      name: rawSnap.char.name,
      health: rawSnap.char.health,
      maxHealth: rawSnap.char.maxHealth,
      walkSpeed: rawSnap.char.walkSpeed,
      jumpPower: rawSnap.char.jumpPower,
      pos: rawSnap.char.pos
    } : null,
    ui
  };
}

self.onmessage = async function (e) {
  const msg = e.data || {};
  const { id, type } = msg;

  if (type === 'init') {
    const w = await ensureWasm();
    self.postMessage({ id, type: 'init_done', wasmReady: Boolean(w) });
    return;
  }

  if (type === 'obfuscate') {
    try {
      const w = await ensureWasm();
      const t0 = performance.now();
      const opts = Object.assign({}, msg.options || {}, { wasmCore: w });
      const output = self.LuauObfuscator.obfuscate(msg.source, opts);
      const dt = (performance.now() - t0).toFixed(1);
      self.postMessage({ id, type: 'obfuscate_ok', output, dt, wasmReady: Boolean(w) });
    } catch (err) {
      self.postMessage({ id, type: 'obfuscate_err', error: err && err.message ? err.message : String(err) });
    }
    return;
  }

  if (type === 'run') {
    const logs = [];
    self.__luau_print_capture = function (line) {
      logs.push(line);
    };
    try {
      if (typeof fengari === 'undefined') {
        throw new Error('Fengari Lua VM yüklenemedi.');
      }
      if (!preludeFn) {
        const prelude = `
          local js = require "js"
          local window = js.global
          print = function(...)
            local t = {}
            local n = select("#", ...)
            for i = 1, n do t[i] = tostring(select(i, ...)) end
            window:__luau_print_capture(table.concat(t, "\t"))
          end
        ` + self.ROBLOX_SHIM;
        preludeFn = fengari.load(prelude);
        exportFn = fengari.load('__roblox_export_to_js()');
      }
      const t0 = performance.now();
      preludeFn();
      fengari.load(msg.code)();
      exportFn();
      const dt = (performance.now() - t0).toFixed(1);
      const snapshot = serializeSnapshot(self.__roblox_last_snapshot);
      self.postMessage({ id, type: 'run_ok', logs, dt, snapshot });
    } catch (err) {
      self.postMessage({
        id,
        type: 'run_err',
        logs,
        error: err && err.message ? err.message : String(err)
      });
    }
    return;
  }

  if (type === 'click') {
    const logs = [];
    self.__luau_print_capture = function (line) {
      logs.push(line);
    };
    try {
      const map = self.__roblox_click_map || {};
      if (typeof map[msg.buttonId] === 'function') {
        map[msg.buttonId]();
        if (exportFn) exportFn();
      }
      const snapshot = serializeSnapshot(self.__roblox_last_snapshot);
      self.postMessage({ id, type: 'click_ok', logs, snapshot });
    } catch (err) {
      self.postMessage({ id, type: 'click_err', error: err && err.message ? err.message : String(err) });
    }
  }
};
