import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { ASIA_DECISIONS } from './finalize-tuyhoa-kodai-decisions.mjs';
import { SM_DECISIONS } from './finalize-safi-mleiha-decisions.mjs';
import { REGIONAL_DECISIONS, reviseRegionalArticles } from './finalize-regional-decisions.mjs';
import { SOURCE_FOLLOWUP_MODIFIED, ACCESS_FOLLOWUP_MODIFIED } from './regional-source-followup.mjs';
import { writeFileUtf8 } from './lib/static-site-utils.mjs';
const safi = SM_DECISIONS.find(a => a.id === 'safi');
const kodai = ASIA_DECISIONS.find(a => a.id === 'kodai');
const arta = REGIONAL_DECISIONS.find(a => a.id === 'arta');
export const SOURCE_FOLLOWUP_ARTICLES = [
  { ...safi, modified: SOURCE_FOLLOWUP_MODIFIED, scope: 'FNM·관광청 자료와 ONCF 2026-09-14 적용 PDF를 대조했습니다. PDF의 역 열·공란과 박물관 게시 시간을 비교한 것이며 방문일 좌석·환승·발권 확인은 아닙니다.', fields: [...safi.fields, '확인한 ONCF 게시표의 적용일·방문일 추가 공지', '직통 / 구간 열차와 공란 역의 실제 연결편', '역간 시각 간격과 관람·수령·귀환의 별도 시간'], note: safi.note + ' ONCF 2026-09-14 적용 게시표: 705 Casa 17:05→Safi 21:23, 700 Safi 06:00→Casa 10:18, 701 Benguerir 12:10→Safi 14:12. 701 도착과 704 Safi 15:00 출발의 간격 48분은 관람시간이 아니며, 704의 Casa 도착은 공란입니다. 현재 연결편·판매·운행 보장은 아닙니다.' },
  { ...kodai, modified: ACCESS_FOLLOWUP_MODIFIED, scope: 'IIA·지구 정부 도로 공지와 타밀나두 관보 제862호를 대조했습니다. 차종별 통행료는 e-pass 발급비·차량 진입 허가와 다르며 현재 신청 조건·당일 징수는 미확인입니다.', fields: [...kodai.fields, '배정 차량의 정확한 차종·길이(m)', '2026-12-01 시행 공지의 지정 도로 적용과 현재 변경', '운영자에게 받은 여행일 차량·접근로 운행 답변', '관보 차종 분류·게시 통행료와 여행일 적용 회신', '차량 견적의 통행료 포함 / 별도와 실제 영수증', 'e-pass 요건·발급비와 통행료를 구분한 확인'], note: kodai.note + ' 2026-11-04 공지: 2026-12-01부터 지정 도로에서 길이 12m 초과 여객·화물 차량 제한. 모든 차량의 일괄 금지가 아니며 12m 이하라는 사실도 다른 조건의 충족·진입 허가를 뜻하지 않습니다. 관보 제862호 게시 적용 기간 2025-12-30~2027-06-14: Tourist Car·Taxi / Car·Jeep Rs.80, Maxi Cab Rs.100, Bus Rs.200, Tourist Bus Rs.300, 이륜·삼륜 Nil. 이는 통행료이며 e-pass 발급비가 아닙니다. 면제 문구는 시 지역 주민 소유 비상업용 차량입니다. 왕복 횟수·당일 징수·최종 청구액·실제 진입은 미확인입니다.' },
  { ...arta, modified: ACCESS_FOLLOWUP_MODIFIED, scope: '이오아니나 운영사의 동적 양방향 표와 요일 표시를 브라우저에서 대조했습니다. 75분을 적용한 도착 계산은 실제 도착·좌석·공휴일 운행·개별 입장 확정이 아닙니다. 아르타 운영사 본문은 여전히 미확보입니다.', fields: [...arta.fields, '게시표와 확정표 구분: 운영사·양방향·요일·추가 공지', '게시 75분 도착 계산과 현지 예상 도착의 차이', '정류장→박물관 입구 / 박물관→귀환 정류장 여유', '일요일 방문 시 전날 도착 또는 다른 개관일 대안'], note: arta.note.replace('현행 왕복 버스표는 이 기록에 제공하지 않습니다.', '이오아니나 운영사 게시표 발췌: 월~금 08:15 출발→09:30 도착 계산 / 귀환 예시15:15, 토09:00→10:15 / 귀환14:00, 일 첫14:00→15:15 / 귀환18:30. 도착은 게시75분을 더한 계산이며 예약 확정이 아닙니다. 일요일 도착 계산에서 폐관15:30까지 정류장 기준15분뿐이고 박물관 접근은 별도입니다. 적용 시작일·공휴일 변경·좌석·실제 도착은 미확인입니다.') }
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
  index('sitemap').filter((_, n) => index(n).find('loc').text() === 'https://shootsense.com/post-sitemap.xml').find('lastmod').text(ACCESS_FOLLOWUP_MODIFIED);
  await writeFileUtf8(indexFile, index.xml().trimEnd() + '\n');
  return { updatedArticles: SOURCE_FOLLOWUP_ARTICLES.map(a => a.id), bookingOrPermitTested: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await finalizeRegionalSourceFollowup()));
