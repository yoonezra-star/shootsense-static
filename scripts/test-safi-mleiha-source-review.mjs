import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { load } from 'cheerio';
import { SAFI_SLUG, MLEIHA_SLUG, SAFI_MLEIHA_GUIDES, SAFI_MLEIHA_MODIFIED, UAE_CAUTION, UAE_SAFETY_URL, UAE_ALERT_URL } from './safi-mleiha-content.mjs';
import { SM_DECISIONS } from './finalize-safi-mleiha-decisions.mjs';
import { SM_DECISION_MODIFIED } from './safi-mleiha-decisions-content.mjs';
import { sourceFollowupReviewDate } from './finalize-regional-source-followup.mjs';
import { BANPONG_LUSHAN_GUIDES, BANPONG_LUSHAN_MODIFIED } from './banpong-lushan-content.mjs';
import { BAN_LU_DECISION_MODIFIED } from './banpong-lushan-decisions-content.mjs';
import { syncEditorialReferences } from './lib/editorial-references.mjs';
const read = async file => load(await fs.readFile(file, 'utf8'));

test('category warning refresh replaces stale text, URL, position or duplicates and is then idempotent', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-warning-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const guide = SAFI_MLEIHA_GUIDES[1];
  const warning = guide.categoryWarning;
  const file = path.join(root, warning.path);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const note = (text, url) => `<p id="${warning.id}" class="ss-category-safety-note"><strong>${text}</strong> <a href="${url}">외교부 최신 안내</a></p>`;
  const hero = '<header class="ss-archive-hero">지역 목록</header>';
  const stale = note('2026-10-15 이전 확인', UAE_SAFETY_URL);
  const fresh = note(UAE_CAUTION, UAE_SAFETY_URL);
  for (const markup of [hero, hero + stale, hero + note(UAE_CAUTION, 'https://example.com/old'), fresh + hero, hero + fresh + fresh]) {
    await fs.writeFile(file, `<html><head><meta property="og:updated_time" content="2026-01-01"><link id="ss-regional-style" rel="stylesheet" href="/assets/regional-guides.css"></head><body>${markup}<p id="unrelated">보존</p></body></html>`);
    assert.equal(await syncEditorialReferences(root, [guide]), 1);
    const page = await read(file);
    assert.equal(page(`#${warning.id}`).length, 1);
    assert.equal(page('.ss-archive-hero').next().attr('id'), warning.id);
    assert.equal(page(`#${warning.id} strong`).text(), UAE_CAUTION);
    assert.equal(page(`#${warning.id} a`).attr('href'), UAE_SAFETY_URL);
    assert.equal(page('#unrelated').text(), '보존');
    assert.equal(page('meta[property="og:updated_time"]').attr('content'), '2026-01-01');
    const before = await fs.readFile(file, 'utf8');
    assert.equal(await syncEditorialReferences(root, [guide]), 0);
    assert.equal(await fs.readFile(file, 'utf8'), before);
  }
});

test('current references distinguish direct reads, inaccessible rail and untested transactions', async () => {
  const all = SM_DECISIONS.flatMap(review => review.sources.map(([, href]) => href));
  assert.equal(all.length, 13); assert.equal(new Set(all).size, 12);
  for (const review of SM_DECISIONS) {
    const page = await read(`${review.slug}/index.html`);
    const panel = page(`#ss-${review.id}-source-review`);
    const sources = review.sources.map(([, href]) => href);
    assert.equal(panel.length, 1);
    assert.equal(panel.find('a').length, review.id === 'safi' ? 6 : 7);
    assert.equal(panel.find('details[open]').length, 0);
    assert.deepEqual(new Set(page('.ss-post-body a[href^="https:"]').toArray().map(node => page(node).attr('href'))), new Set(sources));
    assert.equal(page('#ss-november-recheck').length, 0);
    assert.equal(page('.ss-toc').length, 1);
    assert.equal(page('.ss-post-body h2').length, 4);
  }
  assert.match((await read(`${SAFI_SLUG}/index.html`))('#ss-safi-source-review').text(), /이 안내 원문은 여전히 조회 실패/);
  assert.match((await read(`${MLEIHA_SLUG}/index.html`))('#ss-mleiha-source-review').text(), /시간·요금을 포함한 원문 열람/);
});

