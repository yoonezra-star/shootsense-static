import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { MAX_PACKING_FILE_BYTES, PACKING_FILE_FORMAT, normalizePackingInput, parsePackingPlan, serializePackingPlan } from '../assets/packing-plan-file.js';
import { PACKING_EXAMPLE, calculatePacking } from '../assets/packing-weight-math.js';
import { PACKING_PUBLISHED, PACKING_MODIFIED } from './packing-weight-content.mjs';
const sample = () => structuredClone(PACKING_EXAMPLE);
const envelope = () => ({ format: PACKING_FILE_FORMAT, version: 1, provenance: 'example', input: sample() });
const read = async file => load(await fs.readFile(file, 'utf8'));

test('versioned files round-trip input and all provenance states without embedding calculated verdicts', () => {
  for (const provenance of ['manual', 'example', 'example-edited']) {
    const saved = serializePackingPlan(sample(), provenance); const restored = parsePackingPlan(saved);
    assert.deepEqual(restored.input, sample()); assert.equal(restored.provenance, provenance);
    assert.deepEqual(Object.keys(restored), ['format', 'version', 'provenance', 'input', 'measurements']);
    assert.equal(calculatePacking(restored.input).known, 8600);
    assert.equal(serializePackingPlan(restored.input, restored.provenance), saved);
  }
});
test('drafts preserve blanks, malformed numeric text, explicit zero and inactive bag assignments', () => {
  const data = sample(); Object.assign(data, { useB: false, bagA: '', limitA: '1.', limitB: '', combined: '0' });
  Object.assign(data.items[0], { grams: 'bad', quantity: '' }); data.items[1].included = false;
  const restored = parsePackingPlan(serializePackingPlan(data, 'example-edited')).input;
  assert.deepEqual(restored, data); assert.equal(calculatePacking(restored).complete, false);
  assert.equal(restored.items[3].bag, 'b'); assert.equal(restored.items[1].included, false);
});
test('no file validation mutates its source and restored objects do not alias the source', () => {
  const original = sample(); const before = JSON.stringify(original); const normalized = normalizePackingInput(original);
  normalized.items[0].grams = '123'; assert.equal(JSON.stringify(original), before);
});
test('UTF-8 byte boundary is checked before parsing and a UTF-8 BOM is accepted', () => {
  const text = serializePackingPlan(sample()); const bytes = new TextEncoder().encode(text).length;
  assert.equal(parsePackingPlan(text + ' '.repeat(MAX_PACKING_FILE_BYTES - bytes)).version, 2);
  assert.throws(() => parsePackingPlan(text + ' '.repeat(MAX_PACKING_FILE_BYTES - bytes + 1)), /64KB/);
  assert.throws(() => parsePackingPlan('한'.repeat(22000)), /64KB/);
  assert.equal(parsePackingPlan('\uFEFF' + text).version, 2);
});
test('a maximum-length 100-row Unicode draft fits the file cap and preserves every row', () => {
  const data = sample(); data.items = Array.from({ length: 100 }, () => ({ name: '한'.repeat(80), grams: '99999', quantity: '99', bag: 'a', included: true }));
  const text = serializePackingPlan(data); assert.ok(new TextEncoder().encode(text).length <= MAX_PACKING_FILE_BYTES);
  assert.equal(parsePackingPlan(text).input.items.length, 100);
  data.items.push(data.items[0]); assert.throws(() => serializePackingPlan(data));
});
test('other tools, unsupported versions and forged provenance are rejected', () => {
  for (const replacement of [{ format: 'shootsense-trip-board' }, { version: '1' }, { version: 2 }, { provenance: 'verified' }, { provenance: false }]) assert.throws(() => parsePackingPlan(JSON.stringify({ ...envelope(), ...replacement })));
  for (const value of ['null', '[]', '1', '{}', '{', 'not json', '"text"']) assert.throws(() => parsePackingPlan(value));
});
test('unknown, prototype-like and calculated fields are rejected at every level', () => {
  for (const key of ['__proto__', 'constructor', 'prototype', 'result', 'approved']) {
    const plan = envelope(); Object.defineProperty(plan, key, { enumerable: true, value: {} }); assert.throws(() => parsePackingPlan(JSON.stringify(plan)));
    const data = sample(); Object.defineProperty(data, key, { enumerable: true, value: {} }); assert.throws(() => serializePackingPlan(data));
    const rowData = sample(); Object.defineProperty(rowData.items[0], key, { enumerable: true, value: {} }); assert.throws(() => serializePackingPlan(rowData));
  }
});
test('missing required fields, arrays in records, coercible booleans and unknown bags are rejected', () => {
  for (const key of ['bagA', 'bagB', 'useB', 'limitA', 'limitB', 'combined', 'items']) { const data = sample(); delete data[key]; assert.throws(() => serializePackingPlan(data), key); }
  for (const value of [null, [], {}, 'true', 1]) { const data = sample(); data.useB = value; assert.throws(() => serializePackingPlan(data)); }
  for (const row of [null, [], {}, { ...sample().items[0], included: 'true' }, { ...sample().items[0], bag: '__proto__' }]) { const data = sample(); data.items = [row]; assert.throws(() => serializePackingPlan(data)); }
});
test('name and scalar lengths, scalar types and control characters are bounded', () => {
  for (const [key, value] of [['bagA', '123456'], ['limitA', '12345678'], ['combined', 8], ['bagB', null]]) { const data = sample(); data[key] = value; assert.throws(() => serializePackingPlan(data)); }
  for (const change of [{ name: 'a'.repeat(81) }, { name: '\u0000' }, { name: 'a\nb' }, { grams: '123456' }, { quantity: '100' }, { grams: {} }]) { const data = sample(); Object.assign(data.items[0], change); assert.throws(() => serializePackingPlan(data)); }
});
test('empty plans and literal markup are data rather than executable instructions', () => {
  const data = sample(); data.items = []; assert.deepEqual(parsePackingPlan(serializePackingPlan(data)).input.items, []);
  data.items = [{ name: '<img src=x onerror=alert(1)>', grams: '0', quantity: '1', bag: 'a', included: true }];
  assert.equal(parsePackingPlan(serializePackingPlan(data)).input.items[0].name, data.items[0].name);
});
test('file actions fail closed before initialization and the policy distinguishes local files from uploads', async () => {
  const p = await read('tools/packing-weight/index.html');
  assert.equal(p('#packing-controls[disabled] #packing-save').length, 1);
  assert.equal(p('#packing-controls[disabled] #packing-file[type=file]').length, 1);
  assert.equal(p('#packing-import-review[hidden]').length, 1);
  assert.equal(p('#packing-review-count').length, 1); assert.equal(p('#packing-limit-count').length, 1);
  const schema = JSON.parse(p('script.rank-math-schema').text())['@graph'][0];
  assert.equal(schema.datePublished, PACKING_PUBLISHED); assert.equal(schema.dateModified, PACKING_MODIFIED);
  const policy = (await read('privacy-policy/index.html'))('#packing-weight-privacy').text();
  assert.match(policy, /서버로 업로드하지 않습니다/); assert.match(policy, /암호화되지 않으므로/); assert.match(policy, /미리 본 뒤 적용하기 전까지/);
  for (const file of ['assets/packing-plan-file.js', 'assets/packing-weight.js']) assert.doesNotMatch(await fs.readFile(file, 'utf8'), /fetch\(|XMLHttpRequest|localStorage|sessionStorage|\.innerHTML\s*=/);
});
