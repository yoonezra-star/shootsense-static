import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { escapeHtml, writeFileUtf8 } from './lib/static-site-utils.mjs';
import { ARTA_SLUG, CIVITA_SLUG } from './regional-access-content.mjs';
import { REGIONAL_DECISION_MODIFIED, REGIONAL_DECISION_DATE, ARTA_DECISION_BODY, CIVITA_DECISION_BODY, ARTA_DECISION_SOURCES, CIVITA_DECISION_SOURCES } from './regional-decisions-content.mjs';
export const REGIONAL_DECISIONS = [
  { slug: ARTA_SLUG, id: 'arta', body: ARTA_DECISION_BODY, sources: ARTA_DECISION_SOURCES, sheet: 'arta-visit-check.txt', label: '아르타 방문 결정표', fields: ['방문 날짜·현지 요일', '주목적: 석교 외부 / 고대사 전시 / 비잔틴 내부', '박물관 개관·최종 입장 회신과 회신일', '파리고리티사가 주목적일 때 재개관·조각 전시 회신', '가는 편: 날짜·정류장·출발·실제 도착', '오는 편: 날짜·정류장·출발', '박물관 입구 도착 / 귀환 정류장 복귀', '교통과 관람이 맞지 않을 때: 날짜 변경 / 전시 제외 / 보류'], note: '게시 기준: 박물관 08:30~15:30, 화요일 휴관, 일반권 10유로. 공통 최종 입장 안내의 15:10은 참고 경계이며 당일 확정 마감이 아닙니다. 2026-12-20은 셋째 일요일, 12-22는 화요일입니다. 공통 휴관·무료 안내와 개별 운영 변경을 분리하세요. 현행 왕복 버스표는 이 기록에 제공하지 않습니다.' },
  { slug: CIVITA_SLUG, id: 'civita', body: CIVITA_DECISION_BODY, sources: CIVITA_DECISION_SOURCES, sheet: 'civita-access-check.txt', label: '치비타 방문·숙박 결정표', fields: ['여행 날짜·현지 요일', '실제 하차·주차 위치', '왕복 정류장과 날짜별 교통편', '선택: 당일 / 본 마을 숙박 / 치비타 내부 숙박', '숙소가 다리 안인지와 짐을 직접 옮길 구간', '기본권·내부 숙박객 면제 증빙 / 적용 회신', '다리 통과와 숙소 체크인의 별도 마감', '이동 지원 필요 시: 현재 운영·예약 확정·왕복 승하차·비용 회신', '귀환편에서 역산한 내부 출발 시각', '아직 남은 조건과 다음 행동'], note: '게시 기본권 5유로. 내부 숙박객 면제는 증빙·적용 회신이 필요합니다. 도보 약 15분은 Battaglini→다리 입구, 약 300m는 보행교 자체입니다. 이동 지원 안내 게시일 2020-06-10은 현재 배정 확정일이 아닙니다. 실제 버스편·지원 예약·숙박 견적은 제공하지 않습니다.' }
];
const origin = 'https://shootsense.com';
const serialize = $ => $.html().replace(/^[\t ]+$/gm, '').trimEnd() + '\n';
export function setRegionalReviewDate($, modified = REGIONAL_DECISION_MODIFIED) {
  $('meta[property="og:updated_time"], meta[property="article:modified_time"]').attr('content', modified);
  $('script.rank-math-schema').each((_, script) => { const schema = JSON.parse($(script).text()); for (const node of schema['@graph'] || [schema]) if (node.dateModified) node.dateModified = modified; $(script).text(JSON.stringify(schema)); });
}
export async function reviseRegionalArticles(root, articles, modified) {
  const reviewDate = modified.slice(0, 10);
  for (const article of articles) {
    const file = path.join(root, article.slug, 'index.html'); const $ = load((await fs.readFile(file, 'utf8')).trimEnd());
    if ($('.ss-post-body').length !== 1 || $('.ss-trust-box').length !== 1) throw new Error(`Expected regional article: ${article.slug}`);
    $('.ss-post-body').html(article.body);
    $('.ss-toc ol').html($('.ss-post-body h2').toArray().map(node => `<li><a href="#${escapeHtml($(node).attr('id'))}">${escapeHtml($(node).text())}</a></li>`).join(''));
    $('.ss-post-meta span').filter((_, node) => $(node).text().startsWith('최종 수정')).text('최종 수정 ' + reviewDate);
    const trust = article.trust || '공식 게시 조건과 방문 선택 기준 재편. 직접 방문·버스 예약·입장·지원 배정을 확인한 후기가 아닙니다.';
    const scope = article.scope || '원문의 게시일과 이번 열람일은 다릅니다. 접근하지 못한 교통 자료를 최신 시간표로 표시하지 않습니다.';
    $('.ss-trust-note').html(`최종 검토일: ${reviewDate} · ${escapeHtml(trust)} 작성 · 여행엑스퍼트(필명). <a href="/editorial-policy/">편집 원칙</a> · <a href="/contact/">오류 제보</a>`);
    $(`#ss-${article.id}-source-review`).remove();
    $('.ss-trust-box').after(`<aside id="ss-${article.id}-source-review" class="ss-review-notice ss-source-review"><p><strong>${reviewDate} 자료 대조 범위</strong> · ${escapeHtml(scope)}</p><details><summary>공식 출처와 확인 상태</summary><ul>${article.sources.map(([label, href, status]) => `<li><a href="${escapeHtml(href)}">${escapeHtml(label)}</a><p>${escapeHtml(status)}</p></li>`).join('')}</ul></details></aside>`);
    $('#ss-regional-decisions-style').remove(); $('head').append('<link id="ss-regional-decisions-style" rel="stylesheet" href="/assets/regional-decisions.css">');
    setRegionalReviewDate($, modified); await writeFileUtf8(file, serialize($));
    const sheet = `${article.label}\n자료 검토: ${reviewDate}\nhttps://shootsense.com/${article.slug}/\n\n비공개 개인용 기록입니다. 작성 내용을 이 사이트로 제출하지 않습니다.\n예약번호·여권·결제정보·출입 코드·보관 QR은 적지 마세요. 빈칸은 미확인입니다.\n\n${article.note}\n\n${article.fields.map(label => label + ': ____________________').join('\n')}\n\n공식 출처와 대조 범위\n${article.sources.map(([label, href, status]) => `${label}\n${href}\n${status}`).join('\n\n')}\n`;
    await writeFileUtf8(path.join(root, 'assets', article.sheet), sheet);
  }
}
export async function finalizeRegionalDecisions(root = process.cwd()) {
  await reviseRegionalArticles(root, REGIONAL_DECISIONS, REGIONAL_DECISION_MODIFIED);
  const homeFile = path.join(root, 'index.html'); const home = load((await fs.readFile(homeFile, 'utf8')).trimEnd());
  home('#ss-home-regional-decisions').remove();
  home('#ss-home-bangkok-cost').after(`<section id="ss-home-regional-decisions" class="ss-home-band" aria-labelledby="home-regional-decisions-title"><p class="ss-eyebrow">유럽 · 장소마다 달라지는 선택</p><h2 id="home-regional-decisions-title">입장료보다 먼저 고를 방문 방식</h2><ul><li><a href="/${ARTA_SLUG}/#arta-alternatives">아르타 · 무료입장일·휴관일과 실제 박물관 도착</a></li><li><a href="/${CIVITA_SLUG}/#civita-accommodation-exemption">치비타 · 당일 방문과 다리 안팎 숙박의 차이</a></li></ul><p class="ss-home-note">${REGIONAL_DECISION_DATE} 공개 자료 대조 · 방문 후기나 실시간 교통·예약 확인 아님</p></section>`);
  setRegionalReviewDate(home); await writeFileUtf8(homeFile, serialize(home));
  const hubFile = path.join(root, 'guides/index.html'); const hub = load((await fs.readFile(hubFile, 'utf8')).trimEnd()); setRegionalReviewDate(hub); await writeFileUtf8(hubFile, serialize(hub));
  for (const [name, routes] of [['post-sitemap.xml', REGIONAL_DECISIONS.map(a => '/' + a.slug + '/')], ['page-sitemap.xml', ['/', '/guides/']]]) {
    const file = path.join(root, name); const map = load(await fs.readFile(file, 'utf8'), { xml: true });
    for (const route of routes) { const entry = map('url').filter((_, n) => decodeURI(map(n).find('loc').text()) === origin + route); if (entry.length !== 1) throw new Error(`Expected sitemap entry: ${route}`); entry.find('lastmod').text(REGIONAL_DECISION_MODIFIED); }
    await writeFileUtf8(file, map.xml().trimEnd() + '\n');
  }
  const indexFile = path.join(root, 'sitemap_index.xml'); const index = load(await fs.readFile(indexFile, 'utf8'), { xml: true }); index('sitemap').filter((_, n) => /\/(post|page)-sitemap\.xml$/.test(index(n).find('loc').text())).find('lastmod').text(REGIONAL_DECISION_MODIFIED); await writeFileUtf8(indexFile, index.xml().trimEnd() + '\n');
  return { rewrittenArticles: REGIONAL_DECISIONS.map(a => a.slug), standaloneToolsAdded: 0, privacyChanged: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await finalizeRegionalDecisions()));
