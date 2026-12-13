import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { writeFileUtf8, escapeHtml } from './lib/static-site-utils.mjs';
import { EVIDENCE_MODIFIED, EVIDENCE_DATE, TOKYO_COUNTERS, EVIDENCE_SOURCES } from '../assets/tokyo-stay-evidence.js';
import { TAX_EVIDENCE, STORAGE_EVIDENCE_BODY, STORAGE_DESCRIPTION } from './tokyo-stay-evidence-content.mjs';

const origin = 'https://shootsense.com';
export const EVIDENCE_ROUTES = ['/analysis/tokyo-stay-cost/', '/analysis/room-extension-or-baggage/', '/', '/guides/', '/privacy-policy/'];
const serialize = $ => $.html().replace(/^[\t ]+$/gm, '').trimEnd() + '\n';
function dated($, description) {
  $('meta[property="og:updated_time"], meta[property="article:modified_time"]').attr('content', EVIDENCE_MODIFIED);
  if (description) $('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]').attr('content', description);
  $('script.rank-math-schema').each((_, script) => {
    const schema = JSON.parse($(script).text());
    for (const node of schema['@graph'] || [schema]) {
      if (node.dateModified) node.dateModified = EVIDENCE_MODIFIED;
      if (description && node.description) node.description = description;
    }
    $(script).text(JSON.stringify(schema));
  });
}
function assets($) {
  $('#ss-stay-evidence-style, #ss-stay-evidence-script').remove();
  $('head').append('<link id="ss-stay-evidence-style" rel="stylesheet" href="/assets/tokyo-stay-evidence.css"><script id="ss-stay-evidence-script" type="module" src="/assets/tokyo-stay-evidence-ui.js"></script>');
}
export async function finalizeTokyoStayEvidence(root = process.cwd()) {
  for (const route of EVIDENCE_ROUTES) {
    const file = path.join(root, route, 'index.html');
    const $ = load((await fs.readFile(file, 'utf8')).trimEnd());
    if (route === EVIDENCE_ROUTES[0]) {
      $('#tokyo-tax-evidence').remove();
      $('#break-even').before(TAX_EVIDENCE);
      $('.ss-research-header > p').eq(1).html('발행 2026-11-22 · 숙박세 산식·적용일 재대조 2026-12-13 · 작성 <a href="/author/">여행엑스퍼트(필명)</a>');
      assets($);
    } else if (route === EVIDENCE_ROUTES[1]) {
      const header = $('.ss-research-header').clone();
      header.children('p').eq(1).html('발행 2026-11-24 · 운영자 게시 조건 대조 2026-12-13 · 작성 <a href="/author/">여행엑스퍼트(필명)</a>');
      header.children('p').last().text(STORAGE_DESCRIPTION);
      $('.ss-research').html(header).append('<nav class="ss-toc" aria-label="본문 목차"><ol></ol></nav>').append(STORAGE_EVIDENCE_BODY).append('<p><a href="/guides/?region=japan">일본 관련 자료</a> · <a href="/editorial-policy/">편집 원칙</a> · <a href="/contact/">오류 제보</a></p>');
      $('.ss-toc ol').html($('.ss-research h2').toArray().map(node => `<li><a href="#${escapeHtml($(node).attr('id'))}">${escapeHtml($(node).text())}</a></li>`).join(''));
      assets($);
    } else if (route === '/') {
      $('#ss-home-stay-evidence').remove();
      $('#ss-home-research').append('<p id="ss-home-stay-evidence"><a href="/analysis/tokyo-stay-cost/#tax-evidence-title">2027년 시행일을 걸친 2박 숙박세 계산</a> · <a href="/analysis/room-extension-or-baggage/#storage-bag">도쿄역 4개 창구·가방 수·회수 시각 비교</a></p>');
      $('#ss-home-lab a[href="/analysis/room-extension-or-baggage/"]').next('p').text('도쿄역 창구 4곳의 시간·위치·요금과 객실 연장을 대조합니다.');
    } else if (route === '/privacy-policy/') {
      $('#tokyo-evidence-privacy').remove();
      $('.ss-page').first().append('<section id="tokyo-evidence-privacy"><h2>도쿄 숙박세·짐 보관 계산 입력</h2><p>숙박일·1인 1박 과세 기초와 가방 크기·개수·회수 시각은 현재 탭의 메모리에서 계산합니다. 이 기능은 입력을 별도 API·주소·브라우저 저장소로 전송하거나 보관하지 않습니다. 계산표 내려받기는 입력과 결과·출처가 담긴 텍스트 파일을 기기에 만듭니다. 파일 보관과 공유는 이용자가 관리합니다. 예약·개인 식별정보는 요구하지 않습니다. 일반 호스팅 접속·성능 정보는 이 방침의 외부 서비스 항목을 따릅니다.</p></section>');
    }
    dated($, route === EVIDENCE_ROUTES[1] ? STORAGE_DESCRIPTION : undefined);
    await writeFileUtf8(file, serialize($));
  }
  const rows = [['counter', 'gate', 'open_jst', 'close_jst', 'S_up_to_100cm_JPY', 'M_over_100_to_200cm_JPY', 'L_over_200cm_JPY', 'checked', 'source'], ...TOKYO_COUNTERS.map(c => [c.name, c.gate, c.open, c.close, 500, 1000, 2000, EVIDENCE_DATE, EVIDENCE_SOURCES.bags])];
  const csv = rows.map(row => row.map(value => '"' + String(value).replaceAll('"', '""') + '"').join(',')).join('\n') + '\n';
  await writeFileUtf8(path.join(root, 'assets/tokyo-storage-counters.csv'), '\uFEFF' + csv);
  const mapFile = path.join(root, 'page-sitemap.xml'); const map = load(await fs.readFile(mapFile, 'utf8'), { xml: true });
  for (const route of EVIDENCE_ROUTES) {
    const entry = map('url').filter((_, node) => map(node).find('loc').text() === origin + route);
    if (entry.length !== 1) throw new Error(`Expected one sitemap entry: ${route}`);
    entry.find('lastmod').text(EVIDENCE_MODIFIED);
  }
  await writeFileUtf8(mapFile, map.xml().trimEnd() + '\n');
  const indexFile = path.join(root, 'sitemap_index.xml'); const index = load(await fs.readFile(indexFile, 'utf8'), { xml: true });
  index('sitemap').filter((_, node) => index(node).find('loc').text() === origin + '/page-sitemap.xml').find('lastmod').text(EVIDENCE_MODIFIED);
  await writeFileUtf8(indexFile, index.xml().trimEnd() + '\n');
  return { changedPages: EVIDENCE_ROUTES.length, newUrls: 0, liveAvailability: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await finalizeTokyoStayEvidence()));
