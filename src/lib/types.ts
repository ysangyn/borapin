import type { PlaceRef } from './placeRef';
import type { Timestamp } from 'firebase/firestore';

export type Precision = 'day' | 'month' | 'season' | 'year' | 'unknown';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** 기억이 흐릿해도 남길 수 있도록, 아는 만큼만 채우는 날짜 */
export interface When {
  p: Precision;
  y?: number;
  m?: number;
  d?: number;
  /** 끝나는 날(같은 해·달이면 생략 가능) */
  y2?: number;
  m2?: number;
  d2?: number;
  s?: Season;
  /** 사진 촬영일 등으로 채운 추정값 */
  est?: boolean;
}

export type Place =
  | { t: 'kr'; code: string }
  | { t: 'country'; id: string; city?: string };

export type TripKind = 'trip' | 'outing';
export type TripStatus = 'done' | 'planned';

export interface Trip {
  id: string;
  title: string;
  kind: TripKind;
  status: TripStatus;
  when: When;
  places: Place[];
  companions: string[];
  memo: string;
  tags: string[];
  /** 준비물 (예정된 여행) */
  packing?: PackItem[];
  /** 링크 공개: 이 토큰으로 읽기 전용 페이지(/s/토큰)가 열린다 */
  share?: { token: string } | null;
  /** 날짜 채우기 놀이: 사람마다 '언제였을까' 답 */
  guesses?: Record<string, { y?: number; s?: Season }>;
  /** 날짜 채우기 놀이에서 정한 여행 (다시 묻지 않음) */
  dateGameDone?: boolean;
  /** 계획 이어가기: 숙소 (동선의 출발점, 가이드북 '한눈에') */
  stay?: { name: string; lat?: number | null; lng?: number | null; url?: string } | null;
  /** 계획 이어가기: 사람마다 '이번 여행에서 제일 기대되는 것' 한 줄 (가이드북·다녀온 뒤 '그때 기대') */
  hopes?: Record<string, string>;
  /** 계획 이어가기에서 끝낸 걸음 (건너뛴 것도 지난 것으로) */
  planDone?: string[];
  /** 가는 길·돌아오는 길 (계획하기 '동선'에서 고름, 준비 탭·홈 카드·가이드북이 씀) */
  way?: { go?: WayPick | null; back?: WayPick | null };
  /** 예약: 비행기·숙소·기차·표 (편명·체크인 시각·예약번호를 메일함 대신 여기서) */
  bookings?: Booking[];
  /** 떠나기 전 할 일에서 사람이 체크한 칸 (lib/prepList.ts — 입국신고서·돈·데이터·어댑터·앱·가방 점검·가이드북·돌아올 때) */
  prepDone?: string[];
  source: 'app' | 'v22';
  createdBy?: { uid: string; email: string; name: string };
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  v: 1;
}

export type TripInput = Omit<Trip, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'v'>;

export type WishPriority = 1 | 2 | 3 | null;

/** 가고 싶은 곳. 버튼 하나로 여행이 되고, 다녀오면 '다녀왔어요'로 옮겨간다. */
export interface Wish {
  id: string;
  place: Place;
  /** 특정 가게·명소 이름 (선택) */
  spotName?: string;
  /** 누가 원해요: '보라' · '영상' */
  wantedBy?: string[];
  priority: WishPriority;
  /** 메모 3칸 */
  spots: string[];
  todos: string[];
  foods: string[];
  links?: string[];
  note: string;
  /** 직접 고친 가기 좋은 달 (없으면 앱이 계산한 값) */
  months?: number[];
  /** '여행 만들기'로 생긴 여행 */
  tripId?: string | null;
  /** 볼거리·먹거리 중 이미 다녀온 것 (다녀온 여행에서 체크한 일정·직접 체크) — 남은 것이 있으면 '다시 가고 싶어요' */
  gone?: string[];
  source: 'app' | 'v22';
  createdBy?: { uid: string; email: string; name: string };
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  v: 1;
}

export type WishInput = Omit<Wish, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'v'>;

export type PlaceKind = 'food' | 'cafe' | 'sight' | 'stay' | 'shop' | 'etc';
export type Verdict = 'again' | 'once' | 'meh';

