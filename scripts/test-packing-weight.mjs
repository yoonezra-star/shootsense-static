import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { PACKING_EXAMPLE, parsePackingNumber, calculatePacking, packingComparison, packingReport } from '../assets/packing-weight-math.js';
import { PACKING_ROUTE, PACKING_MODIFIED } from './packing-weight-content.mjs';
import { readHubEntries } from './build-guide-hub.mjs';
const sample = () => structuredClone(PACKING_EXAMPLE);
const read = async f => load(await fs.readFile(f, 'utf8'));

test('integer grams avoid fractional kilogram drift and preserve explicit zero', () => {
  assert.equal(parsePackingNumber('0.001', 'kg'), 1); assert.equal(parsePackingNumber('7.03', 'kg'), 7030);
  assert.equal(parsePackingNumber('0'), 0); assert.equal(parsePackingNumber('0', 'kg'), 0);
  assert.equal(parsePackingNumber(''), null); assert.equal(parsePackingNumber('   '), null);
  for (const value of ['-1', '1e3', '0x10', '1,000', 'Infinity', 'NaN', '1.2', '50001', '<img>']) assert.throws(() => parsePackingNumber(value), value);
  for (const value of ['100.001', '0.0001', '1e1', '-0.1', '.5', '1,5']) assert.throws(() => parsePackingNumber(value, 'kg'), value);
  for (const value of ['0', '100', '-1', '1.5']) assert.throws(() => parsePackingNumber(value, 'quantity'), value);
});
test('fictional case passes both bag limits but exceeds the combined limit', () => {
  const r = calculatePacking(sample());
  assert.equal(r.bags.a.known, 6200); assert.equal(r.bags.b.known, 2400); assert.equal(r.known, 8600);
  assert.equal(r.bags.a.status, 'within'); assert.equal(r.bags.b.status, 'within'); assert.equal(r.status, 'over');
  assert.equal(r.complete, true); assert.deepEqual(r.issues, []);
});
test('moving a whole row preserves quantity and total while changing bag overload', () => {
  const data = sample(); data.items[2].bag = 'b'; const r = calculatePacking(data);
  assert.equal(r.bags.a.known, 5100); assert.equal(r.bags.b.known, 3500); assert.equal(r.known, 8600);
  assert.equal(r.bags.b.status, 'over'); assert.equal(r.status, 'over');
});
test('unknown weights cannot produce a false within-limit verdict and known overload stays visible', () => {
  const data = sample(); data.items[0].grams = ''; const r = calculatePacking(data);
  assert.equal(r.complete, false); assert.equal(r.status, 'pending'); assert.equal(r.bags.a.status, 'pending');
  assert.match(r.issues.join(' '), /미입력/); assert.match(packingComparison(r.known, r.limit, false), /판정 보류/);
  data.combined = '1'; assert.equal(calculatePacking(data).status, 'over');
});
test('unknown limits, malformed inputs and absent bag tare remain unresolved rather than zero', () => {
  const data = sample(); data.limitA = ''; data.combined = '';
  assert.equal(calculatePacking(data).status, 'unknown'); assert.equal(calculatePacking(data).bags.a.status, 'unknown');
  data.bagA = ''; assert.equal(calculatePacking(data).complete, false);
  data.bagA = '0'; data.items[0].quantity = '0'; assert.equal(calculatePacking(data).complete, false);
  assert.equal(calculatePacking({ bagA: '0', limitA: '0', combined: '0', items: [] }).status, 'equal');
});
test('disabling bag B retains unresolved assignments and excluded invalid rows do not corrupt totals', () => {
  const data = sample(); data.useB = false; const r = calculatePacking(data);
  assert.equal(r.complete, false); assert.ok(r.issues.some(v => v.includes('사용하지 않는 가방')));
  data.useB = true; data.items.push({ name: '보류', grams: 'bad', quantity: '-1', included: false, bag: 'b' });
  assert.equal(calculatePacking(data).known, 8600); assert.equal(calculatePacking(data).complete, true);
  for (const bag of ['toString', '__proto__', 'constructor', 'z']) { const a = sample(); a.items[0].bag = bag; assert.equal(calculatePacking(a).complete, false); }
});
test('excluding a selected row reduces total by its weight times quantity and exports its exclusion', () => {
  const data = sample(); data.items[0].included = false;
  assert.equal(calculatePacking(data).known, 5800);
  assert.match(packingReport(data), /제외 \| 옷 한 벌 \| 가방 A \| 700 g x 4/);
  data.items[1].grams = ''; assert.match(packingReport(data, '가상 예시에서 수정한 입력'), /미완료/);
  assert.match(packingReport(data), /무게: 미입력/);
});
test('bounds reject unbounded lists and allocating rows cannot change aggregate mass', () => {
  assert.equal(calculatePacking({ ...sample(), items: new Array(101).fill(PACKING_EXAMPLE.items[0]) }).complete, false);
  for (let i = 1; i <= 200; i++) {
    const data = { bagA: '123', bagB: '456', useB: true, items: [{ name: 'A', grams: String(i * 17), quantity: '3', bag: 'a', included: true }, { name: 'B', grams: String(i + 7), quantity: '2', bag: 'b', included: true }] };
    const first = calculatePacking(data); data.items[0].bag = 'b'; const second = calculatePacking(data);
    assert.equal(first.known, second.known); assert.equal(second.known, 579 + i * 51 + (i + 7) * 2);
  }
});
test('new page has one identity, disabled fallback, source, privacy and honest application schema', async () => {
  const p = await read('tools/packing-weight/index.html');
  assert.equal(p('h1').length, 1); assert.equal(p('h1').text(), '짐 무게 배분기');
  assert.equal(p('link[rel=canonical]').attr('href'), 'https://shootsense.com' + PACKING_ROUTE);
  assert.equal(p('meta[name=robots]').attr('content'), 'index, follow');
  assert.equal(p('#packing-controls[disabled]').length, 1); assert.equal(p('#packing-download[disabled]').length, 1);
  assert.equal(p('input[value]').length, 0); assert.ok(p('noscript').text().includes('제출되지 않습니다'));
  assert.match(p('#ss-packing-script[type=module]').attr('src'), /^\/assets\/tool-build\/packing-weight\.[a-f0-9]{12}\.js$/);
  assert.equal(p('script[src*="googlesyndication"],ins.adsbygoogle').length, 0);
  assert.ok(p('a[href^="https://www.koreanair.com/"]').length);
  const graph = JSON.parse(p('script.rank-math-schema').text())['@graph'];
  assert.equal(graph[0].dateModified, PACKING_MODIFIED); assert.equal(graph[1]['@type'], 'WebApplication');
  assert.equal((await read('privacy-policy/index.html'))('#packing-weight-privacy').length, 1);
  const source = await fs.readFile('assets/packing-weight.js', 'utf8');
  assert.ok(!/fetch\(|XMLHttpRequest|localStorage|sessionStorage|history\.|\.innerHTML\s*=/.test(source));
});
test('new tool is linked once in home, directory and packing article without changing article review date', async () => {
  const home = await read('index.html'); assert.equal(home('#ss-home-packing-promo').length, 1);
  assert.equal(home('#ss-home-packing-promo a').attr('href'), PACKING_ROUTE);
  assert.equal((await readHubEntries()).filter(e => e.href === PACKING_ROUTE).length, 1);
  const article = await read('honja-yeohaeng-junbimul-checklist/index.html');
  assert.equal(article('#ss-related-tools a[href="' + PACKING_ROUTE + '"]').length, 1);
  assert.notEqual(article('meta[property="article:modified_time"]').attr('content'), PACKING_MODIFIED);
  assert.ok(Date.parse(home('meta[property="og:updated_time"]').attr('content')) >= Date.parse(PACKING_MODIFIED));
  const map = load(await fs.readFile('page-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(map('url').filter((_, n) => map(n).find('loc').text() === 'https://shootsense.com' + PACKING_ROUTE).length, 1);
});
