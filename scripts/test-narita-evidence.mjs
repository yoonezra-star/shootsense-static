import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { compareNarita, NARITA_DATA } from '../assets/narita-fares.js';
import { finalizeNaritaEvidence } from './finalize-narita-evidence.mjs';
import { NARITA_MODIFIED, NARITA_ROUTE } from './narita-evidence-content.mjs';
import { readHubEntries } from './build-guide-hub.mjs';
import { EVIDENCE_MODIFIED } from '../assets/tokyo-stay-evidence.js';
const checked = changes => ({ category: 'normal', baggage: 'meets', busStatus: 'checked', railStatus: 'checked', busExtra: '0', railExtra: '0', ...changes });
const read = async file => load(await fs.readFile(file, 'utf8'));

test('published official fares and independent derived examples agree', () => {
  assert.deepEqual([NARITA_DATA.busNormal, NARITA_DATA.busLate, NARITA_DATA.rail], [1500, 3000, 3140]);
  const normal = compareNarita(checked());
  assert.equal(normal.comparable, true); assert.equal(normal.costsDifference, 1640); assert.equal(normal.cheaper, 'bus');
  const reversal = compareNarita(checked({ busExtra: 2000 }));
  assert.equal(reversal.bus.total, 3500); assert.equal(reversal.rail.total, 3140); assert.equal(reversal.cheaper, 'rail'); assert.equal(reversal.costsDifference, 360);
  const late = compareNarita(checked({ category: 'late', busExtra: 200 }));
  assert.equal(late.breakEvenExtraDifference, 140); assert.equal(late.costsDifference, 60); assert.equal(late.cheaper, 'rail');
});
test('both exact break-even boundaries and symmetric extra costs behave correctly', () => {
  for (const [category, boundary] of [['normal', 1640], ['late', 140]]) {
    assert.equal(compareNarita(checked({ category, busExtra: boundary })).cheaper, 'equal');
    assert.equal(compareNarita(checked({ category, busExtra: boundary + 1 })).cheaper, 'rail');
    assert.equal(compareNarita(checked({ category, busExtra: boundary - 1 })).cheaper, 'bus');
    assert.equal(compareNarita(checked({ category, busExtra: 300, railExtra: 300 })).costsDifference, boundary);
  }
});
test('blank is not zero and unknown fare never defaults to normal', () => {
  const blank = compareNarita(); assert.equal(blank.bus.total, null); assert.equal(blank.rail.total, null); assert.equal(blank.cheaper, null);
  for (const name of ['busExtra', 'railExtra', 'category']) {
    const r = compareNarita(checked({ [name]: name === 'category' ? 'unknown' : '' }));
    assert.equal(r.comparable, false); assert.equal(r.cheaper, null); assert.equal(r.costsDifference, null);
  }
  assert.equal(compareNarita(checked({ busExtra: ' ' })).bus.extra, null);
});
test('unknown or disallowed travel conditions cannot produce a selectable cheaper candidate', () => {
  for (const field of ['baggage', 'busStatus', 'railStatus']) assert.equal(compareNarita(checked({ [field]: 'unknown' })).comparable, false);
  for (const changes of [{ baggage: 'outside' }, { busStatus: 'unavailable' }, { railStatus: 'unavailable' }]) {
    const result = compareNarita(checked(changes)); assert.equal(result.comparable, false);
    assert.ok(result.bus.status === 'excluded' || result.rail.status === 'excluded');
  }
});
test('invalid or adversarial costs and choice values fail without rounding', () => {
  for (const value of [-1, 1.1, 1000001, NaN, Infinity, '1e2', '1<script>', 'true']) assert.throws(() => compareNarita(checked({ busExtra: value })));
  for (const field of ['category', 'baggage', 'busStatus', 'railStatus']) assert.throws(() => compareNarita(checked({ [field]: 'invented' })));
  assert.equal(compareNarita(checked({ busExtra: '1000000' })).bus.total, 1001500);
});
test('one static evidence section and TOC survive without JS, with primary source provenance', async () => {
  const page = await read('analysis/tokyo-late-checkin/index.html');
  assert.equal(page('h1').length, 1); assert.equal(page('.ss-toc').length, 1); assert.equal(page('#narita-evidence').length, 1);
  for (const id of ['narita-fares-title', 'narita-conditions', 'narita-calculator', 'late-rule', 'late-date', 'late-contact', 'late-decision']) {
    assert.equal(page(`#${id}`).length, 1); assert.equal(page(`.ss-toc a[href="#${id}"]`).length, 1);
  }
  assert.match(page('#narita-evidence').text(), /1,640엔/); assert.match(page('#narita-evidence').text(), /140엔/);
  assert.match(page('#narita-evidence noscript').text(), /자바스크립트 없이도/);
  assert.equal(page('#narita-form input:not([disabled]), #narita-form select:not([disabled]), #narita-form button:not([disabled])').length, 0);
  assert.equal(page('#narita-form input[value]').length, 0);
  for (const url of [NARITA_DATA.busSource, NARITA_DATA.railSource, NARITA_DATA.baggageSource]) assert.ok(page(`#narita-evidence a[href="${url}"]`).length);
  assert.match(page('.ss-research-header').text(), /숙소 규정 대조 2026-11-24/);
  assert.equal(page('link[rel=canonical]').attr('href'), 'https://shootsense.com' + NARITA_ROUTE);
});
test('dates advance only for five changed documents; source publication dates and articles stay separate', async () => {
  const routes = ['/', NARITA_ROUTE, '/tools/arrival-check/', '/privacy-policy/', '/guides/'];
  const map = load(await fs.readFile('page-sitemap.xml', 'utf8'), { xml: true });
  for (const route of routes) {
    const page = await read(`.${route}index.html`);
    const modified = ['/', '/privacy-policy/', '/guides/'].includes(route) ? page('meta[property="og:updated_time"]').attr('content') : NARITA_MODIFIED;
    assert.ok(Date.parse(modified) >= Date.parse(NARITA_MODIFIED));
    assert.equal(page('meta[property="og:updated_time"]').attr('content'), modified);
    for (const node of JSON.parse(page('script.rank-math-schema').text())['@graph'].filter(node => node.dateModified)) assert.equal(node.dateModified, modified);
    assert.equal(map('url').filter((_, node) => map(node).find('loc').text() === 'https://shootsense.com' + route).find('lastmod').text(), modified);
  }
  const article = await read('analysis/tokyo-late-checkin/index.html');
  assert.equal(JSON.parse(article('script.rank-math-schema').text())['@graph'][0].datePublished, '2026-11-24T00:46:00+09:00');
  assert.equal((await read('index.html'))('[aria-labelledby="home-guides-title"] + #ss-home-narita + #ss-home-lab').length, 1);
  assert.equal((await read('privacy-policy/index.html'))('#narita-input-privacy').length, 1);
  assert.equal((await read('tools/arrival-check/index.html'))('#ss-arrival-fares a').attr('target'), '_blank');
  assert.ok(!load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true })('lastmod').toArray().some(node => load(node).text() === NARITA_MODIFIED));
});
test('source code preserves input privacy and reports validation errors without HTML injection', async () => {
  const source = await fs.readFile('assets/narita-compare.js', 'utf8');
  assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|history\.|\.innerHTML\s*=/);
  assert.match(source, /textContent/); assert.match(source, /URL\.revokeObjectURL/);
});
test('directory keeps the existing analysis URL and makes Narita research discoverable', async () => {
  const entries = await readHubEntries();
  assert.equal(entries.length, 26);
  const entry = entries.find(item => item.href === NARITA_ROUTE);
  assert.match(entry.title, /나리타/); assert.match(entry.keywords, /NEX/); assert.match(entry.summary, /성인 편도 공식 운임/);
  const page = await read('guides/index.html');
  const row = page('[data-guide-row]').filter((_, node) => page(node).find(`a[href="${NARITA_ROUTE}"]`).length > 0);
  assert.equal(row.length, 1); assert.match(row.attr('data-keywords'), /나리타/); assert.match(row.text(), /나리타/);
});
test('evidence finalizer is idempotent in an isolated fixture', async () => {
  const os = await import('node:os'); const path = await import('node:path');
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-narita-'));
  const files = ['index.html', 'analysis/tokyo-late-checkin/index.html', 'tools/arrival-check/index.html', 'privacy-policy/index.html', 'guides/index.html', 'page-sitemap.xml', 'sitemap_index.xml'];
  try {
    for (const file of files) { await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true }); await fs.copyFile(file, path.join(root, file)); }
    await finalizeNaritaEvidence(root);
    const before = await Promise.all(files.map(file => fs.readFile(path.join(root, file), 'utf8')));
    await finalizeNaritaEvidence(root);
    const { createHash } = await import('node:crypto');
    for (const [i, file] of files.entries()) assert.equal(createHash('sha256').update(await fs.readFile(path.join(root, file))).digest('hex'), createHash('sha256').update(before[i]).digest('hex'), file);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
