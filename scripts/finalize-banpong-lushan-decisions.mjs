import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { BANPONG_SLUG, LUSHAN_SLUG } from './banpong-lushan-content.mjs';
import { BAN_LU_DECISION_MODIFIED, BANPONG_DECISION_BODY, LUSHAN_DECISION_BODY, BANPONG_DECISION_SOURCES, LUSHAN_DECISION_SOURCES } from './banpong-lushan-decisions-content.mjs';
import { reviseRegionalArticles, setRegionalReviewDate } from './finalize-regional-decisions.mjs';
import { writeFileUtf8 } from './lib/static-site-utils.mjs';
export const BAN_LU_DECISIONS = [
  { id: 'banpong', slug: BANPONG_SLUG, body: BANPONG_DECISION_BODY, sources: BANPONG_DECISION_SOURCES, sheet: 'banpong-event-return.txt', label: '반퐁 행사·귀환 결정표', trust: '과거 행사 날짜·낮 방문·귀환 연결을 대조했습니다. 현장 방문·현재 개최·열차 발권·문의 회신 후기가 아닙니다.', scope: '관광청 동선·국철 도움말은 원문 열람, 시청 과거 기록·대표 창구는 공식 검색 색인 대조입니다. 실제 개최·열차 행·판매는 미확인입니다.', fields: ['방문 날짜와 목적: 낮 거리 / 저녁 행사', '참고한 과거 기록의 날짜·문서 게시일·색인 수집일', '해당 날짜 개최 공지·담당 부서·행사장 입구', '문의 발송 / 회신 수신, 답변 적용 날짜', '출발역·반퐁역·귀환 도착역과 현지 날짜', '예약번호 수신 / 결제 / 발행된 표 확인 상태', '방문지→역 이동·탑승 준비·방문지 출발 경계', '행사 종료와 귀환이 안 맞을 때: 조기 귀환 / 날짜 변경 / 1박', '숙박 시 늦은 입실·다음 날 역 이동과 실제 귀환편'], note: '불기 2566 − 543 = 2023. 2023-02-25는 토요일, 2023-03-05는 일요일입니다. 일요일 행사 기록에도 토요일 문구가 함께 있어 과거 정기 문구만으로 현재 요일을 확정하지 않습니다. 역 결제용 예약번호를 발권 완료로 표시하지 않기. 여권·예약코드·인증번호는 적지 마세요.' },
  { id: 'lushan', slug: LUSHAN_SLUG, body: LUSHAN_DECISION_BODY, sources: LUSHAN_DECISION_SOURCES, sheet: 'lushan-route-tickets.txt', label: '루산 역·경로·교통권 결정표', trust: '역·교통권·숙소·귀환의 선택 기준을 재편했습니다. 정부·UNESCO 자료는 공식 검색 색인 대조이며 직접 원문·한국 여권 발권·현재 운행은 미확인입니다.', scope: '아래 게시 요금과 운영표는 과거 자료 기록입니다. 이번 원문 요청 실패와 검색 색인 대조를 구분하며 실시간 판매·하산 가능성을 보장하지 않습니다.', fields: ['철도 도착역: 庐山站 / 九江站, 현지 날짜', '선택한 상행 입구·산 위 하차·숙소 실제 입구', '하행 경로·산 아래 도착·역 연결과 다음 열차', '도로 경로의 역↔환승센터 개인 부담 왕복 연결비 R(CNY)', '케이블카 경로의 역↔하부역 개인 부담 왕복 연결비 S(CNY)', '현재 입장·차량·케이블카 판매가·적용 범위·추가 비용', '입장권 구입일·첫 사용·만료·재입장과 포함 시설', '차량권 구입일·첫 사용·만료·횟수: 입장권과 같은 7일로 추정하지 않기', '동선 / 서선 정류장, 귀환 하차와 짐 이동', '한국 여권 예약·교환·입장 가능 경로에 대한 운영자 답변', '기상·구간별 매표·대기·탑승 종료와 미운행 시 변경'], note: '2025-12-31 게시 기록의 단순 조합: 도로 160+90=250위안, 케이블카·내부차량 160+70+120=350위안. 같은 적용 범위에서 역 연결비를 더한 차이는 100+S−R입니다. 현재 견적이 아니며 모르는 연결비는 0으로 넣지 않습니다. 여권·예약코드·인증번호는 적지 마세요.' }
];
const serialize = $ => $.html().replace(/^[\t ]+$/gm, '').trimEnd() + '\n';
export async function finalizeBanpongLushanDecisions(root = process.cwd()) {
  await reviseRegionalArticles(root, BAN_LU_DECISIONS, BAN_LU_DECISION_MODIFIED);
  const homeFile = path.join(root, 'index.html'); const home = load((await fs.readFile(homeFile, 'utf8')).trimEnd());
  const band = home('#ss-home-regional-decisions'); if (band.length !== 1) throw new Error('Expected regional decisions home band');
  home('#ss-home-banpong-decision, #ss-home-lushan-decision').remove();
  band.children('ul').append(`<li id="ss-home-banpong-decision"><a href="/${BANPONG_SLUG}/#banpong-event-date">반퐁 · 과거 행사 날짜와 낮·저녁 방문의 차이</a></li><li id="ss-home-lushan-decision"><a href="/${LUSHAN_SLUG}/#lushan-ticket-components">루산 · 역 연결비까지 더한 도로·케이블카 비교</a></li>`);
  setRegionalReviewDate(home, BAN_LU_DECISION_MODIFIED); await writeFileUtf8(homeFile, serialize(home));
  const hubFile = path.join(root, 'guides/index.html'); const hub = load((await fs.readFile(hubFile, 'utf8')).trimEnd()); setRegionalReviewDate(hub, BAN_LU_DECISION_MODIFIED); await writeFileUtf8(hubFile, serialize(hub));
  for (const [name, routes] of [['post-sitemap.xml', BAN_LU_DECISIONS.map(a => '/' + a.slug + '/')], ['page-sitemap.xml', ['/', '/guides/']]]) {
    const file = path.join(root, name); const map = load(await fs.readFile(file, 'utf8'), { xml: true });
    for (const route of routes) { const item = map('url').filter((_, n) => decodeURI(map(n).find('loc').text()) === 'https://shootsense.com' + route); if (item.length !== 1) throw new Error(`Expected sitemap entry: ${route}`); item.find('lastmod').text(BAN_LU_DECISION_MODIFIED); }
    await writeFileUtf8(file, map.xml().trimEnd() + '\n');
  }
  const file = path.join(root, 'sitemap_index.xml'); const index = load(await fs.readFile(file, 'utf8'), { xml: true }); index('sitemap').filter((_, n) => /\/(post|page)-sitemap\.xml$/.test(index(n).find('loc').text())).find('lastmod').text(BAN_LU_DECISION_MODIFIED); await writeFileUtf8(file, index.xml().trimEnd() + '\n');
  return { rewrittenArticles: BAN_LU_DECISIONS.map(a => a.slug), standaloneToolsAdded: 0, privacyChanged: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await finalizeBanpongLushanDecisions()));