/** 우리 장소: 여행에서 기억에 남은 맛집·카페·명소 */
export interface PlaceRec {
  id: string;
  name: string;
  kind: PlaceKind;
  /** 내가 만든 꼬리표 (소품샵·옷가게·빵집…): 있으면 내 지도의 주제가 된다, 없으면 종류가 주제 */
  tag?: string;
  /** 어느 지역 (국내 시·군 / 해외 나라·도시) */
  region: Place;
  tripId?: string | null;
  /** 가고 싶어요(want) / 다녀왔어요(been). 없으면 been (옛 기록). 가고 싶어요는 내 지도에 빈 핀, 계획 담기 후보, 공개 지도엔 안 실림 */
  status?: 'want' | 'been';
  /** 둘의 한 줄 평 */
  reviews: Record<string, string>;
  verdict: Verdict | null;
  naverUrl?: string;
  /** 같은 가게를 알아보는 번호 (카카오 가게 번호 · 네이버 장소 번호). 손으로 적은 가게는 없다 */
  ref?: PlaceRef | null;
  /** 한 줄 평을 쓴 사람의 uid (이름 → uid). 공개 평을 나눌 때 '내 평'을 가려낸다 */
  reviewBy?: Record<string, string>;
  address?: string;
  memo?: string;
  /** 지도 링크에서 가져온 대표 사진 주소 (그쪽 서버의 사진: 안 뜨면 숨긴다) */
  photoUrl?: string;
  /** 위경도 (지도 링크·주소에서) */
  lat?: number;
  lng?: number;
  createdBy?: { uid: string; email: string; name: string };
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  v: 1;
}
export type PlaceRecInput = Omit<PlaceRec, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'v'>;

/** 사진 한 장 (압축본 + 미리보기). 촬영 정보는 압축 전에 원본에서 읽어 둔다. */
export interface Photo {
  id: string;
  tripId: string | null;
  /** 사진 파일은 photoData/{id}_l·_t 문서에 따로 있다 */
  w: number;
  h: number;
  /** 촬영 현지 시각 '2019-05-03T14:20' */
  taken: string | null;
  tz?: string | null;
  /** 촬영 정보가 없어 파일 날짜로 추정 */
  takenGuess: boolean;
  lat?: number | null;
  lng?: number | null;
  /** 위치로 찾은 시·군·나라 */
  place?: Place | null;
  camera?: string | null;
  caption?: string;
  bytes: number;
  createdBy?: { uid: string; email: string; name: string };
  createdAt?: Timestamp | null;
  v: 1;
}

/** 일정 한 줄: 가볼 곳 → (원하면) 날짜 → (원하면) 시간·예약 정보 */
export interface PlanItem {
  id: string;
  tripId: string;
  name: string;
  order: number;
  day: string | null;
  time: string | null;
  info: string;
  recId?: string | null;
  /** 같이 찾아 담기: 하트 누른 사람들 (둘 다면 ★) */
  by?: string[];
  /** 자리·종류·사진 (동선 정리·가이드북) */
  lat?: number | null;
  lng?: number | null;
  kind?: 'see' | 'eat' | 'buy' | 'do' | 'fest' | 'stay';
  img?: string;
  done: boolean;
  /** 다녀옴으로 표시한 날 'YYYY-MM-DD' (하루 끝 '오늘 다닌 곳'. 예전 기록엔 없음) */
  doneDay?: string | null;
  /** 다녀온 여행에서: 다음에 또 가고 싶은 곳 */
  again?: boolean;
  createdAt?: Timestamp | null;
  v: 1;
}

/** 여행에 남기는 글. 누가 썼는지 보인다. */
export interface Note {
  id: string;
  tripId: string;
  text: string;
  by: { uid: string; name: string };
  /** 타임캡슐: 이 날(YYYY-MM-DD)이 되기 전엔 봉투로만 보인다 */
  openAt?: string;
  /** 여행의 며칠째 이야기인지 'YYYY-MM-DD' (선택, 한 권에서 날마다 묶음) */
  day?: string | null;
  createdAt?: Timestamp | null;
  v: 1;
}

export interface PackItem {
  t: string;
  who: string | null;
  done: boolean;
}

