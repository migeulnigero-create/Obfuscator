'use strict';

const assert = require('assert');
const { obfuscate, tokenize, parse } = require('../src/obfuscator_engine.js');

const tests = [
  {
    name: 'Basic arithmetic & closures',
    code: `
      local function makeAdder(x)
        return function(y) return x + y end
      end
      local add10 = makeAdder(10)
      print(add10(32))
    `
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
      local hexVal: number = 0xFF_00
      local binVal: number = 0b1010_0101
      local floorDiv: number = 7 // 2
      local msg: string = \`status={status}, floor={floorDiv}, esc=\u{2728}\`
      print(msg, hexVal, binVal)
    `
  },
  {
    name: 'Compound assignments, continue & generalized iteration',
    code: `
      local total: number = 0
      for i = 1, 5 do
        if i == 3 then continue end
        total += i
      end
      total -= 1
      total *= 2
      total /= 2
      total %= 7
      total ^= 2
      for idx, val in { 10, 20, 30 } do
        total += idx + val
      end
      print(total)
    `
  },
  {
    name: 'Variadic typed function',
    code: `
      local function sumAll(base: number): (...number) -> number
        return function(...: number): number
          local acc = base
          for _, n in { ... } do acc += n end
          return acc
        end
      end
      print(sumAll(5)(1, 2, 3))
    `
  }
];

let passed = 0;
for (const t of tests) {
  const tokens = tokenize(t.code);
  assert(tokens.length > 0, `${t.name}: tokens should not be empty`);
  const ast = parse(tokens);
  assert(ast && ast.type === 'Chunk', `${t.name}: AST root should be Chunk`);

  const obf1 = obfuscate(t.code, { seed: 123456, doubleVmify: false });
  assert(typeof obf1 === 'string' && obf1.length > 100, `${t.name}: VM1 output invalid`);
  assert(!obf1.includes('hell nah'), `${t.name}: anti-tamper string leaked in plaintext`);

  const obf2 = obfuscate(t.code, { seed: 123456, doubleVmify: true });
  assert(typeof obf2 === 'string' && obf2.length > obf1.length, `${t.name}: VM2 output invalid`);
  assert(!obf2.includes('hell nah'), `${t.name}: VM2 anti-tamper string leaked in plaintext`);

  passed++;
  console.log(`PASS: ${t.name} (VM1=${obf1.length} chars, VM2=${obf2.length} chars)`);
}

console.log(`\nAll ${passed}/${tests.length} obfuscator engine tests passed!`);
