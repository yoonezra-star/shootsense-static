import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { load } from 'cheerio';
import { finalizeRegionalDiscovery, REGIONAL_DISCOVERY_ARTICLES, REGIONAL_DISCOVERY_MODIFIED, regionalDirectoryUrl } from './finalize-regional-discovery.mjs';
import { matchesGuide, readGuideFilters } from '../assets/guide-search.js';
const read = async f => load(await fs.readFile(f, 'utf8'));
test('home consolidates the same eight places into one list without losing caution or legacy anchors', async () => {
  const p = await read('index.html');
  assert.equal(p('.ss-region-list').length, 1);
  assert.equal(p('.ss-region-list').closest('.ss-home-band').attr('id'), 'ss-home-regional-decisions');
  assert.equal(p('[id="home-regions-title"]').length, 1);
  for (const a of REGIONAL_DISCOVERY_ARTICLES) assert.equal(p(`#ss-home-regional-decisions a[href="/${a.slug}/"]`).length, 1);
  assert.match(p('#ss-home-mleiha-decision').text(), /UAE 전 지역 출국권고/);
  assert.equal(p('#ss-home-regional-directory a').attr('href'), regionalDirectoryUrl());
  assert.equal(p('#ss-home-review-records').length, 1); assert.equal(p('#ss-home-source-review a').length, 17);
});
test('directory review dates and evidence anchors come from each actual article, not the navigation update', async () => {
  const hub = await read('guides/index.html');
  assert.equal(hub('[data-guide-row]').length, 26);
  assert.equal(hub('.ss-directory-review').length, 8);
  assert.equal(hub('#regional-guides').length, 1);
  for (const a of REGIONAL_DISCOVERY_ARTICLES) {
    const p = await read(a.slug + '/index.html'); const heading = hub('#regional-guide-' + a.id);
    assert.equal(heading.find('a').attr('href'), '/' + a.slug + '/');
    const review = heading.closest('[data-guide-row]').find('.ss-directory-review');
    assert.equal(review.find('time').attr('datetime'), p('meta[property="article:modified_time"]').attr('content'));
    assert.notEqual(review.find('time').attr('datetime'), REGIONAL_DISCOVERY_MODIFIED);
    assert.equal(review.find('a').attr('href'), '/' + a.slug + '/#ss-' + a.id + '-source-review');
    assert.equal(p('#ss-' + a.id + '-source-review').length, 1);
  }
});
test('regional return paths use existing allowlisted filters and visible static fragment targets', async () => {
  const hub = await read('guides/index.html');
  const rows = hub('[data-guide-row]').toArray().map(n => ({ type: hub(n).attr('data-type'), topic: hub(n).attr('data-topic'), region: hub(n).attr('data-region'), text: hub(n).text() }));
  assert.equal(rows.filter(r => matchesGuide(r, readGuideFilters(new URL(regionalDirectoryUrl(), 'https://shootsense.com').search))).length, 8);
  assert.throws(() => regionalDirectoryUrl('unknown'), /Unknown regional/);
  for (const a of REGIONAL_DISCOVERY_ARTICLES) {
    const p = await read(a.slug + '/index.html'); const nav = p('#ss-regional-return');
    assert.equal(nav.length, 1); assert.equal(nav.find('a').length, 2);
    assert.equal(p('.ss-post-body').next().attr('id'), 'ss-regional-return');
    assert.equal(p('.ss-post-body #ss-regional-return, .ss-toc #ss-regional-return').length, 0);
    const url = new URL(nav.find('a').first().attr('href'), 'https://shootsense.com');
    const region = hub('#regional-guide-' + a.id).closest('[data-guide-row]').attr('data-region');
    assert.equal(url.searchParams.get('region'), region);
    assert.equal(hub(url.hash).length, 1);
    const matches = rows.filter(r => matchesGuide(r, readGuideFilters(url.search)));
    assert.equal(matches.length, region === 'europe' ? 2 : 1);
  }
});
test('document fragments and IDs across discovery pages and eight articles resolve exactly once', async () => {
  const files = ['index.html', 'guides/index.html', ...REGIONAL_DISCOVERY_ARTICLES.map(a => a.slug + '/index.html')];
  const documents = new Map(await Promise.all(files.map(async f => [f, await read(f)])));
  for (const [f, p] of documents) {
    assert.equal(p('#ss-regional-discovery-style').length, 1, f);
    assert.equal(p('head').children().last().attr('id'), f === 'index.html' ? 'ss-home-photo-style' : 'ss-regional-discovery-style', f);
    const ids = p('[id]').toArray().map(n => p(n).attr('id')); assert.equal(new Set(ids).size, ids.length, f);
    for (const node of p('a[href]').toArray()) {
      const url = new URL(p(node).attr('href'), 'https://shootsense.com/' + f);
      if (url.origin !== 'https://shootsense.com' || !url.hash || /^(case|workflow)=/.test(url.hash.slice(1))) continue;
      const target = decodeURIComponent(url.pathname).replace(/^\//, ''); const key = target.endsWith('/') ? target + 'index.html' : target || 'index.html';
      const dest = documents.get(key); if (!dest) continue;
      assert.equal(dest('[id]').toArray().filter(n => dest(n).attr('id') === decodeURIComponent(url.hash.slice(1))).length, 1, f + ' -> ' + url.href);
    }
  }
});
test('repeated navigation finalization preserves every body, source panel, review date and post sitemap', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-regional-discovery-'));
  const articles = REGIONAL_DISCOVERY_ARTICLES.map(a => a.slug + '/index.html');
  const files = [...articles, 'index.html', 'guides/index.html', 'post-sitemap.xml', 'page-sitemap.xml', 'sitemap_index.xml'];
  const snapshot = p => JSON.stringify({ body: p('.ss-post-body').html(), source: p('.ss-source-review').html(), meta: p('meta[property="article:modified_time"]').attr('content'), schema: p('script.rank-math-schema').text(), toc: p('.ss-toc').html(), title: p('h1').text() });
  try {
    for (const f of files) { await fs.mkdir(path.dirname(path.join(root, f)), { recursive: true }); await fs.copyFile(f, path.join(root, f)); }
    const prior = await Promise.all(articles.map(async f => snapshot(await read(f)))); const postMap = await fs.readFile('post-sitemap.xml');
    await finalizeRegionalDiscovery(root); const before = await Promise.all(files.map(f => fs.readFile(path.join(root, f))));
    await finalizeRegionalDiscovery(root);
    for (const [i, f] of files.entries()) assert.deepEqual(await fs.readFile(path.join(root, f)), before[i], f);
    for (const [i, f] of articles.entries()) assert.equal(snapshot(await read(path.join(root, f))), prior[i], f);
    assert.deepEqual(await fs.readFile(path.join(root, 'post-sitemap.xml')), postMap);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
