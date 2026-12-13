import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { escapeHtml, writeFileUtf8 } from './lib/static-site-utils.mjs';
import { BANGKOK_ARRIVAL_SLUG } from './bangkok-arrival-content.mjs';
import { BANGKOK_COST_MODIFIED } from '../assets/bangkok-cost.js';
import { BANGKOK_COST_CONTENT } from './bangkok-cost-content.mjs';
export const BANGKOK_COST_ROUTES = [`/${BANGKOK_ARRIVAL_SLUG}/`, '/', '/guides/', '/privacy-policy/'];
const origin = 'https://shootsense.com';
const serialize = $ => $.html().replace(/^[\t ]+$/gm, '').trimEnd() + '\n';
function dated($) {
  $('meta[property="og:updated_time"], meta[property="article:modified_time"]').attr('content', BANGKOK_COST_MODIFIED);
  $('script.rank-math-schema').each((_, script) => {
    const schema = JSON.parse($(script).text());
    for (const node of schema['@graph'] || [schema]) if (node.dateModified) node.dateModified = BANGKOK_COST_MODIFIED;
    $(script).text(JSON.stringify(schema));
  });
}
export async function finalizeBangkokCost(root = process.cwd()) {
  for (const route of BANGKOK_COST_ROUTES) {
    const file = path.join(root, route, 'index.html'); const $ = load((await fs.readFile(file, 'utf8')).trimEnd());
    if (route === BANGKOK_COST_ROUTES[0]) {
      if ($('#arrival-fare-components').length !== 1) throw new Error('Expected Bangkok fare section');
      $('#bangkok-cost-evidence, #ss-bangkok-cost-script, #ss-bangkok-cost-style, #ss-bangkok-evidence-style').remove();
      $('#arrival-fare-components').after(BANGKOK_COST_CONTENT);
      const segment = $('#arrival-fare-components').add($('#arrival-fare-components').nextUntil('h2'));
      $('#arrival-grab-pin').before(segment.remove());
      $('.ss-post-body h2').each((i, node) => $(node).text(`${i + 1}. ${$(node).text().replace(/^\d+\.\s*/, '')}`));
      $('.ss-toc ol').html($('.ss-post-body h2').toArray().map(node => `<li><a href="#${escapeHtml($(node).attr('id'))}">${escapeHtml($(node).text().replace(/^\d+\.\s*/, ''))}</a></li>`).join(''));
      $('.ss-post-body > p').filter((_, node) => $(node).text().startsWith('자료 재대조일:')).html('<strong>자료 대조 범위:</strong> 승차·Grab 예약 방식·과거 공지 부분은 2026-11-24 기록입니다. 2026-12-13에는 아래 파야타이역 비용 비교에 쓰인 ANA·AOT 게시값을 대조하고 계산 기능을 추가했습니다. 돈므앙(DMK)이나 다른 나라 공항에 아래 층·출구·요금을 적용하지 않습니다. 공개 자료 기반이며, 현장 방문 후기나 특정 교통수단의 안전 인증이 아닙니다.');
      const past = $('.ss-post-body > p').filter((_, node) => $(node).text().startsWith('과거 공지를 현재 상태와 나누기:'));
      if (past.length) past.wrap('<details id="bangkok-past-notices"></details>').before('<summary>과거 기상·공항 공지의 적용 기간</summary>');
      $('.ss-post-meta span').filter((_, node) => $(node).text().startsWith('최종 수정')).text('최종 수정 2026-12-13');
      $('.ss-trust-note').html('최종 검토일: 2026-12-13 · ANA·AOT 게시 운임 기준과 일행 비용 계산 보강. Grab 예약 방식·과거 공지 부분은 2026-11-24 대조 기록을 유지합니다. 현장 이용·앱 견적·승차 승인을 확인한 기록이 아닙니다. 작성 · 여행엑스퍼트(필명). <a href="/editorial-policy/">편집 원칙</a> · <a href="/contact/">오류 제보</a>');
      $('head').append('<link id="ss-bangkok-evidence-style" rel="stylesheet" href="/assets/tokyo-stay-evidence.css"><link id="ss-bangkok-cost-style" rel="stylesheet" href="/assets/bangkok-cost.css"><script id="ss-bangkok-cost-script" type="module" src="/assets/bangkok-cost-ui.js"></script>');
    } else if (route === '/') {
      $('#ss-home-bangkok-cost').remove();
      $('#ss-home-directory').after(`<section id="ss-home-bangkok-cost" class="ss-home-band"><p class="ss-eyebrow">태국 · 수완나품 도착일</p><h2>철도는 1명, 차량은 1대 요금입니다</h2><p>BKK→파야타이역 권역을 같은 목적지로 맞춰, 인원 수와 통행료·추가 비용이 일행의 전체 지출을 어떻게 바꾸는지 비교합니다.</p><p><a href="/${BANGKOK_ARRIVAL_SLUG}/#bangkok-cost-title">게시 운임·승차 절차·내 일행 비용 비교</a></p><p class="ss-home-note">2026-12-13 ANA·AOT 게시 안내 대조 · 실시간 택시·앱 견적 조회 아님</p></section>`);
      $('#ss-home-bangkok-style').remove(); $('head').append('<link id="ss-home-bangkok-style" rel="stylesheet" href="/assets/bangkok-cost.css">');
    } else if (route === '/privacy-policy/') {
      $('#bangkok-cost-privacy').remove(); $('.ss-page').first().append('<section id="bangkok-cost-privacy"><h2>방콕 공항 이동비 비교 입력</h2><p>성인 인원·추가 비용·미터 운임·앱 견적·이용 조건은 현재 탭의 메모리에서 계산하며 별도 API·주소·브라우저 저장소로 전송하거나 보관하지 않습니다. 내려받기는 현재 입력·결과·출처를 담은 텍스트 파일을 기기에 만듭니다. 파일 보관과 공유는 이용자가 관리합니다. 실제 주소·이름·예약번호·승차 PIN은 요구하지 않습니다. 호스팅 접속·성능 통신은 이 방침의 외부 서비스 항목을 따릅니다.</p></section>');
    }
    dated($); await writeFileUtf8(file, serialize($));
  }
  for (const [name, routes] of [['post-sitemap.xml', [BANGKOK_COST_ROUTES[0]]], ['page-sitemap.xml', BANGKOK_COST_ROUTES.slice(1)]]) {
    const file = path.join(root, name); const map = load(await fs.readFile(file, 'utf8'), { xml: true });
    for (const route of routes) { const item = map('url').filter((_, node) => map(node).find('loc').text() === origin + route); if (item.length !== 1) throw new Error(`Expected one sitemap entry: ${route}`); item.find('lastmod').text(BANGKOK_COST_MODIFIED); }
    await writeFileUtf8(file, map.xml().trimEnd() + '\n');
  }
  const file = path.join(root, 'sitemap_index.xml'); const index = load(await fs.readFile(file, 'utf8'), { xml: true });
  index('sitemap').filter((_, node) => /\/(post|page)-sitemap\.xml$/.test(index(node).find('loc').text())).find('lastmod').text(BANGKOK_COST_MODIFIED);
  await writeFileUtf8(file, index.xml().trimEnd() + '\n');
  return { changedPages: BANGKOK_COST_ROUTES.length, newUrls: 0, queriedApps: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await finalizeBangkokCost()));
