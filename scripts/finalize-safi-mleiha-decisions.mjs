import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { SAFI_SLUG, MLEIHA_SLUG, SAFI_MLEIHA_GUIDES, UAE_CAUTION } from './safi-mleiha-content.mjs';
import { SM_DECISION_MODIFIED, SAFI_DECISION_BODY, MLEIHA_DECISION_BODY, SAFI_DECISION_SOURCES, MLEIHA_DECISION_SOURCES } from './safi-mleiha-decisions-content.mjs';
import { reviseRegionalArticles, setRegionalReviewDate } from './finalize-regional-decisions.mjs';
import { syncEditorialReferences } from './lib/editorial-references.mjs';
import { writeFileUtf8 } from './lib/static-site-utils.mjs';
export const SM_DECISIONS = [
  { id: 'safi', slug: SAFI_SLUG, body: SAFI_DECISION_BODY, sources: SAFI_DECISION_SOURCES, sheet: 'safi-visit-check.txt', label: '사피 전시·공방·수령 결정표', trust: '박물관 게시 조건과 목적별 동선을 대조했습니다. 현장 방문·공방 구매·열차 이용 후기가 아닙니다.', scope: 'FNM·관광청 원문을 읽었고 박물관 실용 정보는 직접 HTTP 200 본문으로도 대조했습니다. ONCF 원문·실제 왕복 판매는 확보하지 못했습니다.', fields: ['방문 목적: 전시 / 제작 과정 / 구매·수령', '박물관 실제 주소·입구와 방문일의 현지 요일', '특별 휴관·최종 입장·도착 예상에 대한 회신', '공방 이름·주소·작업 시각과 출입·촬영 허락', '실제 도착·귀환 역, 날짜·환승·발권 상태', '짐 보관 확인 / 짐과 함께 이동할 구간', '포장 완료·수령 지점·지연 때 처리', '포장 후 크기·무게·다음 교통편 짐 조건', '직접 휴대 / 운송사 인계·추적·파손 처리 확인', '짧은 경유 / 날짜 변경 / 1박의 남은 조건'], note: 'FNM 게시: 10:00~18:00, 화요일 휴관, 성인 20 DH. 2026-12-15는 화요일, 12-16은 수요일입니다. 날짜 예시는 일반 게시표 적용이지 특별 개관·입장 확정이 아닙니다. 모르는 이동·대기·포장 시간을 0으로 넣지 않기. 결제 영수증과 포장·발송 완료는 다릅니다. 예약코드·여권·인증번호는 적지 마세요.' },
  { id: 'mleiha', slug: MLEIHA_SLUG, body: MLEIHA_DECISION_BODY, sources: MLEIHA_DECISION_SOURCES, sheet: 'mleiha-booking-hold.txt', label: '믈레이하 계약별 보류·변경 기록표', trust: '현재 관광 권유가 아닌 기존 계약의 보류·변경 참고 자료입니다. 여행경보 원문을 재확인했으며 실제 취소·반환을 처리하지 않았습니다.', scope: '외교부·관광청·문화지도·박물관청 원문과 새 공식 사이트 홈페이지를 읽었습니다. 개별 상품 취소 규정·환불·차량 배정은 확인하지 않았습니다.', fields: ['공지 등록·발령 날짜와 내가 다시 확인한 날짜', '항공 / 숙소 / 체험 / 차량의 비공개 구분명 A·B·C', '각 계약의 판매자·운영자·원래 포함 범위', '원래 조건·변경·취소 마감·답변 창구', '요청 발송 / 접수 / 변경·취소 확정 상태와 효력 날짜', '별도 차량의 포함 여부·독립 처리 상태', '반환 대상일 때 방식: 현금 / 바우처 / 기타 제안', '반환 조건·예정일 / 실제 결과·아직 남은 답변', '경보·공관 공지·운항·상품을 각각 재검토한 시점'], note: `${UAE_CAUTION} 2026-03-08 경보 조정과 2026-12-14 재확인은 다른 날짜입니다. 체험 접수·차량 미회신·숙소 취소 확정은 전체 취소 완료가 아닙니다. 취소 확정과 환급 입금은 다르며 자동 전액 환불을 약속하지 않습니다. 개인정보가 담긴 원본 계약·회신은 별도 개인 보관하고 여권·예약코드·결제 인증번호는 이 기록에 적지 마세요.` }
];
const serialize = $ => $.html().replace(/^[\t ]+$/gm, '').trimEnd() + '\n';
export async function finalizeSafiMleihaDecisions(root = process.cwd()) {
  await syncEditorialReferences(root, [SAFI_MLEIHA_GUIDES[1]]);
  await reviseRegionalArticles(root, SM_DECISIONS, SM_DECISION_MODIFIED);
  const mleihaFile = path.join(root, MLEIHA_SLUG, 'index.html'); const mleiha = load((await fs.readFile(mleihaFile, 'utf8')).trimEnd());
  const first = mleiha('.ss-post-body').children().first();
  if (!first.is('.ss-review-notice:not(.ss-source-review)') || !first.text().includes(UAE_CAUTION)) throw new Error('Mleiha safety warning must remain first');
  const panel = mleiha('#ss-mleiha-source-review'); panel.remove(); first.after(panel); await writeFileUtf8(mleihaFile, serialize(mleiha));
  const homeFile = path.join(root, 'index.html'); const home = load((await fs.readFile(homeFile, 'utf8')).trimEnd());
  const band = home('#ss-home-regional-decisions'); if (band.length !== 1) throw new Error('Expected regional decisions home band');
  home('#ss-home-safi-decision, #ss-home-mleiha-decision').remove();
  band.children('ul').append(`<li id="ss-home-safi-decision"><a href="/${SAFI_SLUG}/#safi-museum-facts">사피 · 박물관 휴관일과 공방·수령·귀환 선택</a></li><li id="ss-home-mleiha-decision"><a href="/${MLEIHA_SLUG}/#mleiha-warning-first">믈레이하 · 여행경보 우선, 계약별 예약 보류·변경</a></li>`);
  band.children('.ss-home-note').text('2026-12-14 공개 자료 대조 · 방문 후기나 실시간 교통·예약 확인 아님. UAE는 관광 권유가 아닌 예약 보류·변경 참고입니다.');
  setRegionalReviewDate(home, SM_DECISION_MODIFIED); await writeFileUtf8(homeFile, serialize(home));
  for (const relative of ['guides/index.html', 'middle-east-travel/index.html']) {
    const file = path.join(root, relative); const page = load((await fs.readFile(file, 'utf8')).trimEnd());
    if (!page('meta[property="og:updated_time"]').length) page('head').append(`<meta property="og:updated_time" content="${SM_DECISION_MODIFIED}">`);
    if (relative === 'middle-east-travel/index.html') page('script.rank-math-schema').each((_, script) => {
      const schema = JSON.parse(page(script).text()); for (const node of schema['@graph'] || []) if (node['@type'] === 'CollectionPage') node.dateModified = SM_DECISION_MODIFIED; page(script).text(JSON.stringify(schema));
    });
    setRegionalReviewDate(page, SM_DECISION_MODIFIED); await writeFileUtf8(file, serialize(page));
  }
  for (const [name, routes] of [['post-sitemap.xml', SM_DECISIONS.map(a => '/' + a.slug + '/')], ['page-sitemap.xml', ['/', '/guides/', '/middle-east-travel/']]]) {
    const file = path.join(root, name); const map = load(await fs.readFile(file, 'utf8'), { xml: true });
    for (const route of routes) { const item = map('url').filter((_, n) => decodeURI(map(n).find('loc').text()) === 'https://shootsense.com' + route); if (item.length !== 1) throw new Error(`Expected sitemap entry: ${route}`); if (!item.find('lastmod').length) item.append('<lastmod/>'); item.find('lastmod').text(SM_DECISION_MODIFIED); }
    await writeFileUtf8(file, map.xml().trimEnd() + '\n');
  }
  const file = path.join(root, 'sitemap_index.xml'); const index = load(await fs.readFile(file, 'utf8'), { xml: true }); index('sitemap').filter((_, n) => /\/(post|page)-sitemap\.xml$/.test(index(n).find('loc').text())).find('lastmod').text(SM_DECISION_MODIFIED); await writeFileUtf8(file, index.xml().trimEnd() + '\n');
  return { rewrittenArticles: SM_DECISIONS.map(a => a.slug), standaloneToolsAdded: 0, privacyChanged: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await finalizeSafiMleihaDecisions()));
