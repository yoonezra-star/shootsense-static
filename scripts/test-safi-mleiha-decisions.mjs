import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { load } from 'cheerio';
import { SM_DECISIONS, finalizeSafiMleihaDecisions } from './finalize-safi-mleiha-decisions.mjs';
import { SM_DECISION_MODIFIED } from './safi-mleiha-decisions-content.mjs';
import { UAE_CAUTION, UAE_SAFETY_URL } from './safi-mleiha-content.mjs';
import { REGIONAL_DECISIONS } from './finalize-regional-decisions.mjs';
import { ASIA_DECISIONS } from './finalize-tuyhoa-kodai-decisions.mjs';
import { BAN_LU_DECISIONS } from './finalize-banpong-lushan-decisions.mjs';
import { sourceFollowupReviewDate } from './finalize-regional-source-followup.mjs';
const read = async f => load(await fs.readFile(f, 'utf8'));
for (const [i, a] of SM_DECISIONS.entries()) {
  test(`${a.id}: focused static aids preserve URL, publication and honest source snapshots`, async () => {
    const p = await read(a.slug + '/index.html');
    assert.ok(p('.ss-post-body').text().replace(/\s+/g, ' ').trim().length < [3726, 4648][i] * .8);
    assert.equal(p('.ss-place-answer').length, 1);
    assert.equal(p('.ss-place-table').length, a.id === 'safi' ? 3 : 2);
    assert.equal(p('.ss-place-route>li').length, 4);
    assert.equal(p('h1').length, 1); assert.equal(p('.ss-toc').length, 1);
    assert.equal(p('.ss-post-body form, .ss-post-body iframe').length, 0);
    assert.equal(p('link#ss-regional-decisions-style').length, 1);
    assert.ok(!p('meta[name=robots]').attr('content').includes('noindex'));
    assert.equal(decodeURI(p('link[rel=canonical]').attr('href')), 'https://shootsense.com/' + a.slug + '/');
    for (const n of JSON.parse(p('script.rank-math-schema').text())['@graph'].filter(n => n.dateModified)) {
      assert.equal(n.dateModified, sourceFollowupReviewDate(a.slug, SM_DECISION_MODIFIED));
      assert.equal(n.datePublished, ['2026-04-20T00:34:44+09:00', '2026-04-23T00:48:27+09:00'][i]);
    }
    const sheet = await fs.readFile('assets/' + a.sheet, 'utf8');
    assert.match(sheet, /작성 내용을 이 사이트로 제출하지 않습니다/);
    assert.match(sheet, /인증번호/);
    for (const [label, href, status] of a.sources) { assert.ok(sheet.includes(label)); assert.ok(sheet.includes(href)); assert.ok(sheet.includes(status)); }
  });
}
test('Safi calendar examples apply the published Tuesday closure without inventing admission', async () => {
  assert.equal(new Date('2026-12-15T12:00:00Z').getUTCDay(), 2);
  assert.equal(new Date('2026-12-16T12:00:00Z').getUTCDay(), 3);
  const p = await read(SM_DECISIONS[0].slug + '/index.html'); const t = p('.ss-post-body').text();
  assert.match(t, /2026-12-15 화요일/); assert.match(t, /2026-12-16 수요일/);
  assert.match(t, /편집 사례이지 개별 방문 승인이 아닙니다/);
  assert.match(t, /폐관 18:00을 최종 입장 18:00으로 바꾸지 않습니다/);
  assert.match(t, /미확인값을 0분으로 두지 않습니다/);
  assert.doesNotMatch(t, /15:20|17:10|30 − 35/);
});
test('Mleiha warning precedes evidence and newly readable sites do not imply booking or safety', async () => {
  const p = await read(SM_DECISIONS[1].slug + '/index.html');
  const first = p('.ss-post-body').children().first();
  assert.equal(first.attr('class'), 'ss-review-notice'); assert.ok(first.text().includes(UAE_CAUTION));
  assert.equal(first.find('a').attr('href'), UAE_SAFETY_URL);
  assert.equal(first.next().attr('id'), 'ss-mleiha-source-review');
  const source = p('#ss-mleiha-source-review').text();
  assert.match(source, /홈페이지 본문 열람 성공/); assert.match(source, /시간·요금을 포함한 원문 열람/);
  assert.match(source, /예약·결제·취소 규정·픽업 배정은 시험하지 않음/);
  const body = p('.ss-post-body').text();
  assert.match(body, /새 경보 발령일이 아닙니다/);
  assert.match(body, /취소 확정도 환급 입금 완료와 다르고/);
  assert.match(body, /바우처 제안은 현금 반환과 다릅니다/);
});
test('home and category preserve caution while Mleiha retains its independent review date', async () => {
  const home = await read('index.html');
  assert.equal(home('#ss-home-regional-decisions a').length, 8);
  assert.match(home('#ss-home-mleiha-decision').text(), /UAE 전 지역 출국권고.*취소·연기/);
  const cat = await read('middle-east-travel/index.html');
  assert.ok(cat('#ss-uae-review-note').text().includes(UAE_CAUTION));
  assert.equal(cat('.ss-archive-hero').next().attr('id'), 'ss-uae-review-note');
  const collection = JSON.parse(cat('script.rank-math-schema').text())['@graph'].find(n => n['@type'] === 'CollectionPage');
  assert.equal(collection.dateModified, SM_DECISION_MODIFIED); assert.equal(collection.datePublished, undefined);
  for (const f of ['index.html', 'guides/index.html']) assert.ok(Date.parse((await read(f))('meta[property="og:updated_time"]').attr('content')) >= Date.parse(SM_DECISION_MODIFIED));
  assert.equal(cat('meta[property="og:updated_time"]').attr('content'), SM_DECISION_MODIFIED);
  const posts = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(posts('lastmod').toArray().filter(n => posts(n).text() === SM_DECISION_MODIFIED).length, 1);
  const pages = load(await fs.readFile('page-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(pages('url').filter((_, n) => pages(n).find('loc').text() === 'https://shootsense.com/middle-east-travel/').find('lastmod').text(), SM_DECISION_MODIFIED);
});
test('finalizer is repeatable including warning position, and preserves earlier six articles and privacy', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-sm-decisions-'));
  const prior = [...REGIONAL_DECISIONS, ...ASIA_DECISIONS, ...BAN_LU_DECISIONS].map(a => a.slug + '/index.html').concat('privacy-policy/index.html');
  const files = [...SM_DECISIONS.map(a => a.slug + '/index.html'), 'index.html', 'guides/index.html', 'middle-east-travel/index.html', 'post-sitemap.xml', 'page-sitemap.xml', 'sitemap_index.xml'];
  try {
    await fs.mkdir(path.join(root, 'assets'));
    for (const f of [...files, ...prior]) { await fs.mkdir(path.dirname(path.join(root, f)), { recursive: true }); await fs.copyFile(f, path.join(root, f)); }
    const previous = await Promise.all(prior.map(f => fs.readFile(f)));
    await finalizeSafiMleihaDecisions(root);
    const outputs = files.concat(SM_DECISIONS.map(a => 'assets/' + a.sheet));
    const before = await Promise.all(outputs.map(f => fs.readFile(path.join(root, f))));
    await finalizeSafiMleihaDecisions(root);
    for (const [i, f] of outputs.entries()) assert.deepEqual(await fs.readFile(path.join(root, f)), before[i], f);
    for (const [i, f] of prior.entries()) assert.deepEqual(await fs.readFile(path.join(root, f)), previous[i], f);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
