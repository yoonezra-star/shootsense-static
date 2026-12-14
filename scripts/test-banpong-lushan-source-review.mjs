import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { BANPONG_LUSHAN_GUIDES, BANPONG_LUSHAN_MODIFIED, BANPONG_SLUG, LUSHAN_SLUG, LUSHAN_MULTIDAY_URL } from './banpong-lushan-content.mjs';
import { BAN_LU_DECISIONS } from './finalize-banpong-lushan-decisions.mjs';
import { BAN_LU_DECISION_MODIFIED } from './banpong-lushan-decisions-content.mjs';
import { TUYHOA_KODAI_GUIDES, TUYHOA_KODAI_MODIFIED } from './tuyhoa-kodai-content.mjs';
import { ASIA_DECISION_MODIFIED } from './tuyhoa-kodai-decisions-content.mjs';
import { sourceFollowupReviewDate } from './finalize-regional-source-followup.mjs';
const read = async file => load(await fs.readFile(file, 'utf8'));

test('both guides expose exact scoped references without duplicate TOC or invented verification', async () => {
  assert.equal(BAN_LU_DECISIONS.length, 2);
  for (const review of BAN_LU_DECISIONS) {
    const page = await read(`${review.slug}/index.html`);
    const panel = page(`#ss-${review.id}-source-review`);
    const sources = review.sources.map(([, href]) => href);
    assert.equal(new Set(sources).size, review.id === 'banpong' ? 9 : 4);
    assert.equal(panel.length, 1);
    assert.equal(panel.find('a').length, sources.length);
    assert.equal(panel.find('details[open]').length, 0);
    assert.deepEqual(new Set(page('.ss-post-body a[href^="https:"]').toArray().map(node => page(node).attr('href'))), new Set(sources));
    assert.equal(page('.ss-toc').length, 1);
    assert.equal(page('.ss-post-body h2').length, review.id === 'banpong' ? 4 : 5);
    assert.equal(page('meta[property="article:modified_time"]').attr('content'), sourceFollowupReviewDate(review.slug, BAN_LU_DECISION_MODIFIED));
    assert.match(panel.text(), /검색 색인/);
  }
});

test('Ban Pong separates archived event dates, reservation numbers and issued tickets', async () => {
  const body = (await read(`${BANPONG_SLUG}/index.html`))('.ss-post-body').text();
  assert.equal(2566 - 543, 2023);
  assert.equal(new Date(Date.UTC(2023, 1, 25)).getUTCDay(), 6);
  assert.match(body, /행사 날짜·문서 게시일·색인 수집일/);
  assert.match(body, /2566 − 543 = 2023/);
  assert.match(body, /현재 일요일 정기 개최나 운영 요일 변경을 입증하지는 않습니다/);
  assert.match(body, /역 결제용 예약번호와 발행된 표는 다릅니다/);
  assert.match(body, /예약번호만 받은 상태를 귀환편 발권 완료로 표시하지 않습니다/);
  assert.match(body, /방문 주 개최 미확인/);
});

test('return decision requires real inputs rather than fictional train or walking times', async () => {
  const body = (await read(`${BANPONG_SLUG}/index.html`))('.ss-post-body').text();
  assert.doesNotMatch(body, /20:10|19:30|19:15|00:25/);
  assert.match(body, /실제 귀환편 출발 − 방문지에서 역까지의 이동 − 탑승 준비/);
  assert.match(body, /이 경계가 행사 종료보다 이르면/);
  assert.match(body, /실제 열차 행을 확보하지 못했고/);
});

test('Lushan distinguishes multiday admission from transport validity and service-specific schedules', async () => {
  const page = await read(`${LUSHAN_SLUG}/index.html`);
  const body = page('.ss-post-body').text();
  assert.equal(page(`.ss-post-body a[href="${LUSHAN_MULTIDAY_URL}"]`).length, 1);
  assert.match(body, /본문 게시일이 2025-05-06이고 URL 월은 202506/);
  assert.match(body, /구매일부터 7일 안에 핵심구역과 주변 10개 관광구역/);
  assert.match(body, /현재 개인의 포함 시설·예약·개방·한국 여권 적용은 미확인/);
  assert.match(body, /주변으로 가는 차량·케이블카까지 무료라는 뜻은 아닙니다/);
  assert.match(body, /입장권과 차량권의 만료가 같다고 가정하지 않습니다/);
  assert.match(body, /07:30~18:00.*07:45~19:00/);
  assert.match(body, /19:00을 모든 하행의 막차로 고르지 않습니다/);
  assert.match(body, /한국 여권 이용자의 입력·발권·현장 확인 절차를 검증하지 못했습니다/);
});

test('worksheets, home and sitemaps match while preceding reviews retain their dates', async () => {
  for (const [file, marker] of [['banpong-event-return.txt', '역 결제용 예약번호를 발권 완료로 표시하지 않기'], ['lushan-route-tickets.txt', '입장권과 같은 7일로 추정하지 않기']]) {
    const sheet = await fs.readFile(`assets/${file}`, 'utf8');
    assert.match(sheet, /자료 검토: 2026-12-14/);
    assert.match(sheet, /비공개/);
    assert.match(sheet, /인증번호/);
    assert.ok(sheet.includes(marker));
  }
  const home = await read('index.html');
  assert.equal(home('#ss-home-source-review #ss-home-banpong-lushan-review a').length, 2);
  const homeModified = home('meta[property="og:updated_time"]').attr('content');
  assert.ok(Date.parse(homeModified) >= Date.parse(BANPONG_LUSHAN_MODIFIED));
  const graph = JSON.parse(home('script.rank-math-schema').text())['@graph'];
  assert.ok(graph.filter(node => node.dateModified).every(node => node.dateModified === homeModified));
  const posts = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(posts('url').length, 18);
  for (const guide of BANPONG_LUSHAN_GUIDES) assert.equal(posts('url').filter((_, node) => posts(node).find('loc').text() === `https://shootsense.com/${guide.slug}/`).find('lastmod').text(), sourceFollowupReviewDate(guide.slug, BAN_LU_DECISION_MODIFIED));
  const pages = load(await fs.readFile('page-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(pages('url').filter((_, node) => pages(node).find('loc').text() === 'https://shootsense.com/').find('lastmod').text(), homeModified);
  for (const guide of TUYHOA_KODAI_GUIDES) assert.equal((await read(`${guide.slug}/index.html`))('meta[property="article:modified_time"]').attr('content'), sourceFollowupReviewDate(guide.slug, ASIA_DECISION_MODIFIED));
});
