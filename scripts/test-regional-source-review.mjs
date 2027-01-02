import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { REGIONAL_GUIDES, REGIONAL_MODIFIED, ARTA_SLUG, CIVITA_SLUG } from './regional-access-content.mjs';
import { REGIONAL_SOURCE_REVIEWS } from './finalize-regional-source-review.mjs';
import { SOCIAL_ACTIVITY_MODIFIED, SOCIAL_ACTIVITY_SLUG } from './social-activity-content.mjs';
import { REGIONAL_DECISIONS } from './finalize-regional-decisions.mjs';
import { REGIONAL_DECISION_MODIFIED } from './regional-decisions-content.mjs';
import { sourceFollowupReviewDate } from './finalize-regional-source-followup.mjs';
const read = async file => load(await fs.readFile(file, 'utf8'));

test('both regional articles use focused section counts and bounded source provenance', async () => {
  assert.equal(REGIONAL_SOURCE_REVIEWS.length, 2);
  for (const review of REGIONAL_DECISIONS) {
    const page = await read(`${review.slug}/index.html`);
    const panel = page(`#ss-${review.id}-source-review`);
    const sources = review.sources.map(([, href]) => href);
    assert.equal(new Set(sources).size, review.id === 'arta' ? 8 : 6);
    assert.equal(panel.length, 1);
    assert.equal(panel.find('a').length, sources.length);
    assert.deepEqual(panel.find('a').toArray().map(node => page(node).attr('href')), sources);
    assert.deepEqual(new Set(page('.ss-post-body a[href^="https:"]').toArray().map(node => page(node).attr('href'))), new Set(sources));
    assert.equal(panel.find('details[open]').length, 0);
    assert.equal(page('#ss-november-recheck').length, 0);
    assert.equal(page('.ss-toc').length, 1);
    assert.equal(page('.ss-post-body h2').length, review.id === 'arta' ? 4 : 5);
    assert.equal(page('meta[property="article:modified_time"]').attr('content'), sourceFollowupReviewDate(review.slug, REGIONAL_DECISION_MODIFIED));
  }
  const arta = await read(`${ARTA_SLUG}/index.html`);
  assert.match(arta('#ss-arta-source-review').text(), /이오아니나→아르타 14:00·18:45, 아르타→이오아니나 14:00·18:30/);
  assert.match(arta('.ss-post-body').text(), /연휴 공지와 양방향 일요일 출발표를 확인했습니다/);
});

test('Arta uses museum-door arrival rather than fabricated bus duration', async () => {
  const body = (await read(`${ARTA_SLUG}/index.html`))('.ss-post-body').text();
  assert.equal(15 * 60 + 30 - (14 * 60 + 30), 60);
  assert.match(body, /박물관 입구에 14:30 도착한다는 가정/);
  assert.match(body, /전시를 60분 관람한다는 뜻은 아닙니다/);
  assert.match(body, /도착은 게시 소요시간 75분을 더한 계산이며 실제 도착 확정 아님/);
});

test('Arta posted fees and general admission guidance cannot override closure or site-specific confirmation', async () => {
  const body = (await read(`${ARTA_SLUG}/index.html`))('.ss-post-body').text();
  assert.match(body, /일반권 10유로/);
  assert.match(body, /겨울 요청 방문과 5유로 표가 남아 있습니다/);
  assert.match(body, /계절별 시간·가격의 존재만으로 공사 종료나 요청 승인이 확인되지는 않습니다/);
  assert.equal(15 * 60 + 30 - 20, 15 * 60 + 10);
  assert.match(body, /공통 최종 입장 안내인 폐관 20분 전/);
  assert.match(body, /15:10은 참고 경계이지 아르타 당일 확정 마감이 아닙니다/);
  assert.match(body, /내부 관람을 확정 코스에서 제외/);
});

test('Civita keeps three ticket offices, distinct walking segments and dated support conditions separate', async () => {
  const page = await read(`${CIVITA_SLUG}/index.html`);
  const body = page('.ss-post-body').text();
  const offices = page('#civita-ticket-offices').nextAll('figure').first().find('tbody tr');
  assert.equal(offices.length, 3);
  assert.match(offices.last().text(), /Palazzo Alemanni.*겨울 09:00~17:00 \/ 여름 09:00~18:00/);
  assert.match(body, /도보 약 15분은 Battaglini에서 다리 입구까지입니다/);
  assert.match(body, /서로 다른 구간이라.*15분이면 숙소 도착.*합칠 수 없습니다/);
  assert.match(body, /5유로 기본권과 박물관·전시·오디오 가이드의 포함 범위도 구분/);
  assert.match(body, /2020-06-10 이동 지원 안내/);
  assert.match(body, /원문에 없는 ‘24시간 전’ 같은 예약 기한은 붙이지 않았습니다/);
  assert.match(body, /버스·지원 차량 예약은 실행하지 않았습니다/);
});

test('worksheets, homepage and sitemap match the batch while earlier article timestamps survive', async () => {
  for (const [file, marker] of [['arta-visit-check.txt', '15:10은 참고 경계'], ['civita-access-check.txt', '이동 지원 안내 게시일 2020-06-10']]) {
    const sheet = await fs.readFile(`assets/${file}`, 'utf8');
    const slug = file.startsWith('arta-') ? ARTA_SLUG : CIVITA_SLUG;
    assert.ok(sheet.includes('자료 검토: ' + sourceFollowupReviewDate(slug, REGIONAL_DECISION_MODIFIED).slice(0, 10)));
    if (slug === ARTA_SLUG) assert.match(sheet, /2-6\/1\/2027[\s\S]*아르타→이오아니나 14:00·18:30/);
    assert.ok(sheet.includes(marker));
    assert.match(sheet, /비공개/);
  }
  const home = await read('index.html');
  assert.equal(home('#ss-home-source-review #ss-home-regional-review').length, 1);
  assert.equal(home('#ss-home-regional-review a').length, 2);
  const homeModified = home('meta[property="og:updated_time"]').attr('content');
  assert.ok(Date.parse(homeModified) >= Date.parse(REGIONAL_MODIFIED));
  const graph = JSON.parse(home('script.rank-math-schema').text())['@graph'];
  assert.ok(graph.filter(node => node.dateModified).every(node => node.dateModified === homeModified));
  const map = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(new Set(map('loc').toArray().map(n => map(n).text())).size, map('url').length);
  for (const guide of REGIONAL_GUIDES) assert.equal(map('url').filter((_, node) => decodeURI(map(node).find('loc').text()) === `https://shootsense.com/${guide.slug}/`).find('lastmod').text(), sourceFollowupReviewDate(guide.slug, REGIONAL_DECISION_MODIFIED));
  const pageMap = load(await fs.readFile('page-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(pageMap('url').filter((_, node) => pageMap(node).find('loc').text() === 'https://shootsense.com/').find('lastmod').text(), homeModified);
  assert.equal((await read(`${SOCIAL_ACTIVITY_SLUG}/index.html`))('meta[property="article:modified_time"]').attr('content'), SOCIAL_ACTIVITY_MODIFIED);
});