/** 공개 링크용 여행 사본 (로그인 없이 읽힘 — 메모·글·동행 이름은 넣지 않는다) */
/** 내 지도 한 장: 지역×주제 묶음에 붙는 제목·소개·순위(1등부터 장소 id)·공개 토큰. 문서 이름은 mapKey (lib/placeMaps.ts) */
export interface PlaceMap {
  id: string;
  region: Place;
  /** 주제: 종류('food'·'cafe'…) · 꼬리표('t:옷가게') · 한눈에('all') — lib/placeMaps.ts */
  theme: string;
  title?: string;
  intro?: string;
  order?: string[];
  share?: { token: string } | null;
  updatedAt?: Timestamp | null;
  v: 1;
}

/** 링크 공개된 내 지도 사본 (/m/토큰): 앱 없이 보는 한 쪽. 한 줄 평은 이름과 함께, 메모는 넣지 않는다 */
export interface MapShare {
  title: string;
  intro: string;
  theme: string;
  themeLabel: string;
  /** '보라 & 영상' */
  by: string;
  regionLabel: string;
  /** 받은 사람이 '전부 담기'할 때 그 지역 (예전 사본엔 없다) */
  region?: Place;
  places: { id: string; name: string; kind: PlaceKind; tag?: string; lat?: number | null; lng?: number | null; photoUrl?: string; address?: string; naverUrl?: string; verdict: Verdict | null; lines: { who: string; text: string }[] }[];
  /** 어느 공간의 사본인지 (예전 사본엔 없다 = main) */
  spaceId?: string;
  updatedAt?: Timestamp | null;
  v: 1;
}

export interface SharedTrip {
  title: string;
  when: string;
  places: Place[];
  photos: { id: string; w: number; h: number; taken: string | null; caption?: string }[];
  spots: { name: string; kind: string; verdict: string | null }[];
  space: string;
  /** 어느 공간의 사본인지 (예전 사본엔 없다 = main) */
  spaceId?: string;
  updatedAt?: Timestamp | null;
  v: 1;
}

export interface Access {
  allowed: string[];
  admins: string[];
  /** 메일 → 앱에서 부르는 이름 */
  names?: Record<string, string>;
  /** 메일 → 관계 (부부·연인·가족·친구·친지·그 밖에) */
  relations?: Record<string, Relation>;
  /** 메일 → uid (우리 공간이 아닌 공간에서만: 구성원 문서에서) */
  uids?: Record<string, string>;
}
export type Relation = 'spouse' | 'partner' | 'family' | 'friend' | 'relative' | 'other';

/** 고른 교통편 한 가지 (src/lib/way.ts) */
export type BookingKind = 'flight' | 'stay' | 'train' | 'bus' | 'car' | 'ticket' | 'etc';
export interface Booking {
  id: string;
  kind: BookingKind;
  /** '편명·구간'(KE723 인천→간사이) · 숙소 이름 · 표 이름 */
  title: string;
  /** 출발·체크인·이용 날짜 'YYYY-MM-DD' (모르면 null) */
  date: string | null;
  time: string | null;
  /** 예약번호 */
  code: string;
  memo: string;
  /** 끝나는 날 'YYYY-MM-DD' (선택): 숙소는 나오는 날, 비행기·기차·버스는 도착하는 날 */
  end?: string | null;
  /** 끝나는 시각 'HH:MM' (선택): 숙소는 체크아웃, 비행기·기차·버스는 도착 시각 — 첫날·마지막 날 일정에 쓴다 (lib/tripFrame.ts) */
  endTime?: string | null;
  /** 주소: 현지 글자 그대로 (택시 기사님께 크게 보여 주기, 선택) */
  addr?: string;
  /** 숙소 자리 (이름으로 찾아 고른 경우) — 동선 출발점 */
  lat?: number | null;
  lng?: number | null;
}

export interface WayPick {
  mode: 'car' | 'transit';
  /** 대중교통: 바로 가기 · 가장 빠른 길 · 들러 가기 · 1박 */
  kind?: 'direct' | 'fast' | 'stop' | 'overnight';
  /** 들르는 시·군 코드 */
  mid?: string | null;
  /** 구간 (Firestore는 목록 안 목록을 못 담아서 칸 이름으로): 탈것 S·E·T, KTX면 true, 출발·도착 정류지, 출발·도착 분(다음 날은 +1440) */
  legs?: { svc: string; ktx: boolean; from: string; to: string; dep: number; arr: number }[];
  day?: 'weekday' | 'sat' | 'sun';
  /** 그 노선 막차 출발 분 */
  last?: number | null;
}
