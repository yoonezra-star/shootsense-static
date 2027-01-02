import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import { finalizeRegionalDecisions, REGIONAL_DECISIONS } from './finalize-regional-decisions.mjs';
import { REGIONAL_DECISION_MODIFIED } from './regional-decisions-content.mjs';
import { ASIA_DECISION_MODIFIED } from './tuyhoa-kodai-decisions-content.mjs';
import { sourceFollowupReviewDate } from './finalize-regional-source-followup.mjs';
const read = async file => load(await fs.readFile(file, 'utf8'));
for (const [index, article] of REGIONAL_DECISIONS.entries()) {
  test(`${article.id}: shorter outcome-first content preserves URL, single TOC and source identity`, async () => {
    const p = await read(article.slug + '/index.html');
    const text = p('.ss-post-body').text().replace(/\s+/g, ' ').trim();
    assert.ok(text.length < [3786, 4381][index] * .75);
    assert.equal(p('.ss-post-body h2').length, index === 0 ? 4 : 5);
    assert.equal(p('.ss-post-body>.ss-place-answer').length, 1);
    assert.equal(p('.ss-toc').length, 1); assert.equal(p('h1').length, 1);
    for (const node of p('.ss-toc a').toArray()) assert.equal(p(p(node).attr('href')).length, 1);
    assert.equal(decodeURI(p('link[rel=canonical]').attr('href')), 'https://shootsense.com/' + article.slug + '/');
    assert.equal(p('meta[name=robots]').attr('content').includes('noindex'), false);
    assert.equal(p('.ss-post-body form, .ss-post-body iframe').length, 0);
  });
}
test('Arta December calendar examples have correct weekdays and do not promise transport or entry', async () => {
  assert.equal(new Date('2026-12-20T12:00:00Z').getUTCDay(), 0);
  assert.equal(Math.floor((20 - 1) / 7) + 1, 3);
  assert.equal(new Date('2026-12-22T12:00:00Z').getUTCDay(), 2);
  const p = await read(REGIONAL_DECISIONS[0].slug + '/index.html');
  assert.match(p('.ss-post-body').text(), /12월 20일 · 셋째 일요일/);
  assert.match(p('.ss-post-body').text(), /공통 안내를 적용한 계획 참고이며 개별 입장 확정 아님/);
  assert.match(p('.ss-post-body').text(), /일반 요일 시간표만 보고 박물관 일정을 확정하지 않음/);
  assert.doesNotMatch(p('.ss-post-body').text(), /06:30|20:15|14:00 − 10:20/);
});
test('Civita keeps both directions as four distinct stages and does not treat entry exemption as a lodging bargain', async () => {
  const p = await read(REGIONAL_DECISIONS[1].slug + '/index.html');
  assert.equal(p('.ss-place-route').length, 2); assert.equal(p('.ss-place-route>li').length, 8);
  const text = p('.ss-post-body').text();
  assert.match(text, /D − 5유로/); assert.match(text, /재입장·연속 숙박의 표 처리도 이 식에 포함시키지 않습니다/);
  assert.match(text, /다리 안 실제 주소·면제 증빙·짐의 인계와 최종 청구/);
  assert.match(text, /어느 숙소가 더 싸다는 순위는 만들지 않습니다/);
});
test('source panels and private sheets describe direct reads and unavailable transport evidence separately', async () => {
  for (const article of REGIONAL_DECISIONS) {
    const p = await read(article.slug + '/index.html');
    const panel = p('#ss-' + article.id + '-source-review'); assert.equal(panel.length, 1); assert.equal(panel.find('details[open]').length, 0);
    assert.equal(panel.find('a').length, article.sources.length);
    const sheet = await fs.readFile('assets/' + article.sheet, 'utf8');
    assert.ok(sheet.includes('자료 검토: ' + sourceFollowupReviewDate(article.slug, REGIONAL_DECISION_MODIFIED).slice(0, 10))); assert.match(sheet, /비공개 개인용/); assert.match(sheet, /작성 내용을 이 사이트로 제출하지 않습니다/);
    for (const [, url] of article.sources) assert.ok(sheet.includes(url));
  }
  const arta = await read(REGIONAL_DECISIONS[0].slug + '/index.html'); assert.match(arta('#ss-arta-source-review').text(), /이오아니나→아르타 14:00·18:45, 아르타→이오아니나 14:00·18:30/);
});
test('only the two articles and discovery pages advance, preserving original publication and unrelated reviews', async () => {
  const posts = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(new Set(posts('loc').toArray().map(n => posts(n).text())).size, posts('url').length); assert.equal(posts('lastmod').toArray().filter(n => posts(n).text() === REGIONAL_DECISION_MODIFIED).length, 0);
  for (const [i, article] of REGIONAL_DECISIONS.entries()) {
    const p = await read(article.slug + '/index.html');
    for (const n of JSON.parse(p('script.rank-math-schema').text())['@graph'].filter(n => n.dateModified)) {
      assert.equal(n.dateModified, sourceFollowupReviewDate(article.slug, REGIONAL_DECISION_MODIFIED));
      assert.equal(n.datePublished, ['2026-03-28T21:53:35+09:00', '2026-03-07T12:39:00+09:00'][i]);
    }
    assert.ok(p('.ss-trust-note').text().includes('최종 검토일: ' + sourceFollowupReviewDate(article.slug, REGIONAL_DECISION_MODIFIED).slice(0, 10)));
  }
  for (const file of ['index.html', 'guides/index.html']) assert.ok(Date.parse((await read(file))('meta[property="og:updated_time"]').attr('content')) >= Date.parse(ASIA_DECISION_MODIFIED));
  assert.ok(Date.parse((await read('privacy-policy/index.html'))('meta[property="og:updated_time"]').attr('content')) >= Date.parse('2026-12-13T23:22:00+09:00'));
  assert.equal((await read('honja-southeast-asia-safety/index.html'))('meta[property="article:modified_time"]').attr('content'), '2026-12-13T23:22:00+09:00');
  assert.equal((await read('index.html'))('#ss-home-regional-decisions a').length, 8);
});
test('article rewrites, source panels and worksheets are idempotent in an isolated fixture', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-regional-decisions-'));
  const files = [...REGIONAL_DECISIONS.map(a => a.slug + '/index.html'), 'index.html', 'guides/index.html', 'post-sitemap.xml', 'page-sitemap.xml', 'sitemap_index.xml'];
  const hash = value => createHash('sha256').update(value).digest('hex');
  try {
    await fs.mkdir(path.join(root, 'assets'));
    for (const file of files) { await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true }); await fs.copyFile(file, path.join(root, file)); }
    await finalizeRegionalDecisions(root); const before = await Promise.all(files.map(f => fs.readFile(path.join(root, f))));
    await finalizeRegionalDecisions(root);
    for (const [i, f] of files.entries()) assert.equal(hash(await fs.readFile(path.join(root, f))), hash(before[i]), f);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
