import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { writeFileUtf8, escapeHtml } from './lib/static-site-utils.mjs';
import { protectToolLinks } from './preserve-tool-navigation.mjs';
import { NARITA_MODIFIED, NARITA_ROUTE, NARITA_CONTENT, NARITA_HOME, NARITA_DESCRIPTION } from './narita-evidence-content.mjs';

const origin = 'https://shootsense.com';
const serialize = $ => $.html().replace(/^[\t ]+$/gm, '').trimEnd() + '\n';
function date($, description) {
  $('meta[property="og:updated_time"], meta[property="article:modified_time"]').attr('content', NARITA_MODIFIED);
  if (description) $('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]').attr('content', description);
  $('script.rank-math-schema').each((_, script) => {
    const graph = JSON.parse($(script).text());
    for (const node of graph['@graph'] || [graph]) {
      if (node.dateModified) node.dateModified = NARITA_MODIFIED;
      if (description && node.description) node.description = description;
    }
    $(script).text(JSON.stringify(graph));
  });
}
function style($) {
  $('#ss-narita-style').remove();
  $('head').append('<link id="ss-narita-style" rel="stylesheet" href="/assets/narita-evidence.css">');
}
export async function finalizeNaritaEvidence(root = process.cwd()) {
  const articleFile = path.join(root, NARITA_ROUTE, 'index.html');
  const article = load((await fs.readFile(articleFile, 'utf8')).trimEnd());
  if (article('.ss-research > .ss-toc').length !== 1) throw new Error('Expected one analysis TOC');
  article('#narita-evidence, #ss-narita-script').remove();
  article('.ss-research > .ss-toc').after(NARITA_CONTENT);
  article('.ss-toc ol').html(article('.ss-research h2').toArray().map(node => `<li><a href="#${escapeHtml(article(node).attr('id'))}">${escapeHtml(article(node).text())}</a></li>`).join(''));
  article('.ss-research-header > p').eq(1).html('발행 2026-11-24 · 교통 운임 대조 2026-12-13 · 숙소 규정 대조 2026-11-24 · 작성 <a href="/author/">여행엑스퍼트(필명)</a>');
  article('.ss-research-header > p').last().text(NARITA_DESCRIPTION);
  article('head').append('<script id="ss-narita-script" type="module" src="/assets/narita-compare.js"></script>');
  style(article); date(article, NARITA_DESCRIPTION);
  await writeFileUtf8(articleFile, serialize(article));

  const homeFile = path.join(root, 'index.html');
  const home = load((await fs.readFile(homeFile, 'utf8')).trimEnd());
  home('#ss-home-narita').remove();
  home('[aria-labelledby="home-guides-title"]').after(NARITA_HOME);
  style(home); date(home);
  await writeFileUtf8(homeFile, serialize(home));

  const arrivalFile = path.join(root, 'tools/arrival-check/index.html');
  const arrival = load((await fs.readFile(arrivalFile, 'utf8')).trimEnd());
  arrival('#ss-arrival-fares').remove();
  arrival('#arrival-form').before(`<p id="ss-arrival-fares"><a href="${NARITA_ROUTE}#narita-fares-title">나리타→도쿄역 공식 운임과 짐 조건 비교</a> · 이용할 수단을 정한 뒤 아래에 해당 편의 날짜·시각을 입력합니다.</p>`);
  protectToolLinks(arrival, '/tools/arrival-check/'); date(arrival);
  await writeFileUtf8(arrivalFile, serialize(arrival));

  const privacyFile = path.join(root, 'privacy-policy/index.html');
  const privacy = load((await fs.readFile(privacyFile, 'utf8')).trimEnd());
  privacy('#narita-input-privacy').remove();
  privacy('.ss-page').first().append('<section id="narita-input-privacy"><h2>나리타→도쿄역 비용 비교 입력</h2><p>운임 구분·추가 비용·짐·이용 조건은 현재 탭의 메모리에서만 계산합니다. 이 기능은 입력값을 주소, 브라우저 저장소나 별도 API로 전송·저장하지 않습니다. 비교표 내려받기는 현재 입력과 결과가 담긴 텍스트 파일을 기기에 만들며 보관·공유는 이용자가 관리합니다. 자바스크립트 연결 전에는 입력을 비활성으로 유지합니다. 예약번호·개인 식별정보는 입력받지 않습니다. 일반 접속 정보에 대한 호스팅 서비스 처리는 이 방침의 외부 서비스 항목을 따릅니다.</p></section>');
  date(privacy);
  await writeFileUtf8(privacyFile, serialize(privacy));

  const hubFile = path.join(root, 'guides/index.html');
  const hub = load((await fs.readFile(hubFile, 'utf8')).trimEnd());
  date(hub);
  await writeFileUtf8(hubFile, serialize(hub));
  const routes = [NARITA_ROUTE, '/', '/tools/arrival-check/', '/privacy-policy/', '/guides/'];
  const mapFile = path.join(root, 'page-sitemap.xml');
  const map = load(await fs.readFile(mapFile, 'utf8'), { xml: true });
  for (const route of routes) {
    const entry = map('url').filter((_, node) => map(node).find('loc').text() === origin + route);
    if (entry.length !== 1) throw new Error(`Expected one sitemap entry: ${route}`);
    entry.find('lastmod').text(NARITA_MODIFIED);
  }
  await writeFileUtf8(mapFile, map.xml().trimEnd() + '\n');
  const indexFile = path.join(root, 'sitemap_index.xml');
  const index = load(await fs.readFile(indexFile, 'utf8'), { xml: true });
  index('sitemap').filter((_, node) => index(node).find('loc').text() === origin + '/page-sitemap.xml').find('lastmod').text(NARITA_MODIFIED);
  await writeFileUtf8(indexFile, index.xml().trimEnd() + '\n');
  return { updatedPages: routes, newUrls: 0, dataChecked: '2026-12-13', liveAvailability: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await finalizeNaritaEvidence()));
