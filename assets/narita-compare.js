import { compareNarita, NARITA_DATA, yen } from './narita-fares.js';

const form = document.querySelector('#narita-form');
const names = { bus: 'TYO-NRT 버스', rail: 'N’EX 보통차' };
const statusText = { excluded: '비교 후보에서 제외', unknown: '이용 조건 미확인', candidate: '본인이 조건을 대조한 후보' };
function render() {
  const output = document.querySelector('#narita-result');
  try {
    const values = Object.fromEntries(new FormData(form));
    const result = compareNarita(values);
    document.querySelector('#narita-error').textContent = '';
    for (const key of ['bus', 'rail']) {
      const item = result[key];
      document.querySelector(`#narita-${key}-total`).textContent = item.total === null ? '합계 미확정' : yen(item.total);
      document.querySelector(`#narita-${key}-status`).textContent = statusText[item.status];
    }
    let text;
    if (result.bus.status === 'excluded' || result.rail.status === 'excluded') {
      const excluded = ['bus', 'rail'].filter(key => result[key].status === 'excluded').map(key => names[key]).join(' · ');
      text = `${excluded}: 입력한 이용 불가 조건 때문에 비교에서 제외했습니다. 남은 수단도 운행·탑승을 보장하지 않습니다.`;
    } else if (!result.allCostsKnown) text = '운임 구분과 두 추가 비용을 모두 알아야 총비용을 비교할 수 있습니다. 비용이 없다고 확인한 경우에만 0을 입력하세요.';
    else if (!result.comparable) text = `비용만 보면 ${result.cheaper === 'equal' ? '두 수단의 합계가 같습니다' : `${names[result.cheaper]} 쪽이 ${yen(result.costsDifference)} 적습니다`}. 이용 조건이 남아 있어 선택 결과는 미확정입니다.`;
    else text = result.cheaper === 'equal' ? '입력 조건상 두 후보의 총비용이 같습니다. 대기·이동 부담을 따로 비교하세요.' : `입력 조건상 ${names[result.cheaper]} 쪽이 ${yen(result.costsDifference)} 적습니다. 가격 비교이며 예약·탑승 확정은 아닙니다.`;
    document.querySelector('#narita-conclusion').textContent = text;
    document.querySelector('#narita-boundary').textContent = result.breakEvenExtraDifference === null ? '운임 구분을 선택하면 추가 비용의 역전 경계가 표시됩니다.' : `버스 쪽 추가 비용이 철도 쪽보다 ${yen(result.breakEvenExtraDifference)} 더 많으면 합계가 같습니다. 그보다 크면 철도 합계가 적습니다.`;
    output.hidden = false;
  } catch (error) {
    document.querySelector('#narita-error').textContent = error.message;
    output.hidden = true;
  }
}
if (form) {
  for (const control of form.elements) control.disabled = false;
  form.addEventListener('submit', event => { event.preventDefault(); render(); });
  form.addEventListener('input', render);
  form.addEventListener('change', render);
  form.addEventListener('reset', () => setTimeout(render, 0));
  document.querySelector('#narita-download').addEventListener('click', () => {
    const lines = [`나리타공항 → 도쿄역 · 성인 1인 편도 · JPY`, `게시 운임 대조: ${NARITA_DATA.checked}`, '여행일 운행·좌석을 조회하거나 확보한 결과가 아닙니다.', ''];
    for (const control of form.elements) if (control.name) lines.push(`${control.closest('label').querySelector('span').textContent}: ${control.tagName === 'SELECT' ? control.selectedOptions[0].textContent : control.value.trim() || '미확인'}`);
    lines.push('', document.querySelector('#narita-result').innerText, '', NARITA_DATA.busSource, NARITA_DATA.baggageSource, NARITA_DATA.railSource);
    const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'narita-tokyo-comparison.txt'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  render();
}
