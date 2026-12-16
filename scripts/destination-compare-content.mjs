export const DESTINATION_PUBLISHED = '2026-12-16T17:18:04+09:00';
export const DESTINATION_MODIFIED = '2026-12-16T23:09:46+09:00';
export const DESTINATION_TITLE = '여행지 준비 조건 비교';
export const DESTINATION_DESCRIPTION = '치비타·투이호아·아르타의 도착 동선, 숙박 위치, 귀환 연결과 미확인 조건을 비교합니다. 원문 근거와 준비표를 함께 제공합니다.';
export const DESTINATIONS = [
  {
    id: 'civita', name: '치비타', country: '이탈리아', photo: 'civita', slug: '이탈리아-치비타-디-반뇨레조-근처-마을',
    criteria: [
      { text: '하차·주차 지점 → 본 마을 → 다리 입구 → 내부 목적지를 나눠 봅니다. 다리 횡단만을 전체 접근 시간으로 잡지 않습니다.', anchor: 'civita-four-points' },
      { text: '본 마을과 다리 안 숙소의 실제 주소를 구분합니다. 객실료 외에 짐 인계와 개별 청구 조건을 함께 받습니다.', anchor: 'civita-accommodation-exemption' },
      { text: '내부 목적지에서 짐 회수·다리·실제 정류장까지 거꾸로 연결합니다. 셔틀과 다음 교통편을 같은 운행으로 보지 않습니다.', anchor: 'civita-bus-shuttle-walk' },
      { text: '경사 보행 지원이 필요하면 현재 날짜의 지원 배정과 왕복 지점 회신을 먼저 받습니다. 게시된 지원 제도가 당일 배정을 보장하지는 않습니다.', anchor: 'civita-assisted-access' }
    ],
    scope: '여행일 왕복편, 실제 숙소 견적·짐 운반 청구와 지원 배정은 원문에서도 미확인입니다.'
  },
  {
    id: 'tuyhoa', name: '투이호아', country: '베트남', photo: 'ganh-da-dia-coast', slug: '여행자보다-주민이-더-많았던-투이호아의-분위기',
    criteria: [
      { text: '공항·역·별도 차량 하차 중 실제 도착 시설과 현지 날짜를 먼저 구분합니다. 픽업이라는 말만으로 만남 지점이 정해지지는 않습니다.', anchor: 'tuyhoa-arrival-identity' },
      { text: '성 이름보다 숙소의 실제 입구와 건물을 대조합니다. 새벽 객실 사용과 입실 전 짐 보관 가능 여부는 다른 답변입니다.', anchor: 'tuyhoa-weather-scope' },
      { text: '해안 편도 하차, 차량 대기, 숙소까지 왕복을 구분합니다. 해안 방문을 출발일로 옮기기 전에 다음 공항·역 연결을 먼저 봅니다.', anchor: 'tuyhoa-coast-choice' },
      { text: '해안 위치의 최신 예보·현지 통제와 운영자 답변을 별도로 확인합니다. 지역의 기후 경향을 당일 바다 활동 허용으로 쓰지 않습니다.', anchor: 'tuyhoa-weather-scope' }
    ],
    scope: '여행일 열차·좌석·실제 도착, 픽업·객실 사용과 현재 해안 기상은 원문에서도 미확인입니다.'
  },
  {
    id: 'arta', name: '아르타', country: '그리스', photo: 'arta', slug: '관광객이-적어-현지의-속도를-느낀-아르타',
    criteria: [
      { text: '석교 외부 경관, 고고학 박물관, 다른 실내 유산 중 방문 목적을 먼저 고릅니다. 서로 같은 대체 코스로 묶지 않습니다.', anchor: 'arta-three-places' },
      { text: '박물관이 필수라면 입구 도착과 개관일을 맞춘 뒤 당일 방문과 전날 숙박을 비교합니다. 1박만으로 다음 날 개관이 확보되지는 않습니다.', anchor: 'arta-alternatives' },
      { text: '양방향 버스와 실제 정류장을 따로 맞춥니다. 게시 소요시간을 더한 도착 계산과 박물관 입구 도착을 구분합니다.', anchor: 'arta-weekday-buses' },
      { text: '계절표와 공사 휴관 공지가 충돌하면 재개관·해당 전시 접근에 관한 답변을 먼저 받습니다. 시간·가격 표의 존재만으로 내부 관람을 확정하지 않습니다.', anchor: 'arta-closure-conflict' }
    ],
    scope: '여행일 좌석·공휴일 운행·실제 도착과 개별 입장은 원문에서도 미확인입니다. 휴관·개관은 방문 전 재대조가 필요합니다.'
  }
];
