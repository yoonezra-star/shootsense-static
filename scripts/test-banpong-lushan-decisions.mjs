import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { load } from 'cheerio';
import { BAN_LU_DECISIONS, finalizeBanpongLushanDecisions } from './finalize-banpong-lushan-decisions.mjs';
import { BAN_LU_DECISION_MODIFIED } from './banpong-lushan-decisions-content.mjs';
import { REGIONAL_DECISIONS } from './finalize-regional-decisions.mjs';
import { ASIA_DECISIONS } from './finalize-tuyhoa-kodai-decisions.mjs';
import { sourceFollowupReviewDate } from './finalize-regional-source-followup.mjs';
const read = async file => load(await fs.readFile(file, 'utf8'));
for (const [i, article] of BAN_LU_DECISIONS.entries()) {
  test(`${article.id}: outcome-first static aids preserve publication and source provenance`, async () => {
    const p = await read(article.slug + '/index.html');
    assert.ok(p('.ss-post-body').text().length < 3500);
    assert.equal(p('.ss-post-body>.ss-place-answer').length, 1);
    assert.equal(p('.ss-place-table').length, article.id === 'banpong' ? 3 : 2);
    assert.equal(p('.ss-place-route>li').length, 4);
    assert.equal(p('link#ss-regional-decisions-style').length, 1);
    assert.equal(p('.ss-post-body form, .ss-post-body iframe').length, 0);
    assert.ok(!p('meta[name=robots]').attr('content').includes('noindex'));
    assert.equal(decodeURI(p('link[rel=canonical]').attr('href')), 'https://shootsense.com/' + article.slug + '/');
    for (const n of JSON.parse(p('script.rank-math-schema').text())['@graph'].filter(n => n.dateModified)) {
      assert.equal(n.dateModified, sourceFollowupReviewDate(article.slug, BAN_LU_DECISION_MODIFIED));
      assert.equal(n.datePublished, ['2026-03-14T18:48:05+09:00', '2026-03-21T09:10:00+09:00'][i]);
    }
    assert.match(p('.ss-post-body a[href="/tools/stay-compare/"]').text(), /원화 입력/);
    const sheet = await fs.readFile('assets/' + article.sheet, 'utf8');
    for (const [label, url, status] of article.sources) { assert.ok(sheet.includes(label)); assert.ok(sheet.includes(url)); assert.ok(sheet.includes(status)); }
    assert.match(sheet, /작성 내용을 이 사이트로 제출하지 않습니다/);
  });
}
test('two archived event dates do not become a new recurring schedule', async () => {
  assert.equal(2566 - 543, 2023);
  assert.equal(new Date('2023-02-25T12:00:00Z').getUTCDay(), 6);
  assert.equal(new Date('2023-03-05T12:00:00Z').getUTCDay(), 0);
  const p = await read(BAN_LU_DECISIONS[0].slug + '/index.html');
  assert.equal(p('.ss-post-body a[href*="/3224/"]').length, 1);
  assert.match(p('.ss-post-body').text(), /현재 일요일 정기 개최나 운영 요일 변경을 입증하지는 않습니다/);
  assert.match(p('#ss-banpong-source-review').text(), /직접 원문 조회 실패/);
});
test('Lushan comparison includes per-person roundtrip feeder cost and does not sell a package', async () => {
  for (const [R, S, difference] of [[0, 0, 100], [150, 50, 0], [160, 30, -30], [20, 60, 140]]) assert.equal((160 + 70 + 120 + S) - (160 + 90 + R), difference);
  const p = await read(BAN_LU_DECISIONS[1].slug + '/index.html');
  const body = p('.ss-post-body').text();
  assert.match(body, /100 \+ S − R/);
  assert.match(body, /개인 부담 왕복 연결비 R/);
  assert.match(body, /모르는 연결비는 0으로 넣지 않습니다/);
  assert.match(body, /현재 구매 가능한 패키지 견적이 아닙니다/);
  assert.match(p('#ss-lushan-source-review').text(), /직접 원문 요청 실패/);
});
test('home retains this pair choices and only its posts share their review date', async () => {
  const home = await read('index.html');
  assert.equal(home('#ss-home-regional-decisions').length, 1);
  assert.equal(home('#ss-home-regional-decisions a').length, 8);
  for (const a of BAN_LU_DECISIONS) assert.equal(home(`#ss-home-${a.id}-decision a`).length, 1);
  for (const f of ['index.html', 'guides/index.html']) assert.ok(Date.parse((await read(f))('meta[property="og:updated_time"]').attr('content')) >= Date.parse(BAN_LU_DECISION_MODIFIED));
  const posts = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(posts('lastmod').toArray().filter(n => posts(n).text() === BAN_LU_DECISION_MODIFIED).length, 1);
});
test('batch finalizer is repeatable and leaves four earlier regional articles byte-identical', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-ban-lu-decisions-'));
  const prior = [...REGIONAL_DECISIONS, ...ASIA_DECISIONS].map(a => a.slug + '/index.html');
  const files = [...BAN_LU_DECISIONS.map(a => a.slug + '/index.html'), 'index.html', 'guides/index.html', 'post-sitemap.xml', 'page-sitemap.xml', 'sitemap_index.xml'];
  try {
    await fs.mkdir(path.join(root, 'assets'));
    for (const f of [...files, ...prior]) { await fs.mkdir(path.dirname(path.join(root, f)), { recursive: true }); await fs.copyFile(f, path.join(root, f)); }
    const previous = await Promise.all(prior.map(f => fs.readFile(f)));
    await finalizeBanpongLushanDecisions(root);
    const outputs = [...files, ...BAN_LU_DECISIONS.map(a => 'assets/' + a.sheet)];
    const before = await Promise.all(outputs.map(f => fs.readFile(path.join(root, f))));
    await finalizeBanpongLushanDecisions(root);
    for (const [i, f] of outputs.entries()) assert.deepEqual(await fs.readFile(path.join(root, f)), before[i], f);
    for (const [i, f] of prior.entries()) assert.deepEqual(await fs.readFile(path.join(root, f)), previous[i], f);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
