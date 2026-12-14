import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import { compareBangkok, BANGKOK_COST_MODIFIED, BANGKOK_FARE_SOURCE } from '../assets/bangkok-cost.js';
import { finalizeBangkokCost, BANGKOK_COST_ROUTES } from './finalize-bangkok-cost.mjs';
const read = async file => load(await fs.readFile(file, 'utf8'));
const complete = changes => ({ people: '1', railExtra: '0', taxiMeter: '320', taxiToll: '60', taxiOther: '0', grabQuote: '500', grabExtra: '0', railStatus: 'checked', taxiStatus: 'checked', grabStatus: 'checked', ...changes });

test('rail is per adult while meter, surcharge and app quote are per vehicle', () => {
  assert.deepEqual(compareBangkok(complete()).options.map(o => o.total), [45, 430, 500]);
  assert.deepEqual(compareBangkok(complete({ people: '4' })).options.map(o => o.total), [180, 430, 500]);
  const tie = compareBangkok(complete({ people: '4', railExtra: '250' }));
  assert.deepEqual(tie.winners, ['rail', 'taxi']);
  assert.deepEqual(compareBangkok(complete({ people: '4', railExtra: '251' })).winners, ['taxi']);
});
test('meter starting fare is not added again and Grab never inherits public-taxi surcharge', () => {
  const r = compareBangkok(complete({ taxiMeter: '35', taxiToll: '0', grabQuote: '430', grabExtra: '0' }));
  assert.equal(r.options[1].total, 85); assert.equal(r.options[2].total, 430);
});
test('decimal amounts are combined in satang without floating-point accumulation', () => {
  const r = compareBangkok(complete({ taxiMeter: '0.1', taxiToll: '0.2', taxiOther: '0.3', grabQuote: '0.1', grabExtra: '0.2' }));
  assert.equal(r.options[1].total, 50.6); assert.equal(r.options[2].total, 0.3);
});
test('missing values are not free and unknown conditions block a cheapest conclusion', () => {
  assert.equal(compareBangkok().comparable, false);
  for (const field of ['people', 'railExtra', 'taxiMeter', 'taxiToll', 'taxiOther', 'grabQuote', 'grabExtra']) {
    const r = compareBangkok(complete({ [field]: '' })); assert.equal(r.comparable, false, field); assert.deepEqual(r.winners, []);
  }
  for (const id of ['rail', 'taxi', 'grab']) assert.equal(compareBangkok(complete({ [id + 'Status']: 'unknown' })).comparable, false);
  assert.equal(compareBangkok({ people: null }).people, null);
});
test('an excluded option needs no cost but is never a winning option', () => {
  const r = compareBangkok(complete({ railStatus: 'excluded', railExtra: '', grabStatus: 'checked' }));
  assert.equal(r.comparable, true); assert.deepEqual(r.winners, ['taxi']);
  assert.equal(compareBangkok(complete({ railStatus: 'excluded', grabStatus: 'excluded' })).comparable, false);
});
test('malformed amounts, statuses and group sizes never silently clamp or become zero', () => {
  for (const value of [-1, '0.001', '1e2', 100001, Infinity, NaN, '<script>']) assert.throws(() => compareBangkok(complete({ taxiMeter: value })));
  for (const value of [0, 5, 1.2, '01', '<script>']) assert.throws(() => compareBangkok(complete({ people: value })));
  assert.throws(() => compareBangkok(complete({ railStatus: 'verified-by-site' })));
});
test('fare analysis precedes Grab details, preserving six sections and one complete TOC', async () => {
  const p = await read('honja-southeast-asia-safety/index.html');
  const ids = p('.ss-post-body h2').toArray().map(n => p(n).attr('id'));
  assert.equal(ids.length, 6); assert.ok(ids.indexOf('arrival-fare-components') < ids.indexOf('arrival-grab-pin'));
  assert.equal(p('.ss-toc').length, 1);
  assert.deepEqual(p('.ss-toc a').toArray().map(n => p(n).attr('href')), ids.map(id => '#' + id));
  assert.equal(p('#bangkok-cost-evidence').length, 1); assert.equal(p('#bangkok-past-notices:not([open])').length, 1);
  assert.equal(p(`#bangkok-cost-evidence a[href="${BANGKOK_FARE_SOURCE}"]`).length, 1);
  assert.match(p('#bangkok-cost-evidence').text(), /ANA는 철도 운영자가 아닌 항공사 안내/);
  assert.match(p('#bangkok-cost-evidence').text(), /320·60은 파야타이행 실제 운임 견적이 아닙니다/);
  assert.equal(p('#bangkok-cost-form input[value]').length, 0);
  assert.equal(p('#bangkok-cost-form input:not([disabled]), #bangkok-cost-form select:not([disabled]), #bangkok-cost-form button:not([disabled])').length, 0);
  assert.equal(p('#ss-bangkok-cost-script[type=module]').length, 1);
});
test('review dates advance narrowly and original publication and Tokyo source dates survive', async () => {
  for (const route of BANGKOK_COST_ROUTES) {
    const page = await read(`.${route}index.html`);
    const modified = ['/', '/guides/', '/privacy-policy/'].includes(route) ? page('meta[property="og:updated_time"]').attr('content') : BANGKOK_COST_MODIFIED;
    assert.ok(Date.parse(modified) >= Date.parse(BANGKOK_COST_MODIFIED));
    assert.equal(page('meta[property="og:updated_time"]').attr('content'), modified);
    for (const node of JSON.parse(page('script.rank-math-schema').text())['@graph'].filter(n => n.dateModified)) assert.equal(node.dateModified, modified);
    const map = load(await fs.readFile(route === BANGKOK_COST_ROUTES[0] ? 'post-sitemap.xml' : 'page-sitemap.xml', 'utf8'), { xml: true });
    assert.equal(map('url').filter((_, n) => map(n).find('loc').text() === 'https://shootsense.com' + route).find('lastmod').text(), modified);
  }
  const p = await read('honja-southeast-asia-safety/index.html');
  const graph = JSON.parse(p('script.rank-math-schema').text())['@graph'];
  assert.equal(graph.find(n => n['@type'] === 'BlogPosting').datePublished, '2025-05-17T10:07:38+09:00');
  assert.equal((await read('analysis/tokyo-stay-cost/index.html'))('meta[property="og:updated_time"]').attr('content'), '2026-12-13T22:56:00+09:00');
  assert.equal((await read('privacy-policy/index.html'))('#bangkok-cost-privacy').length, 1);
  const map = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(map('url').length, 18); assert.equal(map('lastmod').toArray().filter(n => map(n).text() === BANGKOK_COST_MODIFIED).length, 1);
});
test('calculation source has no upload, URL input persistence or HTML injection', async () => {
  const js = await fs.readFile('assets/bangkok-cost-ui.js', 'utf8');
  assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|history\.|\.innerHTML\s*=/);
  assert.match(js, /download.disabled = true/); assert.match(js, /URL.revokeObjectURL/);
});
test('finalizer is idempotent in an isolated fixture', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-bangkok-cost-'));
  const files = [...BANGKOK_COST_ROUTES.map(r => r.slice(1) + 'index.html'), 'post-sitemap.xml', 'page-sitemap.xml', 'sitemap_index.xml'];
  const hash = value => createHash('sha256').update(value).digest('hex');
  try {
    for (const file of files) { await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true }); await fs.copyFile(file, path.join(root, file)); }
    await finalizeBangkokCost(root); const before = await Promise.all(files.map(file => fs.readFile(path.join(root, file))));
    await finalizeBangkokCost(root);
    for (const [i, file] of files.entries()) assert.equal(hash(await fs.readFile(path.join(root, file))), hash(before[i]), file);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
