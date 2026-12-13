export const NARITA_DATA = Object.freeze({
  checked: '2026-12-13', currency: 'JPY', adult: true, direction: '나리타공항 → 도쿄역',
  busNormal: 1500, busLate: 3000, rail: 3140,
  busSource: 'https://tyo-nrt.com/en/flow',
  baggageSource: 'https://tyo-nrt.com/faq',
  railSource: 'https://www.jreast.co.jp/en/multi/nex/tickets/'
});
export const yen = value => `${value.toLocaleString('ko-KR')}엔`;

function cost(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const text = String(value).trim();
  if (!/^\d+$/.test(text) || Number(text) > 1000000) throw new Error('추가 비용은 0~1,000,000엔의 정수로 입력하세요. 모르면 비워 두세요.');
  return Number(text);
}
function choice(value, allowed) {
  const selected = value ?? 'unknown';
  if (!allowed.includes(selected)) throw new Error('선택 조건을 다시 확인하세요.');
  return selected;
}
export function compareNarita(input = {}) {
  const category = choice(input.category, ['unknown', 'normal', 'late']);
  const baggage = choice(input.baggage, ['unknown', 'meets', 'outside']);
  const busStatus = choice(input.busStatus, ['unknown', 'checked', 'unavailable']);
  const railStatus = choice(input.railStatus, ['unknown', 'checked', 'unavailable']);
  const busExtra = cost(input.busExtra), railExtra = cost(input.railExtra);
  const busFare = category === 'normal' ? NARITA_DATA.busNormal : category === 'late' ? NARITA_DATA.busLate : null;
  const bus = { fare: busFare, extra: busExtra, total: busFare !== null && busExtra !== null ? busFare + busExtra : null,
    status: baggage === 'outside' || busStatus === 'unavailable' ? 'excluded' : baggage === 'meets' && busStatus === 'checked' ? 'candidate' : 'unknown' };
  const rail = { fare: NARITA_DATA.rail, extra: railExtra, total: railExtra === null ? null : NARITA_DATA.rail + railExtra,
    status: railStatus === 'unavailable' ? 'excluded' : railStatus === 'checked' ? 'candidate' : 'unknown' };
  const allCostsKnown = bus.total !== null && rail.total !== null;
  const costsDifference = allCostsKnown ? Math.abs(bus.total - rail.total) : null;
  const cheaper = allCostsKnown ? bus.total === rail.total ? 'equal' : bus.total < rail.total ? 'bus' : 'rail' : null;
  const bothCandidates = bus.status === 'candidate' && rail.status === 'candidate';
  return { category, baggage, bus, rail, allCostsKnown, costsDifference, cheaper,
    comparable: bothCandidates && allCostsKnown,
    breakEvenExtraDifference: busFare === null ? null : NARITA_DATA.rail - busFare };
}
