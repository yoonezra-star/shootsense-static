import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { writeFileUtf8 } from './lib/static-site-utils.mjs';
import { versionToolAssets } from './lib/version-tool-assets.mjs';
import { protectToolLinks } from './preserve-tool-navigation.mjs';
import { setRegionalReviewDate } from './finalize-regional-decisions.mjs';
import { PACKING_ROUTE, PACKING_PUBLISHED, PACKING_MODIFIED, PACKING_TITLE, PACKING_DESCRIPTION, PACKING_CONTENT, PACKING_FILE_CONTROLS, PACKING_SCALE_CONTENT } from './packing-weight-content.mjs';
const origin = 'https://shootsense.com';
const serialize = $ => $.html().replace(/^[\t ]+$/gm, '').trimEnd() + '\n';
export async function buildPackingWeight(root = process.cwd()) {
  const $ = load((await fs.readFile(path.join(root, 'contact/index.html'), 'utf8')).trimEnd());
  $('.entry-content').html(PACKING_CONTENT); $('.entry-header').remove(); $('article').first().attr('id', 'page-packing-weight');
  $('#packing-mode').after(PACKING_FILE_CONTROLS);
  $('#packing-controls').append(PACKING_SCALE_CONTENT);
  $('#packing-result-title').text('목록 기준 가방 무게');
  $('#packing-status').before('<p class="ss-packing-note"><a href="#packing-weighing">포장 후 실측 무게와 비교</a></p>');
  $('#packing-issues').before('<h3 id="packing-review-title">입력 확인</h3><p id="packing-review-count" class="ss-packing-note"></p><p id="packing-limit-count" class="ss-packing-note"></p>');
  $('body').removeClass('home').addClass('ss-packing-page');
  $('.current-menu-item,.current_page_item').removeClass('current-menu-item current_page_item'); $('a[aria-current]').removeAttr('aria-current');
  $('.ss-breadcrumb').html(`<a href="/">홈</a><span class="sep">›</span><a href="/guides/?type=tools">여행 도구</a><span class="sep">›</span><span class="here">${PACKING_TITLE}</span>`);
  $('[href],[src]').each((_, node) => {
    for (const attr of ['href', 'src']) {
      const value = $(node).attr(attr); if (!value || value.startsWith('/') || value.startsWith('#') || /^[a-z][a-z\d+.-]*:/i.test(value)) continue;
      const url = new URL(value, origin + '/contact/'); $(node).attr(attr, url.pathname + url.search + url.hash);
    }
  });
  $('title').text(PACKING_TITLE + ' | 여행정보엑스퍼트');
  $('meta[property="og:title"],meta[name="twitter:title"]').attr('content', PACKING_TITLE);
  $('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]').attr('content', PACKING_DESCRIPTION);
  $('link[rel=canonical]').attr('href', origin + PACKING_ROUTE); $('meta[property="og:url"]').attr('content', origin + PACKING_ROUTE);
  $('meta[name=robots]').attr('content', 'index, follow'); $('meta[property="og:type"]').attr('content', 'website');
  $('meta[property^="article:"],meta[name^="twitter:label"],meta[name^="twitter:data"],script[src*="googlesyndication"],ins.adsbygoogle').remove();
  $('script[type=module]').remove();
  $('script.rank-math-schema').text(JSON.stringify({ '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': origin + PACKING_ROUTE + '#webpage', url: origin + PACKING_ROUTE, name: PACKING_TITLE, description: PACKING_DESCRIPTION, datePublished: PACKING_PUBLISHED, dateModified: PACKING_MODIFIED, inLanguage: 'ko-KR' },
    { '@type': 'WebApplication', name: PACKING_TITLE, url: origin + PACKING_ROUTE, applicationCategory: 'TravelApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', isAccessibleForFree: true }
  ] }));
  setRegionalReviewDate($, PACKING_MODIFIED);
  const assets = await versionToolAssets(root, ['/assets/packing-weight.css', '/assets/packing-weight.js', '/assets/packing-weight-math.js', '/assets/packing-plan-file.js', '/assets/packing-scale-math.js']);
  $('head').append(`<link id="ss-packing-style" rel="stylesheet" href="${assets.urls['/assets/packing-weight.css']}"><script id="ss-packing-module-map" type="importmap">${JSON.stringify({ imports: assets.imports })}</script><script id="ss-packing-script" type="module" src="${assets.urls['/assets/packing-weight.js']}"></script>`);
  protectToolLinks($, PACKING_ROUTE);
  await writeFileUtf8(path.join(root, 'tools/packing-weight/index.html'), serialize($));
  return { route: PACKING_ROUTE };
}
export async function finalizePackingDiscovery(root = process.cwd()) {
  const file = path.join(root, 'index.html'); const home = load((await fs.readFile(file, 'utf8')).trimEnd());
  home('#ss-home-packing-promo,#ss-home-packing-style').remove();
  home('#ss-home-directory').after(`<section id="ss-home-packing-promo" class="ss-home-band" aria-labelledby="ss-home-packing-title"><div><p class="ss-eyebrow">준비물 · 무게 배분</p><h2 id="ss-home-packing-title">가방을 나누면, 짐도 가벼워질까요?</h2><p>빈 가방과 물품을 합산하고, 개별 한도와 합산 한도를 따로 살펴보세요.</p><a class="ss-action" href="${PACKING_ROUTE}"><img src="/assets/icons/calculator.svg" width="18" height="18" alt="">짐 무게 배분기 열기</a></div><div class="ss-home-packing-sample"><p><strong>가상 예시 · A 6.20 kg + B 2.40 kg</strong></p><div class="sample-bar" aria-hidden="true"><span></span><span></span></div><p>합계 8.60 kg · 합산 한도 8 kg 가정 시 <strong>0.60 kg 초과</strong></p><p>가방 사이로 옮겨도 합계는 줄지 않습니다.</p></div></section>`);
  home('#ss-home-photo-style').before('<link id="ss-home-packing-style" rel="stylesheet" href="/assets/packing-weight.css">');
  home('#ss-home-packing-promo>div>p').eq(1).text('목록 합계와 포장 후 실측 무게를 비교하고, 개인 파일에 저장해 다음 준비를 이어가세요.');
  setRegionalReviewDate(home, PACKING_MODIFIED); await writeFileUtf8(file, serialize(home));
  const policyFile = path.join(root, 'privacy-policy/index.html'); const privacy = load((await fs.readFile(policyFile, 'utf8')).trimEnd());
  privacy('#packing-weight-privacy').remove();
  privacy('.ss-page').first().append('<section id="packing-weight-privacy"><h2>짐 무게 배분기 입력</h2><p>가방·물품의 이름, 무게, 수량과 한도는 이 페이지 메모리에서만 계산하며, 이 도구의 코드는 별도 API·페이지 주소·브라우저 저장소로 보내거나 저장하지 않습니다. 새로고침·페이지 닫기 시 초기화됩니다. 계산 코드가 준비되기 전과 자바스크립트가 꺼진 상태에서는 입력이 비활성화됩니다. 준비표 다운로드는 현재 입력과 미확인 조건을 담은 텍스트 파일, 개인 파일 저장은 입력값·가방 배정·포함 여부와 가상 예시 구분을 담은 복원용 JSON 파일을 내 기기에 생성합니다. 개인 파일 불러오기는 사용자가 직접 선택한 64KB 이하의 파일을 브라우저 안에서만 읽으며 서버로 업로드하지 않습니다. 내용을 미리 본 뒤 적용하기 전까지 현재 입력을 대체하지 않습니다. 저장한 파일은 암호화되지 않으므로 공개 공유하지 마세요. 인쇄와 파일의 보관·공유는 이용자가 관리합니다. 예약번호·여권·결제정보 등 개인정보를 입력하지 마세요. 일반 호스팅 접속·성능 정보는 이 방침의 외부 서비스 항목에 따릅니다.</p></section>');
  privacy('#packing-weight-privacy').append('<p>실측 무게도 사용자가 직접 입력한 값을 브라우저에서만 비교합니다. 저울이나 외부 기기와 연결하지 않습니다. 새 개인 파일에는 실측 입력 기록도 포함되며 복원한 기록은 새 측정이나 규정 확인으로 간주하지 않습니다. 기존 버전의 개인 파일은 실측 기록 없이 열립니다.</p>');
  setRegionalReviewDate(privacy, PACKING_MODIFIED); await writeFileUtf8(policyFile, serialize(privacy));
  const hubFile = path.join(root, 'guides/index.html'); const hub = load((await fs.readFile(hubFile, 'utf8')).trimEnd()); setRegionalReviewDate(hub, PACKING_MODIFIED); await writeFileUtf8(hubFile, serialize(hub));
  const mapFile = path.join(root, 'page-sitemap.xml'); const map = load(await fs.readFile(mapFile, 'utf8'), { xml: true });
  for (const route of ['/', '/guides/', '/privacy-policy/', PACKING_ROUTE]) {
    const item = map('url').filter((_, n) => map(n).find('loc').text() === origin + route);
    if (!item.length) map('urlset').append(`<url><loc>${origin + route}</loc><lastmod>${PACKING_MODIFIED}</lastmod></url>`);
    else if (item.length === 1) { if (!item.find('lastmod').length) item.append('<lastmod/>'); item.find('lastmod').text(PACKING_MODIFIED); }
    else throw new Error('Duplicate packing sitemap route');
  }
  await writeFileUtf8(mapFile, map.xml().trimEnd() + '\n');
  const indexFile = path.join(root, 'sitemap_index.xml'); const index = load(await fs.readFile(indexFile, 'utf8'), { xml: true });
  index('sitemap').filter((_, n) => index(n).find('loc').text() === origin + '/page-sitemap.xml').find('lastmod').text(PACKING_MODIFIED);
  await writeFileUtf8(indexFile, index.xml().trimEnd() + '\n');
  return { homePromotion: 1, inputPersistence: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await buildPackingWeight()));
