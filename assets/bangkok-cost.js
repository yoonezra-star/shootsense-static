export const BANGKOK_COST_MODIFIED = '2026-12-13T23:22:00+09:00';
export const BANGKOK_RAIL_FARE = 45;
export const BANGKOK_TAXI_SURCHARGE = 50;
export const BANGKOK_FARE_SOURCE = 'https://www.ana.co.jp/en/jp/guide/prepare/airport-guide/international/bkk.html?tabitem=asw-tab__item-box-2';
export const baht = value => value === null ? '미확정' : `${value.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}바트`;
function amount(value) {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  const text = String(value).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text) || Number(text) > 100000) throw new Error('금액은 0~100,000바트, 소수 둘째 자리까지 입력하세요. 모르면 비워 두세요.');
  const [whole, fraction = ''] = text.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
function sum(...values) { return values.some(v => v === null) ? null : values.reduce((a, b) => a + b, 0) / 100; }
export function compareBangkok(input = {}) {
  const people = input.people === undefined || input.people === null || String(input.people).trim() === '' ? null : Number(input.people);
  if (people !== null && (!/^[1-4]$/.test(String(input.people)) || !Number.isInteger(people))) throw new Error('같은 차량을 나눠 탈 성인 인원은 1~4명으로 입력하세요. 적재·승차 가능은 별도 확인입니다.');
  const totals = {
    rail: sum(people === null ? null : people * BANGKOK_RAIL_FARE * 100, amount(input.railExtra)),
    taxi: sum(amount(input.taxiMeter), BANGKOK_TAXI_SURCHARGE * 100, amount(input.taxiToll), amount(input.taxiOther)),
    grab: sum(amount(input.grabQuote), amount(input.grabExtra))
  };
  const options = Object.entries(totals).map(([id, total]) => {
    const status = input[id + 'Status'] ?? 'unknown';
    if (!['unknown', 'checked', 'excluded'].includes(status)) throw new Error('이용 조건을 다시 선택하세요.');
    return { id, total, status };
  });
  const candidates = options.filter(o => o.status === 'checked');
  const resolved = people !== null && options.every(o => o.status === 'excluded' || o.status === 'checked' && o.total !== null);
  const comparable = resolved && candidates.length >= 2;
  const min = comparable ? Math.min(...candidates.map(o => o.total)) : null;
  return { people, options, comparable, candidates: candidates.length, winners: comparable ? candidates.filter(o => o.total === min).map(o => o.id) : [] };
}
