import { NARITA_DATA, yen } from '../assets/narita-fares.js';

export const NARITA_MODIFIED = '2026-12-13T20:36:00+09:00';
export const NARITA_ROUTE = '/analysis/tokyo-late-checkin/';
export const NARITA_TITLE = '나리타→도쿄역 이동비와 자정 체크인: 운임·짐·예약 날짜';
export const NARITA_DESCRIPTION = '나리타→도쿄역 성인 편도 공식 운임을 비교하고, 숙소까지 추가 비용의 역전 경계를 계산합니다. 짐·운행 조건과 자정 체크인 날짜를 함께 구분합니다.';
const select = (name, label, options) => `<label for="narita-${name}"><span>${label}</span><select id="narita-${name}" name="${name}" disabled>${options.map(([value, text]) => `<option value="${value}">${text}</option>`).join('')}</select></label>`;
const extra = (name, label) => `<label for="narita-${name}"><span>${label}</span><input id="narita-${name}" name="${name}" type="number" min="0" max="1000000" step="1" inputmode="numeric" placeholder="미확인" disabled><small>도쿄역 도착 뒤 같은 숙소까지의 추가 지출. 없음이 확인됐으면 0엔.</small></label>`;
const availability = [['unknown', '미확인'], ['checked', '여행일·승차 조건을 직접 대조함'], ['unavailable', '이용 불가']];
export const NARITA_CONTENT = `<section id="narita-evidence" class="ss-narita" aria-labelledby="narita-fares-title">
<p class="ss-eyebrow">공식 운임 기반 비교 · ${NARITA_DATA.checked}</p>
<h2 id="narita-fares-title">나리타→도쿄역, 1,640엔 차이가 끝이 아닙니다</h2>
<p>도쿄역까지의 표값만 고르면 숙소 문 앞까지의 비용을 놓칠 수 있습니다. <strong>일반 버스와 N’EX의 차이는 1,640엔, 심야·이른 아침 버스와의 차이는 140엔</strong>입니다. 뒤 구간에서 추가 지출이 발생하면 이 차이가 사라집니다. 아래는 성인 1인·편도·엔화 기준이며 패스·왕복 할인·아동·다른 도쿄 도착역은 제외합니다.</p>
<figure class="wp-block-table ss-narita-table"><table><caption>같은 도쿄역 권역까지의 게시 운임 · 실시간 판매가 조회 아님</caption><thead><tr><th scope="col">수단</th><th scope="col">편도 운임</th><th scope="col">가격표 밖에서 볼 것</th></tr></thead><tbody>
<tr><th scope="row">TYO-NRT 일반 버스</th><td>${yen(NARITA_DATA.busNormal)}</td><td>탑승 편의 운임 구분·짐·승차 조건</td></tr>
<tr><th scope="row">TYO-NRT 심야·이른 아침</th><td>${yen(NARITA_DATA.busLate)}</td><td>시계만 보고 적용하지 말고 해당 편 안내 대조</td></tr>
<tr><th scope="row">N’EX 보통차</th><td>${yen(NARITA_DATA.rail)}</td><td>보통 운임+특급요금 기준. 표 종류·좌석 대조</td></tr></tbody></table></figure>
<p class="ss-narita-citation">운임 근거: <a href="${NARITA_DATA.busSource}">TYO-NRT 승차·운임 안내</a> · <a href="${NARITA_DATA.railSource}">JR동일본 N’EX 승차권 안내</a>. JR 페이지의 원문 갱신일은 2026-03-14, 이 비교의 열람·대조일은 2026-12-13입니다.</p>
<h3>같은 ‘도쿄역’이어도 숙소까지 같은 길은 아닙니다</h3>
<p>버스 하차 지점과 철도 승강장은 같은 출발점이 아닙니다. 숙소가 정해졌다면 각 하차 위치에서 <strong>동일한 숙소 접수처</strong>까지를 따로 비교해야 합니다. 도쿄역을 경유하지 않는 편이 맞는 목적지라면 이 두 수단 비교를 그대로 확장하지 마세요. 스카이라이너·일반 철도·다른 버스를 모두 포함한 최저가 검색은 아닙니다.</p>
<h3>추가 지출이 얼마면 선택이 뒤집힐까요?</h3>
<p>총비용은 <strong>공항 구간 운임 + 도쿄역 도착 뒤 추가 비용</strong>입니다. 일반 버스 쪽의 추가 비용이 철도 쪽보다 정확히 1,640엔 많아지면 두 합계가 같고, 더 많아지면 철도가 적어집니다. 심야 요금에서는 그 경계가 140엔입니다. 공통 비용을 한쪽에만 넣거나 대기 시간을 임의로 엔화로 환산하지 않습니다.</p>
<ol class="ss-narita-examples"><li><strong>추가 비용이 양쪽 0엔:</strong> 일반 버스 1,500엔 / 철도 3,140엔 → 버스가 1,640엔 적음.</li><li><strong>버스 뒤 추가 2,000엔, 철도 뒤 0엔 가정:</strong> 3,500엔 / 3,140엔 → 철도가 360엔 적음.</li><li><strong>심야 버스 뒤 추가 200엔, 철도 뒤 0엔 가정:</strong> 3,200엔 / 3,140엔 → 철도가 60엔 적음.</li></ol>
<p>추가 2,000엔·200엔은 계산 설명용 가정이며 택시·지하철 견적이 아닙니다. 세 사례 모두 해당 시간에 두 수단을 탈 수 있다는 뜻은 아닙니다.</p>
<h2 id="narita-conditions">싼 표를 비교에서 빼야 하는 경우</h2>
<p>TYO-NRT FAQ는 트렁크 보관을 원칙적으로 1인당 여행가방 1개 정도로 안내하고, 골프백·자전거·스키·스노보드·서프보드·대형 악기·상자 등은 취급 제외 대상으로 명시합니다. 가방 2개나 특수 짐이 있다면 추가 표를 사면 된다고 가정하지 말고 운영자에게 가능 여부를 먼저 물어보세요. 만석인 편에는 탑승할 수 없습니다. <a href="${NARITA_DATA.baggageSource}">짐·만석·승차권 FAQ 원문</a></p>
<p>공항 출발 버스는 터미널 카운터에서 이용 편을 지정한 표를 받는 절차가 안내되어 있습니다. 마지막 버스는 정류장에서 현금·교통 IC로 결제하며 신용카드를 받지 않는 예외가 있습니다. 날짜·터미널별 승차 위치는 <a href="https://tyo-nrt.com/en/busstop">운영자 승차 위치 안내</a>와 현장 표지를 함께 대조하세요. 역방향인 도쿄→공항 승차 절차와 섞지 않습니다. <a href="${NARITA_DATA.busSource}">공항 출발 절차 원문</a></p>
<p>N’EX는 지정석 표 외에 좌석 미지정 방식도 안내합니다. 좌석이 없는 경우 데크 이용이 될 수 있으므로 3,140엔을 냈다는 사실만으로 앉아서 이동한다고 단정하지 않습니다. <a href="${NARITA_DATA.railSource}">표 종류·좌석 안내</a></p>
<h2 id="narita-calculator">내 숙소까지 비용 비교</h2>
<p>운임은 위 공식 게시값을 사용합니다. 아래 이용 조건은 본인이 대조한 내용이며 이 사이트가 조회하거나 예약한 결과가 아닙니다.</p>
<noscript><p>계산 입력은 자바스크립트가 켜진 경우에 활성화됩니다. 위 운임표·역전 경계·계산 사례는 자바스크립트 없이도 읽을 수 있습니다.</p></noscript>
<form id="narita-form" novalidate><fieldset><legend>버스 조건</legend><div class="ss-narita-fields">
${select('category', '이용할 버스 편의 운임 구분', [['unknown', '미확인'], ['normal', '일반 · 1,500엔'], ['late', '심야·이른 아침 · 3,000엔']])}
${select('baggage', '버스의 짐 조건', [['unknown', '미확인'], ['meets', '내 짐이 허용 조건에 맞음'], ['outside', '허용 조건에 맞지 않음']])}
${select('busStatus', '버스 운행·승차 조건', availability)}${extra('busExtra', '버스 도착 뒤 추가 비용 (엔)')}
</div></fieldset><fieldset><legend>철도 조건</legend><div class="ss-narita-fields">${select('railStatus', 'N’EX 운행·좌석·짐 조건', availability)}${extra('railExtra', '철도 도착 뒤 추가 비용 (엔)')}</div></fieldset>
<div class="ss-narita-actions"><button type="submit" disabled>비용 비교</button><button type="reset" disabled>초기화</button></div><p id="narita-error" role="alert"></p></form>
<section id="narita-result" class="ss-narita-result" aria-labelledby="narita-result-title" aria-live="polite" hidden><h3 id="narita-result-title">입력 조건의 비교</h3><dl><div><dt>TYO-NRT 버스</dt><dd><strong id="narita-bus-total"></strong><span id="narita-bus-status"></span></dd></div><div><dt>N’EX 보통차</dt><dd><strong id="narita-rail-total"></strong><span id="narita-rail-status"></span></dd></div></dl><p id="narita-conclusion"></p><p id="narita-boundary"></p><button id="narita-download" type="button">비교표 내려받기</button></section>
<p class="ss-narita-citation">입력은 이 탭 안에서만 계산하며 주소·브라우저 저장소·별도 API로 보내지 않습니다. 파일에는 현재 입력과 결과가 들어갑니다. <a href="/privacy-policy/#narita-input-privacy">입력 처리</a></p>
<h3>비용 다음에는 호텔 도착 날짜를 대조하세요</h3>
<p>요금이 비슷해도 입국·수하물·발권 대기가 길어지면 같은 편을 탈 수 없습니다. 출발 편을 특정한 뒤 <a href="/tools/arrival-check/">도착·체크인 검토기</a>에서 공항 절차와 숙소 접수처까지 시간을 나누세요. 표값 차이로 막차 연결이나 호텔 마감 통과를 계산할 수는 없습니다. 아래 숙소 규정 부분은 2026-11-24 대조 기록이며, 이번 교통 운임 검토로 숙소 규정까지 새로 확인한 것은 아닙니다.</p>
</section>`;

export const NARITA_HOME = `<section id="ss-home-narita" class="ss-home-band ss-narita-home" aria-labelledby="home-narita-title"><p class="ss-eyebrow">공식 운임으로 보는 일본 도착일</p><h2 id="home-narita-title">나리타→도쿄역, 싼 표가 끝까지 쌀까요?</h2><p>일반 버스 1,500엔과 N’EX 보통차 3,140엔. 숙소까지 뒤 구간의 비용과 짐 조건을 더해 선택이 바뀌는 경계를 계산합니다.</p><dl><div><dt>일반 버스와의 차이</dt><dd>1,640엔</dd></div><div><dt>심야·이른 아침 버스와의 차이</dt><dd>140엔</dd></div></dl><p><a href="${NARITA_ROUTE}#narita-fares-title">운임 근거·짐 조건·내 비용 비교 보기 <span aria-hidden="true">→</span></a></p><p class="ss-narita-citation">2026-12-13 공식 게시 운임 대조 · 성인 1인 편도 · 운행·좌석 실시간 조회 아님</p></section>`;
