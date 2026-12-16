export const DESTINATION_ROUTE = '/tools/destination-compare/';
export const DESTINATION_IDS = ['civita', 'tuyhoa', 'arta'];
export const COMPARE_CRITERIA = ['도착·접근', '숙박 판단', '귀환 연결', '예약 전 확인'];
export function normalizeDestinationSelection(values) {
  if (!Array.isArray(values)) return [];
  return DESTINATION_IDS.filter(id => values.includes(id));
}
export function readDestinationSelection(search) {
  const value = new URLSearchParams(search).get('places') || '';
  return normalizeDestinationSelection(value.slice(0, 128).split(','));
}
export function destinationSelectionUrl(values) {
  const ids = normalizeDestinationSelection(values); const url = new URL(DESTINATION_ROUTE, 'https://shootsense.com');
  if (ids.length) url.searchParams.set('places', ids.join(','));
  return url;
}
export function destinationComparisonText(records, values) {
  const ids = normalizeDestinationSelection(values);
  if (ids.length < 2) throw new Error('비교할 여행지를 2개 이상 선택하세요.');
  const selected = ids.map(id => records.find(record => record.id === id));
  if (selected.some(record => !record || record.criteria.length !== COMPARE_CRITERIA.length)) throw new Error('비교 자료를 확인할 수 없습니다.');
  return ['여행정보엑스퍼트 · 여행지 준비 조건 비교', destinationSelectionUrl(ids).href, '', ...COMPARE_CRITERIA.flatMap((label, index) => [label, ...selected.map(record => `${record.name}: ${record.criteria[index].text}\n${record.articleUrl}#${record.criteria[index].anchor}`), '']), '자료와 미확인 조건', ...selected.flatMap(record => [record.name + ' · 원문 자료 검토 ' + record.reviewedAt.slice(0, 10), record.scope, record.articleUrl + '#ss-' + record.id + '-source-review', '']), '방문 후기·실시간 예약 확인·안전 판정이나 추천 순위가 아닙니다. 실제 날짜·왕복편·업체 답변과 현지 공지를 따로 확인하세요.', ''].join('\n');
}