test('Safi collection consumes the real-input visit window without manufacturing transfer times', async () => {
  const body = (await read(`${SAFI_SLUG}/index.html`))('.ss-post-body').text();
  assert.match(body, /귀환 출발 − 사피 도착 − 왕복 이동 − 대기 − 탑승 준비 − 추가 수령/);
  assert.match(body, /결과가 음수면 관광 시간이 아니라 연결 조건이 맞지 않는 상태/);
  assert.match(body, /임의 열차 시각이나 택시 소요를 실제 일정처럼 제시하지 않았습니다/);
  assert.match(body, /특별 휴관·최종 입장 시각은 별도로 확인하지 못했습니다/);
  assert.match(body, /날짜별 좌석·환승·운임·짐 보관·결제는 확인하지 않았습니다/);
});

test('Mleiha keeps the warning ahead of source details and distinguishes verification from issuance dates', async () => {
  const page = await read(`${MLEIHA_SLUG}/index.html`);
  const first = page('.ss-post-body').children().first();
  assert.ok(first.is('.ss-review-notice:not(.ss-source-review)'));
  assert.ok(first.text().includes(UAE_CAUTION));
  assert.equal(first.find('a').first().attr('href'), UAE_SAFETY_URL);
  assert.equal(first.next().attr('id'), 'ss-mleiha-source-review');
  const body = page('.ss-post-body').text();
  assert.match(body, /2026-12-14는 재확인일이지 새 경보 발령일이 아닙니다/);
  assert.match(body, /3단계\(철수권고\)/);
  assert.ok(page('.ss-post-body a').toArray().some(node => page(node).attr('href') === UAE_ALERT_URL));
  assert.match(body, /도심 박물관으로 바꾸는 것도 현재 관광을 권하는 대안이 아닙니다/);
  assert.match(body, /새 사이트 홈페이지를 읽었지만 개별 예약·취소 규정·픽업 배정을 확인하지 않았습니다/);
  assert.match(body, /기존 discovermleiha.ae 연결은 여전히 열지 못했습니다/);
});

test('alternative museum tickets and separate cancellation states are never mandatory sums or automatic refunds', async () => {
  const body = (await read(`${MLEIHA_SLUG}/index.html`))('.ss-post-body').text();
  assert.equal(25 + 10, 35);
  assert.match(body, /기본권 10 AED를 다시 더한 필수 총액 35 AED/);
  assert.match(body, /믈레이하 센터·사막 체험·차량/);
  assert.match(body, /체험은 ‘접수’, 별도 차량은 ‘미회신’/);
  assert.match(body, /세 건 전체가 취소 완료인 것은 아닙니다/);
  assert.match(body, /자동 전액 환불된다고 약속하지 않습니다/);
});

test('current warning, worksheets, metadata and sitemaps agree without redating previous batches', async () => {
  for (const [file, marker] of [['safi-visit-check.txt', '모르는 이동·대기·포장 시간을 0으로 넣지 않기'], ['mleiha-booking-hold.txt', '공지 등록·발령 날짜와 내가 다시 확인한 날짜']]) {
    const sheet = await fs.readFile(`assets/${file}`, 'utf8');
    assert.match(sheet, /자료 검토: 2026-12-14/);
    assert.match(sheet, /비공개/); assert.match(sheet, /인증번호/);
    assert.ok(sheet.includes(marker));
  }
  const home = await read('index.html');
  assert.equal(home('#ss-home-source-review #ss-home-safi-mleiha-review a').length, 2);
  const homeModified = home('meta[property="og:updated_time"]').attr('content');
  assert.ok(Date.parse(homeModified) >= Date.parse(SAFI_MLEIHA_MODIFIED));
  const category = await read('middle-east-travel/index.html');
  assert.ok(category('#ss-uae-review-note').text().includes(UAE_CAUTION));
  const posts = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(posts('url').length, 18);
  for (const guide of SAFI_MLEIHA_GUIDES) {
    const page = await read(`${guide.slug}/index.html`);
    assert.equal(page('meta[property="article:modified_time"]').attr('content'), sourceFollowupReviewDate(guide.slug, SM_DECISION_MODIFIED));
    assert.equal(posts('url').filter((_, node) => posts(node).find('loc').text() === `https://shootsense.com/${guide.slug}/`).find('lastmod').text(), sourceFollowupReviewDate(guide.slug, SM_DECISION_MODIFIED));
  }
  const pages = load(await fs.readFile('page-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(pages('url').filter((_, node) => pages(node).find('loc').text() === 'https://shootsense.com/').find('lastmod').text(), homeModified);
  for (const guide of BANPONG_LUSHAN_GUIDES) assert.equal((await read(`${guide.slug}/index.html`))('meta[property="article:modified_time"]').attr('content'), sourceFollowupReviewDate(guide.slug, BAN_LU_DECISION_MODIFIED));
});
