import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { escapeHtml as e, writeFileUtf8 } from './lib/static-site-utils.mjs';
import { setRegionalReviewDate } from './finalize-regional-decisions.mjs';

export const HOME_PHOTO_MODIFIED = '2026-12-14T23:15:00+09:00';
export const HOME_FEATURES = [
  { id: 'civita', slug: '이탈리아-치비타-디-반뇨레조-근처-마을', label: '이탈리아 · 치비타', title: '다리 안에서 잘까요, 밖에서 잘까요?', text: '숙박 위치·짐 이동·돌아오는 교통편을 함께 비교합니다.' },
  { id: 'ganh-da-dia-coast', slug: '여행자보다-주민이-더-많았던-투이호아의-분위기', label: '베트남 · 투이호아와 푸옌 해안', title: '도착한 날, 해안까지 다녀올 수 있을까요?', text: '시내 도착과 간다디아 왕복을 나눠 검토합니다.' },
  { id: 'arta', slug: '관광객이-적어-현지의-속도를-느낀-아르타', label: '그리스 · 아르타', title: '박물관 관람과 귀환편, 무엇부터 정할까요?', text: '관람 조건과 이동 자료의 확인 범위를 구분합니다.' }
];
const serialize = $ => $.html().replace(/^[\t ]+$/gm, '').trimEnd() + '\n';
function image(photo, hero = false) {
  const variant = photo.variants.find(v => v.width === (hero ? 1024 : 640));
  const sizes = hero ? '(max-width: 720px) calc(100vw - 40px), (max-width: 1180px) calc(100vw - 80px), 1032px' : '(max-width: 640px) calc(100vw - 40px), (max-width: 1180px) calc((100vw - 124px) / 3), 329px';
  return `<img src="${e(variant.src)}" srcset="${photo.variants.map(v => `${e(v.src)} ${v.width}w`).join(', ')}" sizes="${sizes}" width="${variant.width}" height="${variant.height}" alt="${e(photo.alt)}" loading="${hero ? 'eager' : 'lazy'}" decoding="async"${hero ? ' fetchpriority="high"' : ''}>`;
}
export async function finalizeHomePhotography(root = process.cwd()) {
  const photos = JSON.parse(await fs.readFile(path.join(root, 'assets/home-photos/credits.json'), 'utf8')).photos;
  const hero = photos.find(p => p.id === 'tokyo-panorama');
  if (photos.length !== 4 || !hero || HOME_FEATURES.some(f => !photos.find(p => p.id === f.id))) throw new Error('Expected four attributed location photos');
  const file = path.join(root, 'index.html'); const $ = load((await fs.readFile(file, 'utf8')).trimEnd());
  if ($('.ss-home-intro').length !== 1) throw new Error('Expected home introduction');
  $('#ss-home-featured, #ss-home-photo-credits, #ss-home-photo-style').remove();
  $('.ss-home-intro').html(`<div class="ss-home-hero">${image(hero, true)}<div class="ss-home-hero-copy"><p class="ss-eyebrow">혼자 여행의 예약·이동 준비</p><h1>여행정보엑스퍼트</h1><p class="ss-lead">가고 싶은 곳에서, 갈 수 있는 일정으로.<br>공개 자료와 가상 계산으로 준비합니다.</p></div></div><p class="ss-home-photo-caption">${e(hero.place)} · ${e(hero.year)}년 사진 · <a href="#ss-photo-${hero.id}">사진 출처</a></p>`);
  $('.ss-home-hero-copy').append('<a class="ss-home-hero-tool" href="/tools/packing-weight/"><img src="/assets/icons/calculator.svg" alt="" width="18" height="18">짐 무게 계산하기<img src="/assets/icons/arrow-right.svg" alt="" width="18" height="18"></a>');
  $('.ss-home-intro').after(`<section id="ss-home-featured" class="ss-home-band" aria-labelledby="ss-home-featured-title"><div class="ss-home-featured-head"><h2 id="ss-home-featured-title">풍경 다음에, 확인할 것들</h2><p>장소별 숙소·도착·귀환 판단</p></div><div class="ss-home-photo-grid">${HOME_FEATURES.map(f => {
    const photo = photos.find(p => p.id === f.id);
    return `<article class="ss-home-photo-story"><a class="ss-home-story-link" href="/${e(f.slug)}/">${image(photo)}<p class="ss-home-story-place">${e(f.label)}</p><h3>${e(f.title)}</h3></a><p class="ss-home-story-text">${e(f.text)}</p><p class="ss-home-photo-caption">${e(photo.place)} · ${e(photo.year)}년 사진 · <a href="#ss-photo-${e(photo.id)}">출처</a></p></article>`;
  }).join('')}</div><p id="ss-home-method">공식 자료의 적용일과 확인 범위, 가상 계산과 미확인 조건을 구분합니다. 현장 방문 후기나 실시간 예약·운행 확인 서비스는 아닙니다. 도착·출발 도구는 일본 현지 시각 기준입니다.</p></section>`);
  $('.ss-home-featured-head>p').html('<a href="/tools/destination-compare/?places=civita%2Ctuyhoa%2Carta">세 여행지 준비 조건 비교</a>');
  $('.ss-home').append(`<section id="ss-home-photo-credits" aria-labelledby="ss-home-photo-credits-title"><h2 id="ss-home-photo-credits-title">사진 출처와 이용조건</h2><p>장소를 소개하기 위한 외부 저작자의 사진입니다. 운영자의 직접 촬영·방문 기록이 아니며, 촬영 당시의 모습은 현재 운영·시설·안전 상태를 보증하지 않습니다.</p><ul>${photos.map(p => `<li id="ss-photo-${e(p.id)}"><strong>${e(p.place)} · ${e(p.year)}년</strong><br><a href="${e(p.sourcePage)}">${e(p.author)} · 원본 파일과 저작자</a> · <a href="${e(p.licenseUrl)}">${e(p.license)}</a><p>원본 비율로 축소·WebP 변환했으며 화면 비율에 따라 일부가 잘려 보입니다. 생성형 이미지 합성은 하지 않았습니다.${p.license === 'CC BY-SA 4.0' ? ' 이 사진의 변환본에도 CC BY-SA 4.0을 적용합니다.' : ''}</p></li>`).join('')}</ul></section>`);
  $('head').append('<link id="ss-home-photo-style" rel="stylesheet" href="/assets/home-photography.css">');
  const large = hero.variants.at(-1); const url = 'https://shootsense.com' + large.src;
  $('meta[property="og:image"], meta[property="og:image:secure_url"], meta[name="twitter:image"]').attr('content', url);
  $('meta[property="og:image:width"]').attr('content', String(large.width));
  $('meta[property="og:image:height"]').attr('content', String(large.height));
  $('meta[property="og:image:alt"]').attr('content', hero.alt + ' · ' + hero.author + ' · ' + hero.license);
  const priorModified = $('meta[property="og:updated_time"]').attr('content');
  const modified = Date.parse(priorModified) > Date.parse(HOME_PHOTO_MODIFIED) ? priorModified : HOME_PHOTO_MODIFIED;
  setRegionalReviewDate($, modified);
  await writeFileUtf8(file, serialize($));
  for (const name of ['page-sitemap.xml', 'sitemap_index.xml']) {
    const f = path.join(root, name); const map = load(await fs.readFile(f, 'utf8'), { xml: true });
    const selector = name === 'page-sitemap.xml' ? 'url' : 'sitemap';
    const loc = name === 'page-sitemap.xml' ? 'https://shootsense.com/' : 'https://shootsense.com/page-sitemap.xml';
    const item = map(selector).filter((_, n) => map(n).find('loc').text() === loc);
    if (item.length !== 1) throw new Error('Missing home sitemap entry');
    item.find('lastmod').text(modified); await writeFileUtf8(f, map.xml().trimEnd() + '\n');
  }
  return { homePhotos: 4, featuredArticles: 3, modified };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await finalizeHomePhotography()));
