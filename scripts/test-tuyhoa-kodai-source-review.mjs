import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { TUYHOA_KODAI_GUIDES, TUYHOA_KODAI_MODIFIED, TUYHOA_SLUG, KODAI_SLUG } from './tuyhoa-kodai-content.mjs';
import { ASIA_DECISIONS } from './finalize-tuyhoa-kodai-decisions.mjs';
import { ASIA_DECISION_MODIFIED } from './tuyhoa-kodai-decisions-content.mjs';
import { sourceFollowupReviewDate } from './finalize-regional-source-followup.mjs';
import { REGIONAL_GUIDES, REGIONAL_MODIFIED } from './regional-access-content.mjs';
const read = async file => load(await fs.readFile(file, 'utf8'));

test('both guides expose current scoped references with one TOC and no superseded partial notice', async () => {
  assert.equal(ASIA_DECISIONS.length, 2);
  for (const review of ASIA_DECISIONS) {
    const page = await read(`${review.slug}/index.html`);
    const panel = page(`#ss-${review.id}-source-review`);
    const sources = review.sources.map(([, href]) => href);
    assert.equal(new Set(sources).size, review.id === 'tuyhoa' ? 5 : 6);
    assert.equal(panel.length, 1);
    assert.equal(panel.find('a').length, sources.length);
    assert.equal(panel.find('details[open]').length, 0);
    assert.deepEqual(new Set(page('.ss-post-body a[href^="https:"]').toArray().map(node => page(node).attr('href'))), new Set(sources));
    assert.equal(page('#ss-november-recheck').length, 0);
    assert.equal(page('.ss-toc').length, 1);
    assert.equal(page('.ss-post-body h2').length, 4);
    assert.equal(page('meta[property="article:modified_time"]').attr('content'), sourceFollowupReviewDate(review.slug, ASIA_DECISION_MODIFIED));
  }
});

test('Tuy Hoa separates arrival facilities and coast contracts without inventing transfer times', async () => {
  const page = await read(`${TUYHOA_SLUG}/index.html`);
  const body = page('.ss-post-body').text();
  assert.equal(page('.ss-place-route>li').length, 4);
  assert.match(body, /공항의 만남 출구/);
  assert.match(body, /표에 적힌 하차 날짜·역의 만남 지점/);
  assert.match(body, /편도 하차를 왕복 차량 확보로 표시/);
  assert.doesNotMatch(body, /22:50|00:35|00:45|00:10/);
});

test('rail payment and old policy periods do not masquerade as issued tickets or applicable current refunds', async () => {
  const body = (await read(`${TUYHOA_SLUG}/index.html`))('.ss-post-body').text();
  assert.match(body, /카드 결제 알림만을 탑승표로 취급하지 않습니다/);
  assert.doesNotMatch(body, /2025년 설|2023년 적용|환불률/);
  assert.match(body, /여권번호·예약코드·결제 인증번호는 이 사이트나 공개 결정표에 보내지 않습니다/);
});

test('IIA primary text, failed form and e-pass access, lead time and Sunday window stay distinct', async () => {
  const page = await read(`${KODAI_SLUG}/index.html`);
  const body = page('.ss-post-body').text();
  assert.match(body, /안내 원문과 신청 링크를 읽었지만/);
  assert.match(body, /연결 Google 양식의 본문을 열지 못했습니다/);
  assert.match(body, /현재 쿼터·면제·요금·발급을 제시하지 않으며/);
  assert.equal((Date.UTC(2027, 0, 10) - Date.UTC(2026, 11, 26)) / 86400000, 15);
  assert.equal(new Date('2027-01-10T12:00:00Z').getUTCDay(), 0);
  assert.match(body, /2027년 1월 10일 일요일.*2026년 12월 26일/);
  assert.equal(13 * 60 - (12 * 60 + 20), 40);
  assert.match(body, /13:00까지는 40분/);
  assert.match(body, /13:50까지 머문다고 해석할 수 없습니다/);
  assert.match(body, /신청 준비의 참고 계산/);
  assert.match(body, /조회 실패가 의무 폐지나 진입 허가를 뜻하지도 않습니다/);
});

test('updated worksheets and sitemaps agree while earlier regional revisions remain independent', async () => {
  for (const [file, marker] of [['tuyhoa-arrival-coast.txt', '카드 결제 알림과 발권 상태는 다릅니다'], ['kodai-transfer-visit.txt', '신청자: 개인 / 단체']]) {
    const sheet = await fs.readFile(`assets/${file}`, 'utf8');
    assert.match(sheet, /자료 검토: 2026-12-14/);
    assert.ok(sheet.includes(marker));
    assert.match(sheet, /비공개/);
    assert.match(sheet, /인증번호|결제 비밀번호/);
  }
  const home = await read('index.html');
  assert.equal(home('#ss-home-source-review #ss-home-tuyhoa-kodai-review a').length, 2);
  const homeModified = home('meta[property="og:updated_time"]').attr('content');
  assert.ok(Date.parse(homeModified) >= Date.parse(TUYHOA_KODAI_MODIFIED));
  const graph = JSON.parse(home('script.rank-math-schema').text())['@graph'];
  assert.ok(graph.filter(node => node.dateModified).every(node => node.dateModified === homeModified));
  const posts = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(posts('url').length, 18);
  for (const guide of TUYHOA_KODAI_GUIDES) assert.equal(posts('url').filter((_, node) => posts(node).find('loc').text() === `https://shootsense.com/${guide.slug}/`).find('lastmod').text(), sourceFollowupReviewDate(guide.slug, ASIA_DECISION_MODIFIED));
  const pages = load(await fs.readFile('page-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(pages('url').filter((_, node) => pages(node).find('loc').text() === 'https://shootsense.com/').find('lastmod').text(), homeModified);
  for (const guide of REGIONAL_GUIDES) assert.ok(Date.parse((await read(`${guide.slug}/index.html`))('meta[property="article:modified_time"]').attr('content')) >= Date.parse(REGIONAL_MODIFIED));
});
