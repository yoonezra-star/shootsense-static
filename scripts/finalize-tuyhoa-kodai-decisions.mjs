import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { TUYHOA_SLUG, KODAI_SLUG } from './tuyhoa-kodai-content.mjs';
import { reviseRegionalArticles, setRegionalReviewDate } from './finalize-regional-decisions.mjs';
import { ASIA_DECISION_MODIFIED, TUYHOA_DECISION_BODY, KODAI_DECISION_BODY, TUYHOA_DECISION_SOURCES, KODAI_DECISION_SOURCES } from './tuyhoa-kodai-decisions-content.mjs';
import { writeFileUtf8 } from './lib/static-site-utils.mjs';
export const ASIA_DECISIONS = [
  { id: 'tuyhoa', slug: TUYHOA_SLUG, body: TUYHOA_DECISION_BODY, sources: TUYHOA_DECISION_SOURCES, sheet: 'tuyhoa-arrival-coast.txt', label: '투이호아 도착·해안 계약 결정표', fields: ['도착 공항 / 역 / 차량 하차 시설과 현지 날짜', '예약 숙소 이름·실제 입구·현재 주소의 동일 건물 여부', '픽업의 만남 지점·지연 대기·입구 하차', '방문 목적과 해안 장소', '차량 범위: 편도 / 현장 대기 / 왕복·숙소 복귀', '왕복 견적에 포함·미포함된 입장·대기·마지막 하차', '해안 예보의 위치·발표·유효 시각과 운영자 회신', '방문 취소 때 귀환과 마지막 날 공항·역 연결'], note: '관광청 현재 제목은 Phu Yen이고 본문은 닥락성의 푸옌 해안으로 설명합니다. 공식 주소 변환·항공편·열차·차량 견적을 제공하지 않습니다. 카드 결제 알림과 발권 상태는 다릅니다. 비밀번호·결제 인증번호·여권·예약코드는 이 기록에 적지 마세요.' },
  { id: 'kodai', slug: KODAI_SLUG, body: KODAI_DECISION_BODY, sources: KODAI_DECISION_SOURCES, sheet: 'kodai-transfer-visit.txt', label: '코다이카날 환승·방문 결정표', fields: ['목적: 공개 전시 / 태양 자료 / 별도 야간 관측', '신청자: 개인 / 단체, 인원·희망 날짜', '신청 경로 확인 / 제출 / 접수 / 방문 회신 상태', '회신의 날짜·집결 위치·시간·요금·방문 범위', '산 아래 실제 도착 공항·역과 현지 날짜', '차량 만남·지연 대기·산 위 숙소 입구·늦은 입실', '관측소 집결 이동과 귀환', '차량별 도로 조건·e-pass 적용을 확인한 경로·회신', '회신이 없거나 이동이 늦어질 때 변경·보류할 예약'], note: 'IIA 게시: 적어도 15일 전 신청, Rs. 50/인, 캠퍼스 최대 90분, 일요일 09:00~13:00. 개인의 자유 입장·잔여 자리·승인 보장이 아닙니다. 2027-01-10의 달력상 15일 전은 2026-12-26입니다. 관측소 신청 양식 본문은 미확인입니다. e-pass 신청 대상과 발급비 확인 범위는 아래 주정부 출처 항목을 보세요. 비밀번호·인증번호·신분증 정보는 적지 마세요.' }
];
ASIA_DECISIONS[0].trust = '공개 자료로 지역 표기·픽업·해안 왕복 기준을 정리했습니다. 방문·예약·실시간 기상 조회 후기가 아닙니다.';
ASIA_DECISIONS[0].scope = '원문의 게시일과 이번 열람일은 다릅니다. 관광청 지역 표기와 철도 구매 안내를 읽었으며 현재 예보·실제 교통편은 확인하지 않았습니다.';
ASIA_DECISIONS[1].trust = '공개 자료로 관측소 방문과 산악 이동 순서를 정리했습니다. 신청 제출·입장 승인·현장 방문 후기가 아닙니다.';
ASIA_DECISIONS[1].scope = '원문의 게시일과 이번 열람일은 다릅니다. IIA 방문 안내는 읽었지만 연결 신청 양식·현재 e-pass 조건은 확보하지 못했습니다.';
const origin = 'https://shootsense.com';
const serialize = $ => $.html().replace(/^[\t ]+$/gm, '').trimEnd() + '\n';
export async function finalizeTuyhoaKodaiDecisions(root = process.cwd()) {
  await reviseRegionalArticles(root, ASIA_DECISIONS, ASIA_DECISION_MODIFIED);
  const homeFile = path.join(root, 'index.html'); const home = load((await fs.readFile(homeFile, 'utf8')).trimEnd());
  home('#ss-home-tuyhoa-decision, #ss-home-kodai-decision').remove();
  const band = home('#ss-home-regional-decisions'); if (band.length !== 1) throw new Error('Expected regional decisions home band');
  band.children('.ss-eyebrow').text('지역별 · 장소마다 달라지는 선택');
  band.children('h2').text('지역마다 달라지는 방문 선택');
  band.children('ul').append(`<li id="ss-home-tuyhoa-decision"><a href="/${TUYHOA_SLUG}/#tuyhoa-name-address">투이호아 · 현재 지역 표기와 공항·역·해안 왕복</a></li><li id="ss-home-kodai-decision"><a href="/${KODAI_SLUG}/#kodai-application-terms">코다이카날 · 관측소 방문 회신과 산악 이동 순서</a></li>`);
  band.children('.ss-home-note').text('2026-12-14 공개 자료 대조 · 방문 후기나 실시간 교통·예약 확인 아님');
  setRegionalReviewDate(home, ASIA_DECISION_MODIFIED); await writeFileUtf8(homeFile, serialize(home));
  const hubFile = path.join(root, 'guides/index.html'); const hub = load((await fs.readFile(hubFile, 'utf8')).trimEnd()); setRegionalReviewDate(hub, ASIA_DECISION_MODIFIED); await writeFileUtf8(hubFile, serialize(hub));
  for (const [name, routes] of [['post-sitemap.xml', ASIA_DECISIONS.map(a => '/' + a.slug + '/')], ['page-sitemap.xml', ['/', '/guides/']]]) {
    const file = path.join(root, name); const map = load(await fs.readFile(file, 'utf8'), { xml: true });
    for (const route of routes) { const item = map('url').filter((_, n) => decodeURI(map(n).find('loc').text()) === origin + route); if (item.length !== 1) throw new Error(`Expected sitemap entry: ${route}`); item.find('lastmod').text(ASIA_DECISION_MODIFIED); }
    await writeFileUtf8(file, map.xml().trimEnd() + '\n');
  }
  const file = path.join(root, 'sitemap_index.xml'); const index = load(await fs.readFile(file, 'utf8'), { xml: true }); index('sitemap').filter((_, n) => /\/(post|page)-sitemap\.xml$/.test(index(n).find('loc').text())).find('lastmod').text(ASIA_DECISION_MODIFIED); await writeFileUtf8(file, index.xml().trimEnd() + '\n');
  return { rewrittenArticles: ASIA_DECISIONS.map(a => a.slug), standaloneToolsAdded: 0, privacyChanged: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await finalizeTuyhoaKodaiDecisions()));
