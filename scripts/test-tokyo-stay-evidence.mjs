import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import { nightTax, twoNightTax, storageEstimate, TOKYO_COUNTERS, EVIDENCE_MODIFIED, EVIDENCE_SOURCES } from '../assets/tokyo-stay-evidence.js';
import { finalizeTokyoStayEvidence, EVIDENCE_ROUTES } from './finalize-tokyo-stay-evidence.mjs';
const read = async file => load(await fs.readFile(file, 'utf8'));

test('current accommodation tax boundaries are per person and per night', () => {
  for (const [amount, tax] of [[0, 0], [9999, 0], [10000, 100], [14999, 100], [15000, 200]]) assert.equal(nightTax('2027-03-31', amount), tax);
});
test('new tax truncates the basis before applying three percent', () => {
  for (const [amount, tax] of [[12999, 0], [13000, 390], [13099, 390], [13100, 393], [13550, 405], [15000, 450]]) assert.equal(nightTax('2027-04-01', amount), tax);
  assert.equal(twoNightTax({ checkin: '2027-03-31', first: '13550', second: '13550' }).total, 505);
});
test('nightly prices and dates are not averaged or merged across the reform date', () => {
  const r = twoNightTax({ checkin: '2027-03-31', first: 15000, second: 12999 });
  assert.deepEqual(r.nights.map(n => [n.day, n.tax]), [['2027-03-31', 200], ['2027-04-01', 0]]);
  assert.equal(r.total, 200);
  assert.deepEqual(twoNightTax({ checkin: '2026-12-31', first: 10000, second: 15000 }).nights.map(n => n.day), ['2026-12-31', '2027-01-01']);
});
test('missing tax inputs stay unknown while an explicit zero is usable', () => {
  assert.equal(twoNightTax().total, null);
  assert.equal(twoNightTax({ checkin: '2027-04-01', first: '', second: 13550 }).total, null);
  assert.equal(twoNightTax({ checkin: '2027-04-01', first: 0, second: 0 }).total, 0);
});
test('invalid calendar dates, unsupported years and malformed costs never yield estimates', () => {
  for (const day of ['2027-02-29', '2027-04-31', '2025-12-31', '2028-01-01', 'bad', '2027-04-01T00:00']) assert.throws(() => nightTax(day, 13550));
  assert.throws(() => twoNightTax({ checkin: '2027-12-31', first: 0, second: 0 }));
  for (const value of [-1, 1.5, '1e2', NaN, Infinity, 1000001, '<script>']) assert.throws(() => nightTax('2027-04-01', value));
});
test('storage pricing counts separate pieces and keeps unknown count distinct', () => {
  for (const [size, fee] of [[100, 500], [101, 1000], [200, 1000], [201, 2000]]) assert.equal(storageEstimate({ size, count: 2 }).total, fee * 2);
  assert.equal(storageEstimate({ size: 160 }).total, null);
  assert.equal(storageEstimate({ count: 1 }).total, null);
  assert.equal(storageEstimate({ size: ' ' }).fee, null);
  for (const value of [0, -1, 1.2, '1e2', 1001]) assert.throws(() => storageEstimate({ size: value }));
  for (const value of [0, -1, 21, 1.5]) assert.throws(() => storageEstimate({ count: value }));
});
test('counter time windows differ without promising admission or assigning a substitute', () => {
  assert.deepEqual(storageEstimate({ pickup: '20:30' }).counters.filter(c => c.clock === 'within').map(c => c.id), ['shinkansen']);
  assert.ok(storageEstimate({ pickup: '21:00' }).counters.every(c => c.clock === 'outside'));
  assert.ok(storageEstimate({ pickup: '08:59' }).counters.every(c => c.clock === 'outside'));
  assert.deepEqual(storageEstimate({ pickup: '09:00' }).counters.filter(c => c.clock === 'within').map(c => c.id), ['shinkansen']);
  assert.ok(storageEstimate().counters.every(c => c.clock === 'unknown'));
  for (const value of ['24:00', '20:60', '1:00', '<script>']) assert.throws(() => storageEstimate({ pickup: value }));
});
test('both articles provide inert inputs, one TOC and useful primary-source-backed static content', async () => {
  for (const [route, kind, headings] of [[EVIDENCE_ROUTES[0], 'tax', 6], [EVIDENCE_ROUTES[1], 'storage', 5]]) {
    const p = await read(`.${route}index.html`);
    assert.equal(p('h1').length, 1); assert.equal(p('.ss-toc').length, 1);
    assert.equal(p('.ss-research h2').length, headings);
    for (const link of p('.ss-toc a').toArray()) assert.equal(p(p(link).attr('href')).length, 1);
    assert.equal(p(`#evidence-${kind}-form input:not([disabled]), #evidence-${kind}-form button:not([disabled])`).length, 0);
    assert.equal(p(`#evidence-${kind}-form input[value]`).length, 0);
    assert.equal(p('#ss-stay-evidence-script[type=module]').length, 1);
    assert.equal(p('script[src*=googlesyndication], ins.adsbygoogle').length, 0);
    assert.match(p('noscript').text(), /그대로 읽을 수 있습니다/);
  }
  const tax = await read('.' + EVIDENCE_ROUTES[0] + 'index.html'); assert.match(tax('#tokyo-tax-evidence').text(), /505엔/);
  assert.equal(tax(`#tokyo-tax-evidence a[href="${EVIDENCE_SOURCES.taxQa}"]`).length, 1);
  const storage = await read('.' + EVIDENCE_ROUTES[1] + 'index.html'); assert.match(storage('.ss-research').text(), /실제로|직접 보관/); assert.match(storage('.ss-research').text(), /20:30/);
});
test('four-counter download matches the curated data, including explicit sizes and source', async () => {
  const csv = await fs.readFile('assets/tokyo-storage-counters.csv', 'utf8');
  assert.equal(csv.trim().split('\n').length, 5);
  for (const counter of TOKYO_COUNTERS) for (const value of [counter.name, counter.gate, counter.open, counter.close]) assert.ok(csv.includes(value));
  assert.match(csv, /M_over_100_to_200cm_JPY/); assert.ok(csv.includes(EVIDENCE_SOURCES.bags));
});
test('changed documents match sitemaps while publication and unrelated transport review dates survive', async () => {
  const map = load(await fs.readFile('page-sitemap.xml', 'utf8'), { xml: true });
  for (const route of EVIDENCE_ROUTES) {
    const p = await read(`.${route}index.html`);
    const modified = EVIDENCE_ROUTES.slice(0, 2).includes(route) ? EVIDENCE_MODIFIED : p('meta[property="og:updated_time"]').attr('content');
    assert.ok(Date.parse(modified) >= Date.parse(EVIDENCE_MODIFIED));
    assert.equal(p('meta[property="og:updated_time"]').attr('content'), modified);
    assert.equal(map('url').filter((_, node) => map(node).find('loc').text() === 'https://shootsense.com' + route).find('lastmod').text(), modified);
  }
  for (const [route, published] of [[EVIDENCE_ROUTES[0], '2026-11-22T22:15:00+09:00'], [EVIDENCE_ROUTES[1], '2026-11-24T00:46:00+09:00']]) {
    const graph = JSON.parse((await read(`.${route}index.html`))('script.rank-math-schema').text())['@graph'];
    for (const node of graph.filter(n => n.dateModified)) { assert.equal(node.dateModified, EVIDENCE_MODIFIED); assert.equal(node.datePublished, published); }
  }
  assert.equal((await read('analysis/tokyo-late-checkin/index.html'))('meta[property="og:updated_time"]').attr('content'), '2026-12-13T20:36:00+09:00');
  assert.equal((await read('privacy-policy/index.html'))('#tokyo-evidence-privacy').length, 1);
});
test('application code does not transmit or persist inputs and disables export on invalid results', async () => {
  const source = await fs.readFile('assets/tokyo-stay-evidence-ui.js', 'utf8');
  assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|history\.|\.innerHTML\s*=/);
  assert.match(source, /download.disabled = true/); assert.match(source, /URL.revokeObjectURL/);
});
test('finalization is stable when repeated in an isolated fixture', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-stay-evidence-'));
  const files = [...EVIDENCE_ROUTES.map(route => route.slice(1) + 'index.html'), 'page-sitemap.xml', 'sitemap_index.xml'];
  const hash = value => createHash('sha256').update(value).digest('hex');
  try {
    await fs.mkdir(path.join(root, 'assets'));
    for (const file of files) { await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true }); await fs.copyFile(file, path.join(root, file)); }
    await finalizeTokyoStayEvidence(root); const before = await Promise.all(files.map(file => fs.readFile(path.join(root, file))));
    await finalizeTokyoStayEvidence(root);
    for (const [i, file] of files.entries()) assert.equal(hash(await fs.readFile(path.join(root, file))), hash(before[i]), file);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
