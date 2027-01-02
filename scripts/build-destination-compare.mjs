import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { escapeHtml as e, writeFileUtf8 } from './lib/static-site-utils.mjs';
import { versionToolAssets } from './lib/version-tool-assets.mjs';
import { protectToolLinks } from './preserve-tool-navigation.mjs';
import { setRegionalReviewDate } from './finalize-regional-decisions.mjs';
import { DESTINATION_ROUTE, COMPARE_CRITERIA } from '../assets/destination-compare-model.js';
import { DESTINATION_PUBLISHED, DESTINATION_MODIFIED, DESTINATION_TITLE, DESTINATION_DESCRIPTION, DESTINATIONS } from './destination-compare-content.mjs';
const origin = 'https://shootsense.com';
const serialize = $ => $.html().replace(/^[\t ]+$/gm, '').trimEnd() + '\n';
const icon = name => `<img src="/assets/icons/${name}.svg" alt="" width="18" height="18">`;
export async function buildDestinationCompare(root = process.cwd(), verifySources = true) {
  const photos = JSON.parse(await fs.readFile(path.join(root, 'assets/home-photos/credits.json'), 'utf8')).photos;
  const records = [];
  for (const definition of DESTINATIONS) {
    const p = load((await fs.readFile(path.join(root, definition.slug, 'index.html'), 'utf8')).trimEnd());
    if (/noindex/.test(p('meta[name=robots]').attr('content') || '')) throw new Error('Comparison includes a held guide');
    const reviewedAt = p('meta[property="article:modified_time"]').attr('content');
    const source = p('#ss-' + definition.id + '-source-review'); const official = source.find('a').first();
    if (!reviewedAt || !Number.isFinite(Date.parse(reviewedAt))) throw new Error('Missing article review timestamp');
    if (verifySources && (source.length !== 1 || !official.attr('href') || definition.criteria.some(c => p('[id]').filter((_, n) => p(n).attr('id') === c.anchor).length !== 1))) throw new Error('Comparison source or fragment missing: ' + definition.id);
    const photo = photos.find(photo => photo.id === definition.photo); if (!photo) throw new Error('Missing licensed photograph');
    records.push({ ...definition, reviewedAt, articleUrl: origin + '/' + definition.slug + '/', officialUrl: official.attr('href') || null, officialLabel: official.text(), photo });
  }
  const $ = load((await fs.readFile(path.join(root, 'contact/index.html'), 'utf8')).trimEnd());
  $('.entry-header').remove(); $('article').first().attr('id', 'page-destination-compare'); $('body').removeClass('home').addClass('ss-destination-page');
  $('.current-menu-item,.current_page_item').removeClass('current-menu-item current_page_item'); $('a[aria-current]').removeAttr('aria-current');
  $('.ss-breadcrumb').html(`<a href="/">홈</a><span class="sep">›</span><a href="/guides/?type=tools">여행 도구</a><span class="sep">›</span><span class="here">${DESTINATION_TITLE}</span>`);
  $('.entry-content').html(`<div class="ss-destination"><header><p class="ss-eyebrow">여행정보엑스퍼트 · 지역별 준비</p><h1>${DESTINATION_TITLE}</h1><p>사진 다음에는 숙소 위치와 왕복 동선을 봅니다. 방문 후기·실시간 예약 확인·안전 판정이나 추천 순위가 아닌, 공개 자료 기반 준비 조건입니다.</p></header><form id="destination-form"><fieldset id="destination-controls" disabled><legend>비교할 여행지</legend><div class="ss-destination-choices">${records.map(record => {
    const photo = record.photo; const image = photo.variants.find(v => v.width === 400);
    return `<article><img class="ss-destination-photo" src="${e(image.src)}" srcset="${photo.variants.map(v => `${e(v.src)} ${v.width}w`).join(', ')}" sizes="(max-width:640px) calc((100vw - 64px) / 3), 330px" alt="${e(photo.alt)}" width="${image.width}" height="${image.height}" loading="lazy" decoding="async"><label for="destination-${record.id}"><input id="destination-${record.id}" type="checkbox" data-destination value="${record.id}"><span><strong>${e(record.name)}</strong><small>${e(record.country)}</small></span></label><p class="ss-destination-photo-note">${e(photo.year)}년 사진 · <a href="#destination-photo-${record.id}">출처</a></p><p><a href="${e(record.articleUrl)}">${e(record.name)} 원문</a></p><details><summary>조건·근거</summary><dl>${record.criteria.map((criterion, index) => `<dt>${COMPARE_CRITERIA[index]}</dt><dd>${e(criterion.text)} <a href="${e(record.articleUrl + '#' + criterion.anchor)}">원문 근거</a></dd>`).join('')}</dl><p>원문 자료 검토 ${record.reviewedAt.slice(0, 10)} · ${e(record.scope)}</p></details></article>`;
  }).join('')}</div><button type="reset">${icon('rotate-ccw')}선택 초기화</button></fieldset></form><noscript><p>선택 비교에는 자바스크립트가 필요합니다. 각 여행지의 조건·근거와 원문 링크는 그대로 열 수 있습니다. 선택 정보는 제출되지 않습니다.</p></noscript><p id="destination-status" role="status" aria-live="polite">0개 선택 · 비교할 여행지를 2개 이상 선택하세요.</p><div id="destination-table-wrap" class="ss-destination-table-wrap" role="region" aria-label="여행지 준비 조건 비교표" tabindex="0" hidden><table><caption>목적과 확인 조건 비교 · 우열이나 비용 순위가 아닙니다</caption><thead id="destination-head"></thead><tbody id="destination-body"></tbody></table></div><div class="ss-destination-actions"><button id="destination-download" type="button" disabled>${icon('download')}준비표 다운로드</button><button id="destination-copy" type="button" disabled>${icon('copy')}비교 주소 복사</button><button id="destination-print" type="button" disabled>${icon('printer')}인쇄</button></div><p id="destination-message" role="status"></p><label id="destination-copy-fallback" hidden>비교 주소<input id="destination-copy-value" type="text" readonly aria-label="복사할 비교 주소"></label><section class="ss-destination-scope"><h2>날짜별 운행과 예약은 별도 확인</h2><p>각 원문의 자료 검토일을 표시합니다. 이 도구의 추가일이 모든 요금·운행·개방 상태를 새로 검증한 날짜는 아닙니다. 실제 날짜의 양방향 교통, 숙소·운영자 회신과 현지 공지를 대조하세요.</p><ul>${records.map(record => `<li><strong>${e(record.name)}</strong> · <a href="${e(record.articleUrl + '#ss-' + record.id + '-source-review')}">원문 출처와 확인 범위</a>${record.officialUrl ? ` · <a href="${e(record.officialUrl)}">${e(record.officialLabel)}</a>` : ''}<p>${e(record.scope)}</p></li>`).join('')}</ul><p><a href="/guides/?type=tools">다른 여행 도구</a> · <a href="/privacy-policy/#destination-compare-privacy">선택 정보 처리</a> · <a href="/contact/">오류 제보</a></p></section><details class="ss-destination-credits"><summary>사진 출처와 이용조건</summary><p>직접 촬영·방문 기록이 아닌 외부 저작자의 장소 사진입니다. 촬영 당시의 모습은 현재 시설·교통·안전 상태를 보증하지 않습니다. 원본 비율로 축소·WebP 변환했으며 화면에 따라 일부가 잘려 보입니다.</p><ul>${records.map(record => `<li id="destination-photo-${record.id}"><strong>${e(record.photo.place)} · ${e(record.photo.year)}년</strong> · <a href="${e(record.photo.sourcePage)}">${e(record.photo.author)} · 원본</a> · <a href="${e(record.photo.licenseUrl)}">${e(record.photo.license)}</a>${record.photo.license === 'CC BY-SA 4.0' ? ' · 변환본에도 같은 라이선스 적용' : ''}</li>`).join('')}</ul></details></div>`);
  const credits = $('.ss-destination-credits'); credits.children('summary').remove();
  credits.replaceWith($('<section class="ss-destination-credits" aria-labelledby="destination-credits-title"></section>').append('<h2 id="destination-credits-title">사진 출처와 이용조건</h2>', credits.contents()));
  $('[href],[src]').each((_, node) => { for (const attr of ['href', 'src']) { const value = $(node).attr(attr); if (!value || value.startsWith('/') || value.startsWith('#') || /^[a-z][a-z\d+.-]*:/i.test(value)) continue; const url = new URL(value, origin + '/contact/'); $(node).attr(attr, url.pathname + url.search + url.hash); } });
  $('title').text(DESTINATION_TITLE + ' | 여행정보엑스퍼트'); $('meta[property="og:title"],meta[name="twitter:title"]').attr('content', DESTINATION_TITLE);
  $('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]').attr('content', DESTINATION_DESCRIPTION);
  $('link[rel=canonical]').attr('href', origin + DESTINATION_ROUTE); $('meta[property="og:url"]').attr('content', origin + DESTINATION_ROUTE); $('meta[name=robots]').attr('content', 'index, follow'); $('meta[property="og:type"]').attr('content', 'website');
  $('meta[property^="article:"],meta[name^="twitter:label"],meta[name^="twitter:data"],script[src*="googlesyndication"],ins.adsbygoogle,script[type=module]').remove();
  $('script.rank-math-schema').text(JSON.stringify({ '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': origin + DESTINATION_ROUTE + '#webpage', url: origin + DESTINATION_ROUTE, name: DESTINATION_TITLE, description: DESTINATION_DESCRIPTION, datePublished: DESTINATION_PUBLISHED, dateModified: DESTINATION_MODIFIED, inLanguage: 'ko-KR' },
    { '@type': 'WebApplication', name: DESTINATION_TITLE, url: origin + DESTINATION_ROUTE, applicationCategory: 'TravelApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', isAccessibleForFree: true }
  ] }));
  $('#masthead .ss-tools-link a').attr({ target: '_blank', rel: 'noopener', 'aria-current': 'location' }).closest('.menu-item').addClass('current-menu-item');
  const cover = records[0].photo.variants.at(-1);
  $('meta[property="og:image"],meta[property="og:image:secure_url"],meta[name="twitter:image"]').attr('content', origin + cover.src);
  $('meta[property="og:image:width"]').attr('content', String(cover.width)); $('meta[property="og:image:height"]').attr('content', String(cover.height)); $('meta[property="og:image:alt"]').attr('content', records[0].photo.alt);
  const assets = await versionToolAssets(root, ['/assets/destination-compare.css', '/assets/destination-compare.js', '/assets/destination-compare-model.js']);
  setRegionalReviewDate($, DESTINATION_MODIFIED); $('head').append(`<link id="ss-destination-style" rel="stylesheet" href="${assets.urls['/assets/destination-compare.css']}"><script id="ss-destination-module-map" type="importmap">${JSON.stringify({ imports: assets.imports })}</script><script id="ss-destination-script" type="module" src="${assets.urls['/assets/destination-compare.js']}"></script>`);
  $('head').append('<script id="destination-data" type="application/json">' + JSON.stringify(records).replaceAll('<', '\\u003c') + '</script>');
  protectToolLinks($, DESTINATION_ROUTE); await writeFileUtf8(path.join(root, 'tools/destination-compare/index.html'), serialize($));
  return { route: DESTINATION_ROUTE, destinations: records.length, criteria: COMPARE_CRITERIA.length };
}
export async function finalizeDestinationDiscovery(root = process.cwd()) {
  await buildDestinationCompare(root, true);
  const modifiedByRoute = new Map([[DESTINATION_ROUTE, DESTINATION_MODIFIED]]);
  for (const relative of ['index.html', 'guides/index.html', 'privacy-policy/index.html']) {
    const file = path.join(root, relative); const p = load((await fs.readFile(file, 'utf8')).trimEnd());
    if (relative === 'privacy-policy/index.html') { p('#destination-compare-privacy').remove(); p('.ss-page').first().append('<section id="destination-compare-privacy"><h2>여행지 준비 조건 비교의 선택 정보</h2><p>여행지 선택은 브라우저에서 처리하며 자동 저장하거나 별도 비교 API로 보내지 않습니다. 선택한 공개 여행지 식별자는 페이지 주소의 places 항목에 포함되고, 비교 주소 복사·공유·다시 열기 때도 전달될 수 있습니다. 호스팅 접속·성능 분석 기능이 해당 주소를 받을 수 있습니다. 주소에는 이름·예약번호 등 개인정보를 넣지 마세요. 준비표 다운로드는 선택한 공개 자료를 담은 내 기기의 텍스트 파일이며 비교 주소 복사는 사용자 명령으로만 클립보드를 사용합니다. 파일·인쇄본과 주소의 보관·공유는 이용자가 관리합니다.</p></section>'); }
    const prior = p('meta[property="og:updated_time"]').attr('content');
    const modified = Date.parse(prior) > Date.parse(DESTINATION_MODIFIED) ? prior : DESTINATION_MODIFIED;
    if (relative === 'index.html') {
      p('#ss-return-example').remove();
      const anchor = p('#ss-home-packing-promo');
      p('#ss-condition-updates').remove();
      if (anchor.length) anchor.before(`<section id="ss-condition-updates" class="ss-home-band" aria-labelledby="ss-condition-heading"><div><h2 id="ss-condition-heading">최근 달라진 여행 조건</h2><p>운영 공지의 적용 시점과 여행 전에 다시 확인할 조건을 함께 표시합니다.</p></div><div><p><strong>반퐁에서 방콕으로 · 2027년 1월 3일 확인</strong> · <a href="https://ttsview.railway.co.th/SRT_Schedule2022.php?line=4&amp;ln=en&amp;trip=2">태국 국철 귀환 시간표</a>에서 40호는 반퐁 16:38 출발·끄룽텝 아피왓 18:05 도착, 262호는 17:09 출발·후아람퐁 19:20 도착으로 안내합니다. 숙소까지의 이동은 도착역에 맞춰 계획하세요. 시간표 적용 시작일과 방문일 운행·좌석, 2027년 저녁 시장 개최일은 미확인입니다.</p><p><strong>코다이카날 차량 e-pass · 2027년 1월 2일 확인</strong> · <a href="https://epass.tnega.org/help">타밀나두 주정부 도움말</a>에 따르면 지구 밖에서 들어오는 차량은 이륜차도 e-pass를 신청해야 합니다. 현지 등록 차량은 지구의 별도 허가 대상입니다. 발급비는 공개 안내에서 확인되지 않았습니다. 차량 견적을 비교할 때 도로 통행료는 별도로 계산하세요.</p><p><strong>투이호아 설 연휴 항공권 · 2026년 12월 31일 확인</strong> · <a href="https://www.vietnamairlines.com/vi-vn/uu-dai-dong-gia-tet-vietnam-airlines">베트남항공의 2027년 설 운임 공지</a>는 구매 기한을 1월 24일로 안내합니다. 투이호아→호찌민은 1월 29일~2월 6일, 호찌민→투이호아는 2월 12~21일 출발편이 대상입니다. 2월 1일 호찌민에서 투이호아로 들어가는 일정에는 반대 방향의 할인가를 예산에 넣지 마세요. 2027년 1월 2일 원문 재확인 및 정정: 대상 노선의 구간당 시작가는 일반석 666,000동, 비즈니스석 1,868,000동입니다. 이전에 1,868,000동의 좌석 등급을 빠뜨렸습니다. 선택한 편의 잔여 좌석·최종 결제액·공항 픽업은 미확인입니다.</p><p><strong>부산 연말연시 특별 운행 · 2026년 12월 31일 확인</strong> · <a href="https://data.humetro.busan.kr/homepage/default/board/view.do?board_no=2612IPYFOX&conf_no=80&menu_no=10010401">부산교통공사 12월 28일 공지</a>는 12월 31일 타종 행사와 1월 1일 해맞이에 맞춰 1~4호선 증편과 영업 연장을 안내합니다. 31일 밤 막차 연장은 최대 104분입니다. 서면에서 갈아타는 경우 첫 열차의 연장 시간만큼 다음 열차도 늦어지는 것으로 계산하지 말고 두 방향의 역별 출발 시각을 확인하세요. 실제 환승 성공과 보관함 이용 가능 시간은 미확인입니다.</p><p><strong>아르타 연휴 버스 · 2026년 12월 31일 확인</strong> · <a href="https://www.ktelartas.gr/%CE%B4%CF%81%CE%BF%CE%BC%CE%BF%CE%BB%CF%8C%CE%B3%CE%B9%CE%B1/">KTEL 아르타 연휴 시간표</a>는 이오아니나 노선에 12월 26일과 새해 1월의 별도 일요일표 적용일을 표시합니다. 일요일표에서 이오아니나→아르타는 14:00·18:45, 아르타→이오아니나는 14:00·18:30입니다. 1월 2일 방문이라면 평소 토요일 양방향 09:00 출발을 전제로 오전 박물관 관람을 잡지 마세요. 아르타→아테네는 1월 1일 15:00 출발을 별도로 공지했습니다. 모두 현지 출발 시각이며 실제 도착·잔여 좌석·입장은 미확인입니다.</p><p><strong>11월 26일부터 마쓰다이 겨울 운영 · 2026년 12월 30일 확인</strong></p><p>대부분의 야외 작품과 마쓰다이성은 공개 중단 대상입니다. 성이 주목적이라면 재개일을 확인한 뒤 방문일을 정하세요. 2027년 1월 2일 확인한 <a href="https://www.echigo-tsumari.jp/news/2026-2027/">운영자의 연말연시 휴관 공지</a>에 따르면 노부타이와 향토자료관은 모두 12월 26일부터 1월 6일까지 쉽니다. 공지상 새해 첫 개관 예정일은 1월 7일(목)입니다. 노부타이에서 관리동으로 가는 셔틀의 겨울 운행일은 확인되지 않았습니다.</p><p><a href="https://matsudai-nohbutai-fieldmuseum.jp/news/%E3%80%90%E6%9C%80%E6%96%B0%E3%80%9111-26%EF%BD%9E%E5%96%B6%E6%A5%AD%E6%83%85%E5%A0%B1%EF%BC%882026-09-29-%E6%9B%B4%E6%96%B0%EF%BC%89-latest-news/">운영자 겨울 공지</a> · <a href="https://matsudai-nohbutai-fieldmuseum.jp/column/202612/">12월 운영자 안내</a></p></div></section>`);
      if (anchor.length) anchor.before(`<section id="ss-return-example" class="ss-home-band" aria-labelledby="ss-return-title"><div><p class="ss-eyebrow">일정 판단 · 가상 사례</p><h2 id="ss-return-title">숙소가 가까워도 막차를 놓칠 수 있을까요?</h2><p>관람을 17시에 마치고 17시 40분 버스를 타는 일정입니다. 정류장까지 15분, 짐을 찾는 데 10분, 승차 전 여유 10분을 잡으면 남는 시간은 5분입니다.</p></div><div><p><strong>짐을 찾는 데 20분이 걸리면 5분 부족합니다.</strong> 숙소가 정류장과 가까워도 짐을 찾으러 돌아가는 시간이 빠져 있다면 계산이 달라집니다.</p><p>이 경우 관람을 10분 일찍 끝내거나, 짐을 맡기지 않는 동선을 비교합니다. 실제 시간표가 아닌 예시입니다.</p><a href="/tools/destination-compare/">세 여행지의 귀환 동선 비교하기</a></div></section>`);
    }
    setRegionalReviewDate(p, modified); modifiedByRoute.set(relative === 'index.html' ? '/' : '/' + relative.replace(/index\.html$/, ''), modified);
    await writeFileUtf8(file, serialize(p));
  }
  const mapFile = path.join(root, 'page-sitemap.xml'); const map = load(await fs.readFile(mapFile, 'utf8'), { xml: true });
  for (const route of ['/', '/guides/', '/privacy-policy/', DESTINATION_ROUTE]) {
    const modified = modifiedByRoute.get(route);
    const item = map('url').filter((_, node) => map(node).find('loc').text() === origin + route);
    if (!item.length) map('urlset').append(`<url><loc>${origin + route}</loc><lastmod>${modified}</lastmod></url>`);
    else if (item.length === 1) { if (!item.find('lastmod').length) item.append('<lastmod/>'); item.find('lastmod').text(modified); }
    else throw new Error('Duplicate destination sitemap entry');
  }
  await writeFileUtf8(mapFile, map.xml().trimEnd() + '\n');
  const latest = map('lastmod').toArray().map(node => map(node).text()).filter(value => Number.isFinite(Date.parse(value))).sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  const indexFile = path.join(root, 'sitemap_index.xml'); const index = load(await fs.readFile(indexFile, 'utf8'), { xml: true }); index('sitemap').filter((_, node) => index(node).find('loc').text() === origin + '/page-sitemap.xml').find('lastmod').text(latest); await writeFileUtf8(indexFile, index.xml().trimEnd() + '\n');
  return { comparedDestinations: 3, sourceArticlesChanged: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await buildDestinationCompare()));
