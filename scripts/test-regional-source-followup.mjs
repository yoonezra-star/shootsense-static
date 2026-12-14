import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { load } from 'cheerio';
import { SOURCE_FOLLOWUP_ARTICLES, finalizeRegionalSourceFollowup, sourceFollowupReviewDate } from './finalize-regional-source-followup.mjs';
import { SOURCE_FOLLOWUP_MODIFIED, ACCESS_FOLLOWUP_MODIFIED, CIVITA_FOLLOWUP_MODIFIED, TUYHOA_FOLLOWUP_MODIFIED, BANPONG_FOLLOWUP_MODIFIED, SAFI_RAIL_PDF_URL, KODAI_ROAD_NOTICE_URL, KODAI_ROAD_PDF_URL, SAFI_PUBLISHED_TRAINS } from './regional-source-followup.mjs';
import { REGIONAL_DISCOVERY_ARTICLES } from './finalize-regional-discovery.mjs';
const read = async f => load(await fs.readFile(f, 'utf8'));
test('Safi separates direction, direct trains and missing connecting cells in the dated works PDF', async () => {
  assert.deepEqual(SAFI_PUBLISHED_TRAINS.map(r => r[0]), ['705', '700', '701']);
  assert.equal(15 * 60 - (14 * 60 + 12), 48);
  const p = await read(SOURCE_FOLLOWUP_ARTICLES[0].slug + '/index.html'); const t = p('.ss-post-body').text();
  assert.equal(p(`.ss-post-body a[href="${SAFI_RAIL_PDF_URL}"]`).length, 1);
  for (const marker of ['2026-09-14부터 적용', 'ONCF Info Travaux', 'Casa Voyageurs 17:05 → Safi 21:23', 'Safi 06:00 → Casa Voyageurs 10:18', 'Benguerir 12:10 → Safi 14:12']) assert.ok(t.includes(marker));
  assert.match(t, /소제목은 Casa Voyageurs행.*열은 Casa Vgs→…→Safi 순서/);
  assert.match(t, /704의 Benguerir·Casa 칸은 공란/);
  assert.match(t, /48분이나 관람시간이 아닙니다/);
  assert.match(t, /날짜별 좌석·환승·운임·짐 보관·결제는 확인하지 않았습니다/);
});
test('Kodai road notice retains issue and effective dates, exact length condition and e-pass uncertainty', async () => {
  const p = await read(SOURCE_FOLLOWUP_ARTICLES[1].slug + '/index.html'); const t = p('.ss-post-body').text();
  for (const href of [KODAI_ROAD_NOTICE_URL, KODAI_ROAD_PDF_URL]) assert.equal(p(`.ss-post-body a[href="${href}"]`).length, 1);
  assert.match(t, /2026-11-04 공지/); assert.match(t, /2026-12-01부터 지정 진입 도로/);
  assert.match(t, /12m를 초과하는 여객·화물 차량/);
  assert.match(t, /12m 초과이지 좌석 수·무게가 아닙니다/);
  assert.match(t, /모든 차량·모든 도로의 일괄 금지로 옮기지 않습니다/);
  assert.match(t, /12m 이하라는 정보만으로 다른 도로 조건까지 충족했다고 판단하지 않습니다/);
  assert.match(t, /e-pass 포털은 이번 조회에서 본문을 확보하지 못했습니다/);
});
test('followup documents preserve publication, one TOC, static evidence and private records', async () => {
  for (const [i, a] of SOURCE_FOLLOWUP_ARTICLES.entries()) {
    const p = await read(a.slug + '/index.html');
    assert.equal(p('.ss-post-body h2').length, a.id === 'civita' ? 5 : 4); assert.equal(p('.ss-toc').length, 1); assert.equal(p('.ss-place-table').length, a.id === 'kodai' ? 4 : 3);
    assert.equal(p('.ss-source-review details[open]').length, 0); assert.equal(p('.ss-source-review a').length, a.sources.length);
    assert.equal(p('meta[property="article:modified_time"]').attr('content'), a.modified);
    for (const n of JSON.parse(p('script.rank-math-schema').text())['@graph'].filter(n => n.datePublished)) assert.equal(n.datePublished, ['2026-04-20T00:34:44+09:00', '2026-03-26T09:51:00+09:00', '2026-03-28T21:53:35+09:00', '2026-03-07T12:39:00+09:00', '2026-03-29T10:04:00+09:00', '2026-03-14T18:48:05+09:00'][i]);
    const sheet = await fs.readFile('assets/' + a.sheet, 'utf8'); assert.match(sheet, /비공개 개인용/); assert.match(sheet, /인증번호|출입 코드/);
    for (const [, href, status] of a.sources) { assert.ok(sheet.includes(href)); assert.ok(sheet.includes(status)); }
    assert.equal(p('#ss-regional-return').length, 1);
  }
});
test('Ban Pong advances once while earlier source followups retain their own dates', async () => {
  const map = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true }); const hub = await read('guides/index.html');
  assert.equal(map('url').length, 18); assert.equal(map('lastmod').toArray().filter(n => map(n).text() === SOURCE_FOLLOWUP_MODIFIED).length, 1);
  assert.equal(map('lastmod').toArray().filter(n => map(n).text() === ACCESS_FOLLOWUP_MODIFIED).length, 2);
  assert.equal(map('lastmod').toArray().filter(n => map(n).text() === CIVITA_FOLLOWUP_MODIFIED).length, 1);
  assert.equal(map('lastmod').toArray().filter(n => map(n).text() === TUYHOA_FOLLOWUP_MODIFIED).length, 1);
  assert.equal(map('lastmod').toArray().filter(n => map(n).text() === BANPONG_FOLLOWUP_MODIFIED).length, 1);
  for (const a of REGIONAL_DISCOVERY_ARTICLES) {
    const p = await read(a.slug + '/index.html'); const date = p('meta[property="article:modified_time"]').attr('content');
    assert.equal(hub('#regional-guide-' + a.id).closest('[data-guide-row]').find('time').attr('datetime'), date);
    assert.equal(date === SOURCE_FOLLOWUP_MODIFIED, a.id === 'safi');
    assert.equal(date === ACCESS_FOLLOWUP_MODIFIED, ['arta', 'kodai'].includes(a.id));
    assert.equal(date === CIVITA_FOLLOWUP_MODIFIED, a.id === 'civita');
    assert.equal(date === TUYHOA_FOLLOWUP_MODIFIED, a.id === 'tuyhoa');
    assert.equal(date === BANPONG_FOLLOWUP_MODIFIED, a.id === 'banpong');
  }
  assert.equal(sourceFollowupReviewDate('unrelated', 'unchanged'), 'unchanged');
});
test('source followup is repeatable and leaves the other two articles and privacy byte-identical', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-source-followup-'));
  const changed = SOURCE_FOLLOWUP_ARTICLES.map(a => a.slug + '/index.html');
  const prior = REGIONAL_DISCOVERY_ARTICLES.filter(a => !SOURCE_FOLLOWUP_ARTICLES.some(updated => updated.id === a.id)).map(a => a.slug + '/index.html').concat('privacy-policy/index.html');
  const files = [...changed, 'post-sitemap.xml', 'sitemap_index.xml'];
  try {
    await fs.mkdir(path.join(root, 'assets'));
    for (const f of [...files, ...prior]) { await fs.mkdir(path.dirname(path.join(root, f)), { recursive: true }); await fs.copyFile(f, path.join(root, f)); }
    const beforePrior = await Promise.all(prior.map(f => fs.readFile(f)));
    await finalizeRegionalSourceFollowup(root); const outputs = files.concat(SOURCE_FOLLOWUP_ARTICLES.map(a => 'assets/' + a.sheet));
    const before = await Promise.all(outputs.map(f => fs.readFile(path.join(root, f))));
    await finalizeRegionalSourceFollowup(root);
    for (const [i, f] of outputs.entries()) assert.deepEqual(await fs.readFile(path.join(root, f)), before[i], f);
    for (const [i, f] of prior.entries()) assert.deepEqual(await fs.readFile(path.join(root, f)), beforePrior[i], f);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
