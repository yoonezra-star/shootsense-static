import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { ASIA_DECISIONS } from './finalize-tuyhoa-kodai-decisions.mjs';
import { SM_DECISIONS } from './finalize-safi-mleiha-decisions.mjs';
import { BAN_LU_DECISIONS } from './finalize-banpong-lushan-decisions.mjs';
import { REGIONAL_DECISIONS, reviseRegionalArticles } from './finalize-regional-decisions.mjs';
import { SOURCE_FOLLOWUP_MODIFIED, ACCESS_FOLLOWUP_MODIFIED, CIVITA_FOLLOWUP_MODIFIED, TUYHOA_FOLLOWUP_MODIFIED, BANPONG_FOLLOWUP_MODIFIED } from './regional-source-followup.mjs';
import { writeFileUtf8 } from './lib/static-site-utils.mjs';
const safi = SM_DECISIONS.find(a => a.id === 'safi');
const kodai = ASIA_DECISIONS.find(a => a.id === 'kodai');
const arta = REGIONAL_DECISIONS.find(a => a.id === 'arta');
const civita = REGIONAL_DECISIONS.find(a => a.id === 'civita');
const tuyhoa = ASIA_DECISIONS.find(a => a.id === 'tuyhoa');
const banpong = BAN_LU_DECISIONS.find(a => a.id === 'banpong');
export const SOURCE_FOLLOWUP_ARTICLES = [
  { ...safi, modified: SOURCE_FOLLOWUP_MODIFIED, scope: 'FNM·관광청 자료와 ONCF 2026-09-14 적용 PDF를 대조했습니다. PDF의 역 열·공란과 박물관 게시 시간을 비교한 것이며 방문일 좌석·환승·발권 확인은 아닙니다.', fields: [...safi.fields, '확인한 ONCF 게시표의 적용일·방문일 추가 공지', '직통 / 구간 열차와 공란 역의 실제 연결편', '역간 시각 간격과 관람·수령·귀환의 별도 시간'], note: safi.note + ' ONCF 2026-09-14 적용 게시표: 705 Casa 17:05→Safi 21:23, 700 Safi 06:00→Casa 10:18, 701 Benguerir 12:10→Safi 14:12. 701 도착과 704 Safi 15:00 출발의 간격 48분은 관람시간이 아니며, 704의 Casa 도착은 공란입니다. 현재 연결편·판매·운행 보장은 아닙니다.' },
  { ...kodai, modified: ACCESS_FOLLOWUP_MODIFIED, scope: 'IIA·지구 정부 도로 공지와 타밀나두 관보 제862호를 대조했습니다. 차종별 통행료는 e-pass 발급비·차량 진입 허가와 다르며 지구 밖 차량의 신청 대상과 현지 등록 차량의 별도 허가를 확인했습니다. 발급비·당일 통행료 징수는 미확인입니다.', fields: [...kodai.fields, '배정 차량의 정확한 차종·길이(m)', '2026-12-01 시행 공지의 지정 도로 적용과 현재 변경', '운영자에게 받은 여행일 차량·접근로 운행 답변', '관보 차종 분류·게시 통행료와 여행일 적용 회신', '차량 견적의 통행료 포함 / 별도와 실제 영수증', 'e-pass 요건·발급비와 통행료를 구분한 확인'], note: kodai.note + ' 2026-11-04 공지: 2026-12-01부터 지정 도로에서 길이 12m 초과 여객·화물 차량 제한. 모든 차량의 일괄 금지가 아니며 12m 이하라는 사실도 다른 조건의 충족·진입 허가를 뜻하지 않습니다. 관보 제862호 게시 적용 기간 2025-12-30~2027-06-14: Tourist Car·Taxi / Car·Jeep Rs.80, Maxi Cab Rs.100, Bus Rs.200, Tourist Bus Rs.300, 이륜·삼륜 Nil. 이는 통행료이며 e-pass 발급비가 아닙니다. 면제 문구는 시 지역 주민 소유 비상업용 차량입니다. 왕복 횟수·당일 징수·최종 청구액·실제 진입은 미확인입니다.' },
  { ...arta, body: "<p><strong>아르타 연휴 버스 · 2026년 12월 31일 확인</strong> · <a href=\"https://www.ktelartas.gr/%CE%B4%CF%81%CE%BF%CE%BC%CE%BF%CE%BB%CF%8C%CE%B3%CE%B9%CE%B1/\">KTEL 아르타 연휴 시간표</a>는 이오아니나 노선에 12월 26일과 새해 1월의 별도 일요일표 적용일을 표시합니다. 일요일표에서 이오아니나→아르타는 14:00·18:45, 아르타→이오아니나는 14:00·18:30입니다. 1월 2일 방문이라면 평소 토요일 양방향 09:00 출발을 전제로 오전 박물관 관람을 잡지 마세요. 아르타→아테네는 1월 1일 15:00 출발을 별도로 공지했습니다. 모두 현지 출발 시각이며 실제 도착·잔여 좌석·입장은 미확인입니다.</p>" + arta.body, modified: '2027-01-02T22:48:00+09:00', scope: '이오아니나 운영사의 동적 양방향 표와 요일 표시를 브라우저에서 대조했습니다. 75분을 적용한 도착 계산은 실제 도착·좌석·공휴일 운행·개별 입장 확정이 아닙니다. 1월 2일 아르타 운영사의 연휴 공지와 양방향 일요일 출발표를 재확인했습니다.', fields: [...arta.fields, '게시표와 확정표 구분: 운영사·양방향·요일·추가 공지', '게시 75분 도착 계산과 현지 예상 도착의 차이', '정류장→박물관 입구 / 박물관→귀환 정류장 여유', '일요일 방문 시 전날 도착 또는 다른 개관일 대안'], note: arta.note.replace('현행 왕복 버스표는 이 기록에 제공하지 않습니다.', '이오아니나 운영사 게시표 발췌: 월~금 08:15 출발→09:30 도착 계산 / 귀환 예시15:15, 토09:00→10:15 / 귀환14:00, 일 첫14:00→15:15 / 귀환18:30. 도착은 게시75분을 더한 계산이며 예약 확정이 아닙니다. 일요일 도착 계산에서 폐관15:30까지 정류장 기준15분뿐이고 박물관 접근은 별도입니다. 연휴에는 아래 KTEL 아르타 시간표의 적용일과 출발 시각을 확인하세요. 실제 운행·좌석·도착은 미확인입니다.') },
  { ...civita, modified: CIVITA_FOLLOWUP_MODIFIED, scope: 'Casa Civita의 입장권·면제 안내와 시 제118호 2026 운송 요금 의결을 대조했습니다. 운행당 요금과 개인에게 청구되는 짐 운반비는 다르며 실제 숙소 견적·운반 배정·여행일 교통편은 미확인입니다.', fields: [...civita.fields, '같은 기간·인원의 객실료 차이 D와 각 견적의 포함 항목', '별도 짐 운반 총액 L / 객실료에 포함이면 중복 가산하지 않기', '시 운송 신청·정산 주체와 숙소의 실제 청구 금액', '짐 개수·수령 장소·예상 도착·귀환일 인계·실제 배정 답변', '일반권 1회 면제 대상 인원과 증빙 / 재입장은 별도 확인', '일반 관광 셔틀의 여행일 운임·시간표와 정류장'], note: civita.note + ' 시 제118호(2025-11-11)의 2026 운송 서비스 요금은 운행 1회당 5유로이며 가방당·승객당·일반 관광 셔틀 요금이 아닙니다. 여러 요청을 한 운행에 묶는 방침이 있어 전용 배정·문 앞 배송을 보장하지 않습니다. 1인의 일반권 1회 면제가 적용될 때 객실료 차이 D + 별도 짐 운반 총액 L − 5유로로 비교합니다. 왕복 두 배로 L=10을 고정하거나 이미 객실료에 포함된 운반비를 중복 가산하지 않습니다. 2027년 적용 요금·개별 청구·배정·실제 예약은 미확인입니다.' },
  { ...tuyhoa, body: "<p><strong>투이호아 설 연휴 항공권 · 2026년 12월 31일 확인</strong> · <a href=\"https://www.vietnamairlines.com/vi-vn/uu-dai-dong-gia-tet-vietnam-airlines\">베트남항공의 2027년 설 운임 공지</a>는 구매 기한을 1월 24일로 안내합니다. 투이호아→호찌민은 1월 29일~2월 6일, 호찌민→투이호아는 2월 12~21일 출발편이 대상입니다. 2월 1일 호찌민에서 투이호아로 들어가는 일정에는 반대 방향의 할인가를 예산에 넣지 마세요. 2027년 1월 2일 원문 재확인 및 정정: 대상 노선의 구간당 시작가는 일반석 666,000동, 비즈니스석 1,868,000동입니다. 이전에 1,868,000동의 좌석 등급을 빠뜨렸습니다. 선택한 편의 잔여 좌석·최종 결제액·공항 픽업은 미확인입니다.</p>" + tuyhoa.body, modified: TUYHOA_FOLLOWUP_MODIFIED, scope: '철도 게시표의 각 역 출발·다음 날·미정차 범례와 항공사의 목적 공항 TBB를 대조했습니다. 날짜별 좌석·발권·실제 도착·픽업·객실 입실·현재 해안 기상 확인은 아닙니다.', fields: [...tuyhoa.fields, '공항이면 TBB / 철도면 실제 하차역·열차·방향', '게시 역 출발과 승차권 도착을 구분한 현지 날짜·시각', '+1의 시작역 기준과 중간역 승차 시 실제 하차 날짜', '새벽 객실 사용이 보장된 예약 시작일 / 짐 보관만 가능 여부', '짐 보관 뒤 입실까지 대기할 장소와 숙소 회신', '출발일 해안 방문을 남길 때 확보한 귀환·수하물·다음 교통편 조건'], note: tuyhoa.note.replace('공식 주소 변환·항공편·열차·차량 견적을 제공하지 않습니다.', '공식 주소 변환·예약 확정 항공편·열차표·차량 견적을 제공하지 않습니다.') + ' 목적 공항은 Tuy Hoa(TBB)입니다. Sài Gòn→Hà Nội 방향 철도 게시표: SE8 Sài Gòn06:00 / Tuy Hoà16:10, SE4 Sài Gòn19:20 / Tuy Hoà04:55+1, SE10의 Tuy Hoà는 미정차입니다. 표는 각 역 출발시각이며 도착·픽업 시각 확정이 아닙니다. +1은 시작역 기준 다음 날입니다. 12월20일 출발 +1은 12월21일이라는 날짜 해석 예시일 뿐 해당 날짜 운행 조회가 아닙니다. 짐 보관 가능과 객실 조기 입실 보장을 구분하세요. 적용 시작일·여행일 운행·좌석·실제 도착은 미확인입니다.' },
  { ...banpong, modified: BANPONG_FOLLOWUP_MODIFIED, scope: '시청 과거 기록·현재 개최는 여전히 미확인입니다. 국철·관광청의 공식 웹 조회로 역명과 시장 위치를 대조했으나 일반 브라우저의 데이터 로딩·보안 확인은 완료되지 않았습니다. 귀환 게시표에서 40호와 262호를 확인했습니다. 행사장 출발 계산은 가정이며 방문일 운행과 행사 개최는 미확인입니다.', fields: [...banpong.fields, '확인한 시장: 랏차부리 반퐁 / 다른 지역의 매끌롱과 구분', '방문 연도: 서력 / 불기와 해당 날짜 개최 답변', '가는 편의 실제 방콕 출발역 / 오는 편의 도착역', '확인받은 귀환편 출발·역 이동·본인이 잡은 탑승 준비 여유', '계산한 행사장 출발 시각과 행사 종료의 차이', '귀환 도착역에서 숙소까지 마지막 이동과 늦은 입실 답변'], note: banpong.note + ' 2026년은 불기2569입니다. บ้านโป่ง(Ban Pong)은 이 글의 목적역이며 ธนบุรี(Thon Buri), กรุงเทพอภิวัฒน์(Krung Thep Aphiwat), กรุงเทพ (หัวลำโพง)(Hua Lamphong)을 같은 방콕 역의 다른 이름으로 보지 않습니다. 관광청의 매끌롱 기찻길시장은 Samut Songkhram의 다른 장소입니다. 계산만의 편집 가정: 18:10 − 25분 − 20분 = 17:25. 행사 종료도18:00이라고 가정하면35분 먼저 나와야 합니다. 실제 열차·행사·보행·의무 탑승 마감이 아닙니다. 2027년(불기 2570) 행사일과 방문일 열차 판매는 미확인입니다. 아래 국철 귀환 시간표에서 열차별 도착역을 확인하세요.' }
];
export const sourceFollowupReviewDate = (slug, previous) => SOURCE_FOLLOWUP_ARTICLES.find(a => a.slug === slug)?.modified || previous;
export async function finalizeRegionalSourceFollowup(root = process.cwd()) {
  for (const article of SOURCE_FOLLOWUP_ARTICLES) await reviseRegionalArticles(root, [article], article.modified);
  const mapFile = path.join(root, 'post-sitemap.xml'); const map = load(await fs.readFile(mapFile, 'utf8'), { xml: true });
  for (const a of SOURCE_FOLLOWUP_ARTICLES) {
    const entry = map('url').filter((_, n) => decodeURI(map(n).find('loc').text()) === `https://shootsense.com/${a.slug}/`);
    if (entry.length !== 1) throw new Error(`Expected source followup entry: ${a.id}`); entry.find('lastmod').text(a.modified);
  }
  await writeFileUtf8(mapFile, map.xml().trimEnd() + '\n');
  const indexFile = path.join(root, 'sitemap_index.xml'); const index = load(await fs.readFile(indexFile, 'utf8'), { xml: true });
  const latest = SOURCE_FOLLOWUP_ARTICLES.reduce((date, a) => Date.parse(a.modified) > Date.parse(date) ? a.modified : date, SOURCE_FOLLOWUP_MODIFIED);
  index('sitemap').filter((_, n) => index(n).find('loc').text() === 'https://shootsense.com/post-sitemap.xml').find('lastmod').text(latest);
  await writeFileUtf8(indexFile, index.xml().trimEnd() + '\n');
  return { updatedArticles: SOURCE_FOLLOWUP_ARTICLES.map(a => a.id), bookingOrPermitTested: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await finalizeRegionalSourceFollowup()));
