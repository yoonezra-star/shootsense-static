import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { PACKING_EXAMPLE } from '../assets/packing-weight-math.js';
import { comparePackedWeight, packedDifference, packedWeightReport } from '../assets/packing-scale-math.js';
import { PACKING_FILE_FORMAT, parsePackingPlan, serializePackingPlan } from '../assets/packing-plan-file.js';
const sample = () => structuredClone(PACKING_EXAMPLE);

test('measured values are independent from planned weights with exact integer-gram differences', () => {
  const r = comparePackedWeight(sample(), { a: '6.5', b: '2.6' });
  assert.deepEqual(r.bags.map(b => b.difference), [300, 200]);
  assert.equal(r.measured, 9100); assert.equal(r.planned, 8600); assert.equal(r.difference, 500);
  assert.match(packedDifference(r.difference), /0.50 kg 무거움/);
  assert.equal(comparePackedWeight(sample(), { a: '6.201', b: '2.4' }).difference, 1);
});
test('zero, lower and equal measurements are not silently converted or labeled an acceptance decision', () => {
  const data = { bagA: '0', useB: false, items: [] };
  assert.equal(comparePackedWeight(data, { a: '0' }).difference, 0);
  assert.match(packedDifference(0), /입력한 수치상/);
  assert.match(packedDifference(-100), /가벼움/);
  assert.equal(comparePackedWeight(sample(), { a: '6.0', b: '2.4' }).difference, -200);
});
test('partial or invalid measurements never create a complete combined measurement', () => {
  for (const a of ['', '-1', 'NaN', '1e1', '100.001', '.5', '1,5', '0.0001']) {
    const r = comparePackedWeight(sample(), { a, b: '2.4' });
    assert.equal(r.measured, null, a); assert.equal(r.difference, null, a); assert.equal(r.bags[0].measured, null, a);
    assert.equal(r.bags[1].measured, 2400);
  }
});
test('incomplete planned values withhold differences but keep entered scale values visible', () => {
  const data = sample(); data.items[0].grams = '';
  const r = comparePackedWeight(data, { a: '7', b: '2.4' });
  assert.equal(r.planComplete, false); assert.equal(r.measured, 9400); assert.equal(r.difference, null);
  assert.ok(r.bags.every(b => b.difference === null)); assert.match(packedDifference(null), /비교 보류/);
});
test('unused bag B does not affect the measured sum and unassigned plan rows remain unresolved', () => {
  const data = sample(); data.useB = false; data.items = data.items.filter(row => row.bag === 'a');
  const r = comparePackedWeight(data, { a: '6.3', b: 'bad' });
  assert.equal(r.bags.length, 1); assert.equal(r.measured, 6300); assert.equal(r.difference, 100);
  data.items.push({ name: '다른 물품', grams: '100', quantity: '1', included: true, bag: 'b' });
  assert.equal(comparePackedWeight(data, { a: '6.3' }).difference, null);
});
test('text exports distinguish confirmed comparisons from changed or restored scale records', () => {
  const current = packedWeightReport(sample(), { a: '6.5', b: '2.6' }, true);
  assert.match(current, /9.10 kg/); assert.match(current, /0.50 kg 무거움/); assert.match(current, /1.10 kg 초과/);
  const stale = packedWeightReport(sample(), { a: '6.5', b: '2.6' }, false);
  assert.match(stale, /비교 보류/); assert.doesNotMatch(stale, /무거움|초과/);
  assert.match(packedWeightReport(sample(), { a: '', b: '2.6' }, true), /합산 비교 보류/);
});
test('v1 files migrate to empty measurements without claiming a new measurement', () => {
  for (const provenance of ['manual', 'example', 'example-edited']) {
    const old = { format: PACKING_FILE_FORMAT, version: 1, provenance, input: sample() };
    const restored = parsePackingPlan(JSON.stringify(old));
    assert.equal(restored.version, 2); assert.deepEqual(restored.input, sample());
    assert.equal(restored.provenance, provenance); assert.deepEqual(restored.measurements, { a: '', b: '' });
  }
});
test('v2 files preserve readings including unfinished text and inactive bag records, not computed verdicts', () => {
  const data = sample(); data.useB = false;
  const readings = { a: '6.', b: '2.400' }; const text = serializePackingPlan(data, 'example-edited', readings);
  const restored = parsePackingPlan(text); assert.deepEqual(restored.measurements, readings);
  assert.equal(serializePackingPlan(restored.input, restored.provenance, restored.measurements), text);
  assert.deepEqual(Object.keys(restored.measurements), ['a', 'b']);
});
test('measurement shape, size and forged confirmation fields are rejected', () => {
  for (const readings of [null, [], {}, { a: '1' }, { a: 1, b: '' }, { a: '', b: '12345678' }, { a: '', b: '', confirmed: true }, { a: '\u0000', b: '' }]) assert.throws(() => serializePackingPlan(sample(), 'manual', readings));
  const file = JSON.parse(serializePackingPlan(sample())); file.version = 3; assert.throws(() => parsePackingPlan(JSON.stringify(file)));
});
test('scale form is disabled before initialization and uses no server or device connection', async () => {
  const p = load(await fs.readFile('tools/packing-weight/index.html', 'utf8'));
  assert.equal(p('#packing-controls[disabled] #packing-scale-a').length, 1);
  assert.equal(p('#packing-controls[disabled] #packing-scale-compare').length, 1);
  assert.equal(p('#packing-scale-results').length, 1);
  for (const file of ['assets/packing-scale-math.js', 'assets/packing-weight.js']) assert.doesNotMatch(await fs.readFile(file, 'utf8'), /fetch\(|XMLHttpRequest|localStorage|sessionStorage|navigator\.(bluetooth|usb)|\.innerHTML\s*=/);
});
