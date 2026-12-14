import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { ASIA_DECISIONS } from './finalize-tuyhoa-kodai-decisions.mjs';
import { SM_DECISIONS } from './finalize-safi-mleiha-decisions.mjs';
import { reviseRegionalArticles } from './finalize-regional-decisions.mjs';
import { SOURCE_FOLLOWUP_MODIFIED } from './regional-source-followup.mjs';
import { writeFileUtf8 } from './lib/static-site-utils.mjs';
const safi = SM_DECISIONS.find(a => a.id === 'safi');
const kodai = ASIA_DECISIONS.find(a => a.id === 'kodai');
export const SOURCE_FOLLOWUP_ARTICLES = [
  { ...safi, scope: 'FNM·관광청 자료와 ONCF 2026-09-14 적용 PDF를 대조했습니다. PDF의 역 열·공란과 박물관 게시 시간을 비교한 것이며 방문일 좌석·환승·발권 확인은 아닙니다.', fields: [...safi.fields, '확인한 ONCF 게시표의 적용일·방문일 추가 공지', '직통 / 구간 열차와 공란 역의 실제 연결편', '역간 시각 간격과 관람·수령·귀환의 별도 시간'], note: safi.note + ' ONCF 2026-09-14 적용 게시표: 705 Casa 17:05→Safi 21:23, 700 Safi 06:00→Casa 10:18, 701 Benguerir 12:10→Safi 14:12. 701 도착과 704 Safi 15:00 출발의 간격 48분은 관람시간이 아니며, 704의 Casa 도착은 공란입니다. 현재 연결편·판매·운행 보장은 아닙니다.' },
  { ...kodai, scope: 'IIA 안내와 2026-11-04 지구 정부 도로 공지·첨부 PDF를 읽었습니다. 2026-12-01 시행의 지정 도로·12m 초과 차량 제한과 미확인 e-pass 조건을 구분합니다.', fields: [...kodai.fields, '배정 차량의 정확한 차종·길이(m)', '2026-12-01 시행 공지의 지정 도로 적용과 현재 변경', '운영자에게 받은 여행일 차량·접근로 운행 답변'], note: kodai.note + ' 2026-11-04 공지: 2026-12-01부터 지정 도로에서 길이 12m 초과 여객·화물 차량 제한. 모든 차량의 일괄 금지가 아니며 12m 이하라는 사실도 다른 조건의 충족·진입 허가를 뜻하지 않습니다.' }
];
export const sourceFollowupReviewDate = (slug, previous) => SOURCE_FOLLOWUP_ARTICLES.some(a => a.slug === slug) ? SOURCE_FOLLOWUP_MODIFIED : previous;
export async function finalizeRegionalSourceFollowup(root = process.cwd()) {
  await reviseRegionalArticles(root, SOURCE_FOLLOWUP_ARTICLES, SOURCE_FOLLOWUP_MODIFIED);
  const mapFile = path.join(root, 'post-sitemap.xml'); const map = load(await fs.readFile(mapFile, 'utf8'), { xml: true });
  for (const a of SOURCE_FOLLOWUP_ARTICLES) {
    const entry = map('url').filter((_, n) => decodeURI(map(n).find('loc').text()) === `https://shootsense.com/${a.slug}/`);
    if (entry.length !== 1) throw new Error(`Expected source followup entry: ${a.id}`); entry.find('lastmod').text(SOURCE_FOLLOWUP_MODIFIED);
  }
  await writeFileUtf8(mapFile, map.xml().trimEnd() + '\n');
  const indexFile = path.join(root, 'sitemap_index.xml'); const index = load(await fs.readFile(indexFile, 'utf8'), { xml: true });
  index('sitemap').filter((_, n) => index(n).find('loc').text() === 'https://shootsense.com/post-sitemap.xml').find('lastmod').text(SOURCE_FOLLOWUP_MODIFIED);
  await writeFileUtf8(indexFile, index.xml().trimEnd() + '\n');
  return { updatedArticles: SOURCE_FOLLOWUP_ARTICLES.map(a => a.id), bookingOrPermitTested: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await finalizeRegionalSourceFollowup()));
