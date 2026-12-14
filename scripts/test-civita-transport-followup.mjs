import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { SOURCE_FOLLOWUP_ARTICLES } from './finalize-regional-source-followup.mjs';
import { CIVITA_FOLLOWUP_MODIFIED, CIVITA_TRANSPORT_TARIFF_URL } from './regional-source-followup.mjs';
const article = SOURCE_FOLLOWUP_ARTICLES.find(a => a.id === 'civita');
const read = async () => load(await fs.readFile(article.slug + '/index.html', 'utf8'));

test('Civita separates ordinary admission, municipal transport trips and the unverified tourist shuttle', async () => {
  const p = await read(); const body = p('.ss-post-body').text();
  assert.equal(p(`.ss-post-body a[href="${CIVITA_TRANSPORT_TARIFF_URL}"]`).length, 1);
  assert.match(body, /2025-11-11에 승인한 2026년 운송 요금/);
  const rows = p('.ss-place-table').eq(2).find('tbody tr').toArray().map(n => p(n).text());
  assert.equal(rows.length, 3);
  assert.match(rows[0], /일반권 1인 5유로/);
  assert.match(rows[1], /2026년 운행 1회 5유로/);
  assert.match(rows[2], /관광 셔틀.*현행 운임·시간표 미확보/);
  assert.match(body, /가방 1개당 5유로, 손님 1명당 5유로 또는 원하는 시각의 전용 운반/);
  assert.match(body, /2027년 적용 여부는 미확인/);
});

test('lodging comparison uses separately quoted handling costs, not a made-up return tariff', async () => {
  const body = (await read())('.ss-post-body').text();
  assert.match(body, /객실료 차이를 D, 별도로 청구받는 짐 운반 총액을 L/);
  assert.match(body, /D \+ L − 5유로/);
  assert.match(body, /별도 운반비가 없을 때만 D − 5유로/);
  assert.match(body, /두 사람 모두 일반권 1회 면제 대상인지 확인해야 10유로/);
  assert.match(body, /왕복으로 두 배 해 L=10으로 고정하지 않으며/);
  assert.match(body, /재입장·연속 숙박의 표 처리도 이 식에 포함시키지 않습니다/);
  assert.match(body, /개별 짐 운반 청구액은 확보하지 않았으므로/);
});

test('one source panel and a private worksheet expose provenance, scope and the actual next questions', async () => {
  const p = await read(); const panel = p('#ss-civita-source-review');
  assert.equal(panel.length, 1); assert.equal(panel.find('details[open]').length, 0);
  assert.equal(panel.find('a').length, 6); assert.match(panel.text(), /제118호, 의결 2025-11-11/);
  const sheet = await fs.readFile('assets/' + article.sheet, 'utf8');
  for (const marker of ['비공개 개인용', '출입 코드', '객실료에 포함이면 중복 가산하지 않기', '시 운송 신청·정산 주체', '귀환일 인계', CIVITA_TRANSPORT_TARIFF_URL]) assert.ok(sheet.includes(marker), marker);
  assert.match(sheet, /2027년 적용 요금·개별 청구·배정·실제 예약은 미확인/);
});

test('only the targeted Civita post has the newer review date, with its publication preserved', async () => {
  const p = await read(); const map = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(map('url').length, 18);
  const changed = map('url').filter((_, n) => map(n).find('lastmod').text() === CIVITA_FOLLOWUP_MODIFIED);
  assert.equal(changed.length, 1); assert.equal(decodeURI(changed.find('loc').text()), 'https://shootsense.com/' + article.slug + '/');
  assert.equal(p('meta[property="article:modified_time"]').attr('content'), CIVITA_FOLLOWUP_MODIFIED);
  for (const n of JSON.parse(p('script.rank-math-schema').text())['@graph'].filter(n => n.dateModified)) {
    assert.equal(n.dateModified, CIVITA_FOLLOWUP_MODIFIED); assert.equal(n.datePublished, '2026-03-07T12:39:00+09:00');
  }
  assert.equal(p('.ss-toc').length, 1); assert.equal(p('.ss-toc a').length, 5);
});
