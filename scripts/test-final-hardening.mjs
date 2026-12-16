import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { versionToolAssets } from './lib/version-tool-assets.mjs';
import { load } from 'cheerio';
import { hasPackingData } from '../assets/packing-weight-math.js';
import { finalizeDestinationDiscovery } from './build-destination-compare.mjs';
import { DESTINATIONS, DESTINATION_PUBLISHED, DESTINATION_MODIFIED } from './destination-compare-content.mjs';
import { setRegionalReviewDate } from './finalize-regional-decisions.mjs';
const empty = () => ({ bagA: '', bagB: '', limitA: '', limitB: '', combined: '', useB: false, items: [{ name: '', grams: '', quantity: '1', included: true, bag: 'a' }] });

test('fingerprinted tool files preserve exact bytes and map relative dependencies to their release', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-assets-'));
  try {
    await fs.mkdir(path.join(root, 'assets'));
    const bytes = Buffer.from('export const value = 1;\n');
    await fs.writeFile(path.join(root, 'assets/example.js'), bytes);
    const first = await versionToolAssets(root, ['/assets/example.js']);
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
    const target = `/assets/tool-build/example.${hash}.js`;
    assert.equal(first.urls['/assets/example.js'], target);
    assert.equal(first.imports['/assets/example.js'], target);
    assert.equal(first.imports['/assets/tool-build/example.js'], target);
    assert.deepEqual(await fs.readFile(path.join(root, target.slice(1))), bytes);
    assert.deepEqual(await versionToolAssets(root, ['/assets/example.js']), first);
    await fs.writeFile(path.join(root, 'assets/example.js'), 'export const value = 2;\n');
    const next = await versionToolAssets(root, ['/assets/example.js']);
    assert.notEqual(next.urls['/assets/example.js'], target);
    assert.deepEqual(await fs.readFile(path.join(root, target.slice(1))), bytes);
    await assert.rejects(versionToolAssets(root, ['/assets/../example.js']), /flat tool asset/);
    await fs.writeFile(path.join(root, next.urls['/assets/example.js'].slice(1)), 'corrupt');
    await assert.rejects(versionToolAssets(root, ['/assets/example.js']), /corrupt tool asset/);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('bulk replacement guard ignores untouched rows but protects every explicit input including zero', () => {
  assert.equal(hasPackingData(empty(), { a: '', b: '' }), false);
  assert.equal(hasPackingData({}), false);
  for (const key of ['bagA', 'bagB', 'limitA', 'limitB', 'combined']) assert.equal(hasPackingData({ ...empty(), [key]: '0' }), true, key);
  assert.equal(hasPackingData(empty(), { a: '0', b: '' }), true);
  assert.equal(hasPackingData(empty(), { a: '', b: '2' }), true);
  assert.equal(hasPackingData({ ...empty(), useB: true }), true);
});
test('unfinished or excluded item changes still require bulk replacement confirmation', () => {
  for (const change of [{ name: '물품' }, { grams: 'bad' }, { quantity: '0' }, { quantity: '2' }, { bag: 'b' }, { included: false }]) {
    const input = empty(); Object.assign(input.items[0], change); assert.equal(hasPackingData(input), true);
  }
});
test('later navigation dates survive finalization and match page/index sitemaps without redating sources', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-final-dates-'));
  const files = ['contact/index.html', 'assets/home-photos/credits.json', 'assets/destination-compare.js', 'assets/destination-compare-model.js', 'assets/destination-compare.css', 'index.html', 'guides/index.html', 'privacy-policy/index.html', 'page-sitemap.xml', 'sitemap_index.xml', 'post-sitemap.xml', ...DESTINATIONS.map(record => record.slug + '/index.html')];
  const future = '2026-12-17T01:00:00+09:00';
  try {
    for (const file of files) { await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true }); await fs.copyFile(file, path.join(root, file)); }
    for (const file of ['index.html', 'guides/index.html', 'privacy-policy/index.html']) {
      const p = load(await fs.readFile(path.join(root, file), 'utf8')); setRegionalReviewDate(p, future); await fs.writeFile(path.join(root, file), p.html());
    }
    const protectedFiles = ['post-sitemap.xml', ...DESTINATIONS.map(record => record.slug + '/index.html')];
    const before = await Promise.all(protectedFiles.map(file => fs.readFile(path.join(root, file))));
    await finalizeDestinationDiscovery(root);
    for (const file of ['index.html', 'guides/index.html', 'privacy-policy/index.html']) {
      const p = load(await fs.readFile(path.join(root, file), 'utf8')); assert.equal(p('meta[property="og:updated_time"]').attr('content'), future);
    }
    const map = load(await fs.readFile(path.join(root, 'page-sitemap.xml'), 'utf8'), { xml: true });
    for (const route of ['/', '/guides/', '/privacy-policy/']) assert.equal(map('url').filter((_, n) => map(n).find('loc').text() === 'https://shootsense.com' + route).find('lastmod').text(), future);
    const index = load(await fs.readFile(path.join(root, 'sitemap_index.xml'), 'utf8'), { xml: true });
    assert.equal(index('sitemap').filter((_, n) => index(n).find('loc').text().endsWith('/page-sitemap.xml')).find('lastmod').text(), future);
    const tool = load(await fs.readFile(path.join(root, 'tools/destination-compare/index.html'), 'utf8')); const node = JSON.parse(tool('script.rank-math-schema').text())['@graph'][0];
    assert.equal(node.datePublished, DESTINATION_PUBLISHED); assert.equal(node.dateModified, DESTINATION_MODIFIED);
    for (const [i, file] of protectedFiles.entries()) assert.deepEqual(await fs.readFile(path.join(root, file)), before[i]);
    const once = await fs.readFile(path.join(root, 'index.html')); await finalizeDestinationDiscovery(root); assert.deepEqual(await fs.readFile(path.join(root, 'index.html')), once);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
