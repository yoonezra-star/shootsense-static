import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { SOURCE_FOLLOWUP_ARTICLES } from './finalize-regional-source-followup.mjs';
import { BANPONG_FOLLOWUP_MODIFIED, SRT_RETURN_STATION_NAMES_URL, MAEKLONG_TAT_URL } from './regional-source-followup.mjs';
const article = SOURCE_FOLLOWUP_ARTICLES.find(a => a.id === 'banpong');
const read = async () => load(await fs.readFile(article.slug + '/index.html', 'utf8'));

test('Ban Pong and Maeklong remain different places without invented current opening hours', async () => {
  const p = await read(); const body = p('.ss-post-body').text();
  assert.equal(2569 - 543, 2026);
  assert.match(body, /2026년 방문 공지를 찾을 때 대응하는 불기는 2569/);
  assert.equal(p(`.ss-post-body a[href="${MAEKLONG_TAT_URL}"]`).length, 1);
  assert.match(body, /Samut Songkhram의 Mae Klong역 주변/);
  assert.match(body, /현재 상태는 방문 주 개최 미확인/);
  assert.match(body, /열차 통과 시각을 반퐁 일정에 옮기지 않습니다/);
});

test('Thai station names are a matching aid, not proof of a train stopping or ending there', async () => {
  const p = await read(); const body = p('.ss-post-body').text();
  assert.equal(p(`.ss-post-body a[href="${SRT_RETURN_STATION_NAMES_URL}"]`).length, 1);
  const table = p('.ss-place-table').eq(2);
  assert.equal(table.find('tbody tr').length, 4);
  for (const name of ['บ้านโป่ง', 'ธนบุรี', 'กรุงเทพอภิวัฒน์', 'หัวลำโพง']) assert.ok(table.text().includes(name));
  assert.match(body, /보안 확인이 완료되지 않았습니다/);
  assert.match(body, /특정 열차의 정차·판매·종착역을 확정하지 않습니다/);
  assert.match(p('#ss-banpong-source-review').text(), /일반 브라우저는 403 보안 확인 화면/);
});

test('return arithmetic stays explicitly hypothetical and includes self-chosen boarding preparation', async () => {
  const body = (await read())('.ss-post-body').text();
  assert.equal(18 * 60 + 10 - 25 - 20, 17 * 60 + 25);
  assert.equal(18 * 60 - (17 * 60 + 25), 35);
  assert.match(body, /계산 방법만 보여 주는 편집 가정/);
  assert.match(body, /18:10 − 25분 − 20분 = 17:25/);
  assert.match(body, /본인이 잡은 탑승 준비 여유/);
  assert.match(body, /실제 열차·보행·행사 시간이나 국철의 의무 탑승 마감이 아닙니다/);
  assert.match(body, /실제 열차 행을 확보하지 못했고/);
});

test('worksheet and metadata preserve privacy, the original publication and other review dates', async () => {
  const p = await read(); const map = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(p('.ss-toc').length, 1); assert.equal(p('.ss-post-body h2').length, 4); assert.equal(p('.ss-place-table').length, 3);
  assert.equal(p('#ss-banpong-source-review a').length, 9);
  assert.equal(map('lastmod').toArray().filter(n => map(n).text() === BANPONG_FOLLOWUP_MODIFIED).length, 1);
  assert.equal(p('meta[property="article:modified_time"]').attr('content'), BANPONG_FOLLOWUP_MODIFIED);
  for (const n of JSON.parse(p('script.rank-math-schema').text())['@graph'].filter(n => n.dateModified)) assert.equal(n.datePublished, '2026-03-14T18:48:05+09:00');
  const sheet = await fs.readFile('assets/' + article.sheet, 'utf8');
  for (const marker of ['비공개 개인용', '인증번호', '오는 편의 도착역', '본인이 잡은 탑승 준비 여유', '실제 열차·행사·보행·의무 탑승 마감이 아닙니다', SRT_RETURN_STATION_NAMES_URL, MAEKLONG_TAT_URL]) assert.ok(sheet.includes(marker), marker);
});
