export const MAX_PACKING_FILE_BYTES = 65536;
export const PACKING_FILE_FORMAT = 'shootsense-packing-plan';
const fields = { bagA: 5, bagB: 5, limitA: 7, limitB: 7, combined: 7 };
const provenanceValues = ['manual', 'example', 'example-edited'];
function record(value, keys) {
  if (value === null || typeof value !== 'object' || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype || Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value, key)) || Object.keys(value).some(key => !keys.includes(key))) throw new Error('개인 준비 파일의 항목 형식이 올바르지 않습니다.');
}
function text(value, max) {
  if (typeof value !== 'string' || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) throw new Error('개인 준비 파일의 입력 길이 또는 문자 형식이 올바르지 않습니다.');
  return value;
}
export function normalizePackingInput(value) {
  record(value, [...Object.keys(fields), 'useB', 'items']);
  if (typeof value.useB !== 'boolean' || !Array.isArray(value.items) || value.items.length > 100) throw new Error('가방 사용 여부 또는 물품 목록이 올바르지 않습니다.');
  const data = Object.fromEntries(Object.entries(fields).map(([key, max]) => [key, text(value[key], max)]));
  data.useB = value.useB;
  data.items = value.items.map(item => {
    record(item, ['name', 'grams', 'quantity', 'bag', 'included']);
    if (!['a', 'b'].includes(item.bag) || typeof item.included !== 'boolean') throw new Error('물품의 가방 배정 또는 포함 여부가 올바르지 않습니다.');
    return { name: text(item.name, 80), grams: text(item.grams, 5), quantity: text(item.quantity, 2), bag: item.bag, included: item.included };
  });
  return data;
}
export function normalizePackingPlan(value) {
  const legacy = value?.version === 1;
  record(value, legacy ? ['format', 'version', 'provenance', 'input'] : ['format', 'version', 'provenance', 'input', 'measurements']);
  if (value.format !== PACKING_FILE_FORMAT || ![1, 2].includes(value.version) || !provenanceValues.includes(value.provenance)) throw new Error('지원하는 짐 무게 개인 준비 파일이 아닙니다.');
  const measurements = legacy ? { a: '', b: '' } : value.measurements;
  record(measurements, ['a', 'b']);
  return { format: PACKING_FILE_FORMAT, version: 2, provenance: value.provenance, input: normalizePackingInput(value.input), measurements: { a: text(measurements.a, 7), b: text(measurements.b, 7) } };
}
export function serializePackingPlan(input, provenance = 'manual', measurements = { a: '', b: '' }) {
  const data = normalizePackingPlan({ format: PACKING_FILE_FORMAT, version: 2, provenance, input, measurements });
  const value = JSON.stringify(data, null, 2) + '\n';
  if (new TextEncoder().encode(value).length > MAX_PACKING_FILE_BYTES) throw new Error('개인 준비 파일은 64KB 이하여야 합니다.');
  return value;
}
export function parsePackingPlan(value) {
  if (typeof value !== 'string' || new TextEncoder().encode(value).length > MAX_PACKING_FILE_BYTES) throw new Error('개인 준비 파일은 64KB 이하여야 합니다.');
  let data;
  try { data = JSON.parse(value.replace(/^\uFEFF/, '')); } catch { throw new Error('올바른 JSON 개인 준비 파일이 아닙니다.'); }
  return normalizePackingPlan(data);
}
