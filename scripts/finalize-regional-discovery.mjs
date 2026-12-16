import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { REGIONAL_DECISIONS, setRegionalReviewDate } from './finalize-regional-decisions.mjs';
import { ASIA_DECISIONS } from './finalize-tuyhoa-kodai-decisions.mjs';
import { BAN_LU_DECISIONS } from './finalize-banpong-lushan-decisions.mjs';
import { SM_DECISIONS } from './finalize-safi-mleiha-decisions.mjs';
import { REGION_LABELS } from './build-guide-hub.mjs';
import { escapeHtml, writeFileUtf8 } from './lib/static-site-utils.mjs';
export const REGIONAL_DISCOVERY_MODIFIED = '2026-12-14T22:43:12+09:00';
export const REGIONAL_DISCOVERY_ARTICLES = [...REGIONAL_DECISIONS, ...ASIA_DECISIONS, ...BAN_LU_DECISIONS, ...SM_DECISIONS];
export function regionalDirectoryUrl(region, id) {
  if (region && !REGION_LABELS[region]) throw new Error('Unknown regional directory scope');
  const query = new URLSearchParams({ type: 'guides', topic: 'regional' });
  if (region) query.set('region', region);
  return `/guides/?${query}#${id ? 'regional-guide-' + id : 'regional-guides'}`;
}
const serialize = $ => $.html().replace(/^[\t ]+$/gm, '').trimEnd() + '\n';
function stylesheet($) {
  $('#ss-regional-discovery-style').remove();
  $('head').append('<link id="ss-regional-discovery-style" rel="stylesheet" href="/assets/regional-discovery.css">');
}
export async function finalizeRegionalDiscovery(root = process.cwd()) {
  const homeFile = path.join(root, 'index.html'); const home = load((await fs.readFile(homeFile, 'utf8')).trimEnd());
  const hubFile = path.join(root, 'guides/index.html'); const hub = load((await fs.readFile(hubFile, 'utf8')).trimEnd());
  const band = home('#ss-home-regional-decisions'); const regions = home('.ss-region-list');
  if (band.length !== 1 || regions.length !== 1) throw new Error('Expected regional home sections');
  const oldBand = regions.closest('.ss-home-band');
  if (oldBand.attr('id') !== band.attr('id')) { band.children('ul').replaceWith(regions.remove()); oldBand.remove(); }
  band.children('h2').html('<span id="home-regions-title">지역별로 달라지는 방문·이동 판단</span>');
  home('#ss-home-regional-directory').remove();
  home('#ss-home-directory').append(`<p id="ss-home-regional-directory"><a href="${escapeHtml(regionalDirectoryUrl())}">지역별 자료 8개 모아보기</a></p>`);
  const regionalRows = hub('[data-guide-row][data-topic="regional"][data-type="guides"]');
  if (regionalRows.length !== REGIONAL_DISCOVERY_ARTICLES.length) throw new Error('Expected eight regional directory rows');
  hub('#regional-guides').removeAttr('id'); regionalRows.first().attr('id', 'regional-guides');
  for (const a of REGIONAL_DISCOVERY_ARTICLES) {
    const href = '/' + a.slug + '/';
    const homeLink = regions.find('a').filter((_, n) => home(n).attr('href') === href);
    if (homeLink.length !== 1) throw new Error(`Expected home regional choice: ${a.id}`);
    homeLink.closest('li').attr('id', `ss-home-${a.id}-decision`);
    const row = regionalRows.filter((_, n) => hub(n).find('h2 a').attr('href') === href);
    const region = row.attr('data-region'); if (row.length !== 1 || !REGION_LABELS[region]) throw new Error(`Expected directory scope: ${a.id}`);
    row.find('h2').attr('id', 'regional-guide-' + a.id);
    const file = path.join(root, a.slug, 'index.html'); const p = load((await fs.readFile(file, 'utf8')).trimEnd());
    const modified = p('meta[property="article:modified_time"]').attr('content');
    if (!modified || !Number.isFinite(Date.parse(modified)) || p(`#ss-${a.id}-source-review`).length !== 1) throw new Error(`Missing source provenance: ${a.id}`);
    row.find('.ss-directory-review').remove();
    row.children('div').last().append(`<p class="ss-directory-review"><time datetime="${escapeHtml(modified)}">본문 검토 ${modified.slice(0, 10).replaceAll('-', '.')}</time> · <a href="${escapeHtml(href + '#ss-' + a.id + '-source-review')}">근거·확인 범위</a></p>`);
    p('#ss-regional-return').remove();
    p('.ss-post-body').after(`<nav id="ss-regional-return" class="ss-regional-return" aria-label="지역 자료 탐색"><ul><li><a href="${escapeHtml(regionalDirectoryUrl(region, a.id))}">${escapeHtml(REGION_LABELS[region])} 자료</a></li><li><a href="${escapeHtml(regionalDirectoryUrl())}">지역 자료 전체</a></li></ul></nav>`);
    stylesheet(p); await writeFileUtf8(file, serialize(p));
  }
  for (const p of [home, hub]) { stylesheet(p); setRegionalReviewDate(p, REGIONAL_DISCOVERY_MODIFIED); }
  await writeFileUtf8(homeFile, serialize(home)); await writeFileUtf8(hubFile, serialize(hub));
  const mapFile = path.join(root, 'page-sitemap.xml'); const map = load(await fs.readFile(mapFile, 'utf8'), { xml: true });
  for (const url of ['https://shootsense.com/', 'https://shootsense.com/guides/']) {
    const item = map('url').filter((_, n) => map(n).find('loc').text() === url); if (item.length !== 1) throw new Error(`Expected discovery sitemap: ${url}`); item.find('lastmod').text(REGIONAL_DISCOVERY_MODIFIED);
  }
  await writeFileUtf8(mapFile, map.xml().trimEnd() + '\n');
  const indexFile = path.join(root, 'sitemap_index.xml'); const index = load(await fs.readFile(indexFile, 'utf8'), { xml: true });
  index('sitemap').filter((_, n) => index(n).find('loc').text() === 'https://shootsense.com/page-sitemap.xml').find('lastmod').text(REGIONAL_DISCOVERY_MODIFIED);
  await writeFileUtf8(indexFile, index.xml().trimEnd() + '\n');
  return { regionalArticles: 8, homeRegionalLists: 1, articleSourceReviewDatesChanged: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await finalizeRegionalDiscovery()));
