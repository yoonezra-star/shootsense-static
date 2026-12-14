import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import { finalizeHomePhotography, HOME_FEATURES, HOME_PHOTO_MODIFIED } from './finalize-home-photography.mjs';
const read = async f => load(await fs.readFile(f, 'utf8'));

test('home has one named photographic introduction and three existing indexed destination links', async () => {
  const p = await read('index.html');
  assert.equal(p('h1').length, 1); assert.equal(p('h1').text(), '여행정보엑스퍼트');
  assert.equal(p('.ss-home-intro + #ss-home-featured + [aria-labelledby="home-guides-title"]').length, 1);
  assert.equal(p('.ss-home-hero>img').length, 1); assert.equal(p('.ss-home-photo-story').length, 3);
  for (const f of HOME_FEATURES) {
    assert.equal(p(`#ss-home-featured .ss-home-story-link[href="/${f.slug}/"]`).length, 1);
    const dest = await read(f.slug + '/index.html');
    assert.ok(!/noindex/.test(dest('meta[name=robots]').attr('content')));
    assert.match(dest('.ss-post-body').text(), /공식|확인/);
  }
});

test('four local images have real dimensions, responsive sources, alt text and appropriate loading priority', async () => {
  const p = await read('index.html'); const images = p('.ss-home-hero>img, .ss-home-photo-story img');
  assert.equal(images.length, 4);
  for (const [i, n] of images.toArray().entries()) {
    const img = p(n); assert.ok(img.attr('alt').length > 10);
    assert.ok(Number(img.attr('width')) > 0 && Number(img.attr('height')) > 0);
    assert.equal(img.attr('loading'), i === 0 ? 'eager' : 'lazy');
    assert.equal(img.attr('fetchpriority'), i === 0 ? 'high' : undefined);
    assert.equal(img.attr('srcset').split(', ').length, 3); assert.ok(img.attr('sizes'));
    assert.ok(img.attr('src').startsWith('/assets/home-photos/'));
    await fs.access(img.attr('src').slice(1));
  }
  assert.equal(p('#ss-home-photo-style').attr('href'), '/assets/home-photography.css');
  assert.equal(p('head').children().last().attr('id'), 'ss-home-photo-style');
  const css = await fs.readFile('assets/home-photography.css', 'utf8');
  assert.ok(!/gradient|animation|font-size:[^;]*vw/.test(css));
});

test('photo records have valid hashes, bounded payloads and file-specific author/license links', async () => {
  const { photos } = JSON.parse(await fs.readFile('assets/home-photos/credits.json', 'utf8'));
  const p = await read('index.html'); assert.equal(photos.length, 4);
  for (const photo of photos) {
    const credit = p('#ss-photo-' + photo.id); assert.equal(credit.length, 1);
    assert.ok(credit.text().includes(photo.author)); assert.ok(credit.text().includes(photo.year));
    assert.equal(credit.find('a').first().attr('href'), photo.sourcePage);
    assert.equal(credit.find('a').last().attr('href'), photo.licenseUrl);
    for (const v of photo.variants) {
      const bytes = await fs.readFile(v.src.slice(1));
      assert.equal(bytes.length, v.bytes); assert.ok(v.bytes < 350000);
      assert.equal(createHash('sha256').update(bytes).digest('hex'), v.sha256);
    }
    if (photo.license === 'CC BY-SA 4.0') assert.match(credit.text(), /변환본에도 CC BY-SA 4.0/);
  }
  assert.equal(p('#ss-home-photo-credits>h2').length, 1);
  assert.match(p('#ss-home-photo-credits').text(), /직접 촬영·방문 기록이 아니며/);
  assert.match(p('#ss-home-photo-credits').text(), /현재 운영·시설·안전 상태를 보증하지 않습니다/);
});

test('travel scope, historical review links and tools survive the photographic navigation change', async () => {
  const p = await read('index.html');
  assert.match(p('#ss-home-method').text(), /현장 방문 후기나 실시간 예약·운행 확인 서비스는 아닙니다/);
  assert.match(p('#ss-home-method').text(), /일본 현지 시각 기준/);
  assert.equal(p('#ss-home-source-review a').length, 17);
  assert.match(p('#ss-home-source-review time').text(), /2026.11.24/);
  assert.equal(p('.ss-region-list li').length, 8);
  assert.equal(p('[aria-labelledby="home-guides-title"] .ss-guide-list>li').length, 4);
  assert.equal(p('#ss-home-start-hub a').attr('href'), '/travel-tips/');
  assert.equal(p('.ss-site-footer a[href="mailto:replyleaders01@gmail.com"]').length, 1);
});

test('home metadata and sitemap use the photo revision date without changing destination review dates', async () => {
  const p = await read('index.html');
  const modified = p('meta[property="og:updated_time"]').attr('content');
  assert.ok(Date.parse(modified) >= Date.parse(HOME_PHOTO_MODIFIED));
  assert.match(p('meta[property="og:image"]').attr('content'), /tokyo-panorama-1600.webp$/);
  const schema = JSON.parse(p('script.rank-math-schema').text());
  assert.equal(schema['@graph'].find(n => n['@type'] === 'WebPage').dateModified, modified);
  const map = load(await fs.readFile('page-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(map('url').filter((_, n) => map(n).find('loc').text() === 'https://shootsense.com/').find('lastmod').text(), modified);
  for (const f of HOME_FEATURES) assert.notEqual((await read(f.slug + '/index.html'))('meta[property="article:modified_time"]').attr('content'), HOME_PHOTO_MODIFIED);
});

test('home finalizer is byte-idempotent and does not write articles or the post sitemap', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-home-photos-'));
  const files = ['index.html', 'page-sitemap.xml', 'sitemap_index.xml', 'post-sitemap.xml', 'assets/home-photos/credits.json', HOME_FEATURES[0].slug + '/index.html'];
  try {
    for (const f of files) { await fs.mkdir(path.dirname(path.join(root, f)), { recursive: true }); await fs.copyFile(f, path.join(root, f)); }
    const prior = await Promise.all(files.map(f => fs.readFile(path.join(root, f))));
    await finalizeHomePhotography(root); const once = await Promise.all(files.map(f => fs.readFile(path.join(root, f))));
    await finalizeHomePhotography(root);
    for (const [i, f] of files.entries()) {
      assert.deepEqual(await fs.readFile(path.join(root, f)), once[i], f);
      assert.deepEqual(once[i], prior[i], f);
    }
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
