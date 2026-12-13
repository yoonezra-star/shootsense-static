export const EVIDENCE_DATE = '2026-12-13';
export const EVIDENCE_MODIFIED = '2026-12-13T22:56:00+09:00';
export const TOKYO_COUNTERS = [
  { id: 'yaesu', name: '야에스 남쪽', gate: '개찰구 밖', open: '09:30', close: '20:00' },
  { id: 'gransta', name: 'GRANSTA 지하 북쪽', gate: '개찰구 안', open: '09:30', close: '20:00' },
  { id: 'shinkansen', name: '신칸센 남쪽 환승구 앞', gate: '개찰구 안', open: '09:00', close: '21:00' },
  { id: 'marunouchi', name: '마루노우치 중앙 남북통로', gate: '개찰구 안', open: '10:00', close: '20:00' }
];
export const EVIDENCE_SOURCES = {
  tax: 'https://www.tax.metro.tokyo.lg.jp/kazei/leisure/shuk/shukuhakusha',
  taxQa: 'https://www.tax.metro.tokyo.lg.jp/kazei/leisure/shuk/jigyousha/qa',
  reform: 'https://www.my.metro.tokyo.lg.jp/w/008-20260630-260454292',
  bags: 'https://www.jrbutsuryu.jregroup.ne.jp/business/baggage.html',
  room: 'https://www.toyoko-inn.com/eng/support/',
  hotelBags: 'https://www.superhoteljapan.com/en/faq01.html'
};
export function integer(value, label, min = 0, max = 1000000) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const text = String(value).trim();
  if (!/^\d+$/.test(text) || Number(text) < min || Number(text) > max) throw new Error(`${label}: ${min}~${max} 범위의 정수로 입력하세요.`);
  return Number(text);
}
function date(value) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('숙박일을 확인하세요.');
  const day = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(day.valueOf()) || day.toISOString().slice(0, 10) !== value || value < '2026-01-01' || value > '2027-12-31') throw new Error('2026~2027년의 실제 달력 날짜를 입력하세요. 그 이후 제도는 이 계산 범위 밖입니다.');
  return day;
}
export function nightTax(day, basis) {
  date(day);
  const amount = integer(basis, '1인 1박 과세 기초');
  if (!day || amount === null) return null;
  if (day < '2027-04-01') return amount < 10000 ? 0 : amount < 15000 ? 100 : 200;
  return amount < 13000 ? 0 : Math.floor(amount / 100) * 3;
}
export function twoNightTax(input = {}) {
  const first = date(input.checkin);
  const amounts = [integer(input.first, '첫째 날 과세 기초'), integer(input.second, '둘째 날 과세 기초')];
  const dates = first ? [input.checkin, new Date(first.valueOf() + 86400000).toISOString().slice(0, 10)] : [null, null];
  if (dates[1]) date(dates[1]);
  const nights = dates.map((day, i) => ({ day, basis: amounts[i], tax: day ? nightTax(day, amounts[i]) : null }));
  return { nights, total: nights.every(n => n.tax !== null) ? nights.reduce((sum, n) => sum + n.tax, 0) : null };
}
function minutes(value) {
  if (!value) return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new Error('일본 현지 시각을 00:00~23:59로 입력하세요.');
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
}
export function storageEstimate(input = {}) {
  const size = integer(input.size, '가방 한 개의 세 변 합', 1, 1000);
  const count = integer(input.count, '같은 크기 가방 수', 1, 20);
  const pickup = minutes(input.pickup);
  const fee = size === null ? null : size <= 100 ? 500 : size <= 200 ? 1000 : 2000;
  return { size, count, fee, total: fee !== null && count !== null ? fee * count : null,
    counters: TOKYO_COUNTERS.map(counter => ({ ...counter, clock: pickup === null ? 'unknown' : pickup < minutes(counter.open) || pickup >= minutes(counter.close) ? 'outside' : 'within' })) };
}
