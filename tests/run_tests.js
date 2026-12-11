'use strict';

const assert = require('assert');
const { obfuscate, tokenize, parse } = require('../src/obfuscator_engine.js');

const tests = [
  {
    name: 'Custom Turkish varPrefix ("yazı") & random style',
    code: 'local x = 10 + 20; print(x)',
    opts: { varPrefix: 'yazı', identStyle: 'random', varLength: 8, watermark: 'Test WM' }
  },
  {
    name: 'Luau strict types, casts, unions, intersections & interpolated strings',
    code: `
      --!strict
      type Vec2 = { x: number, y: number }
      type Named = { tag: string }
      type TaggedVec2 = Vec2 & Named
      type Status = "ok" | "warn"
      local raw: any = { x = 10, y = 20, tag = "origin" }
      local pt: TaggedVec2 = raw :: TaggedVec2
      local status: Status = if pt.x > 0 then "ok" else "warn"
      local msg: string = \`status={status}, esc=\u{2728}\`
      print(msg)
    `,
    opts: { varPrefix: 'kanka', identStyle: 'hex', antiHook: true, antiDump: true }
  },
  {
    name: 'Compound assignments, continue & variadic typed function',
    code: `
      local function sumAll(base: number): (...number) -> number
        return function(...: number): number
          local acc = base
          for _, n in { ... } do acc += n end
          return acc
        end
      end
      print(sumAll(5)(1, 2, 3))
    `,
    opts: { identStyle: 'underscore', decoyPrototypes: 4, fakeOpcodeCount: 24 }
  }
];

let passed = 0;
for (const t of tests) {
  const tokens = tokenize(t.code);
  const ast = parse(tokens);
  assert(ast && ast.type === 'Chunk', `${t.name}: AST root invalid`);

  const obf1 = obfuscate(t.code, Object.assign({ seed: 123456, doubleVmify: false }, t.opts));
  assert(typeof obf1 === 'string' && obf1.length > 100, `${t.name}: VM1 output invalid`);
  assert(!obf1.includes('hell nah'), `${t.name}: anti-tamper string leaked in plaintext`);

  if (t.opts.varPrefix === 'yazı') {
    assert(obf1.includes('yazi_'), `${t.name}: expected sanitized yazi_ prefix in identifiers`);
  }
  if (t.opts.watermark) {
    assert(obf1.startsWith('--[[ Test WM ]]'), `${t.name}: expected watermark header`);
  }

  const obf2 = obfuscate(t.code, Object.assign({ seed: 123456, doubleVmify: true }, t.opts));
  assert(typeof obf2 === 'string' && obf2.length > obf1.length, `${t.name}: VM2 output invalid`);
  assert(!obf2.includes('hell nah'), `${t.name}: VM2 anti-tamper string leaked`);

  passed++;
  console.log(`PASS: ${t.name} (VM1=${obf1.length} chars, VM2=${obf2.length} chars)`);
}

console.log(`\nAll ${passed}/${tests.length} tests passed!`);
