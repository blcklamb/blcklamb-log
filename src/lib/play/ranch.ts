import { Vector3, Quaternion } from "three";
export const R = 12,
  up = new Vector3(0, 1, 0);
export const regions = [
  "목장 초원",
  "외계 숲",
  "수정 지대",
  "달의 분화구",
  "UFO 추락 지점",
];
export const palette = ["#80cc8d", "#369f94", "#977fd4", "#8395bd", "#cb8392"];
export const kinds = [
  "사과",
  "별 조각",
  "크리스탈",
  "우주 버섯",
  "달 파편",
  "UFO 부품",
];
export const counts = [
  [12, 3, 0, 0, 0, 0],
  [3, 1, 0, 8, 0, 0],
  [0, 2, 8, 0, 0, 0],
  [0, 2, 2, 0, 6, 0],
  [0, 4, 0, 0, 0, 5],
];
export const totals = kinds.map((_, i) =>
  counts.reduce((n, row) => n + row[i], 0),
);
export const awards = [
  "풍요로운 목장",
  "별을 헤는 밤",
  "빛의 근원",
  "숲의 요정",
  "작은 위성",
  "다시 하늘로",
  "나만의 작은 우주",
  "첫 발걸음",
  "우주 탐험가",
  "반가워, 친구!",
  "양 세기",
  "양들의 합창",
  "버섯 트램펄린",
  "무중력 적응",
  "깜냥의 친구",
  "외계어 통역사",
  "소원을 빌어봐",
  "어지러워",
  "달을 향해",
  "BLCKLAMB",
];
export const hints = [
  ...kinds.map((k, i) => k + " " + totals[i] + "개 수집"),
  "수집품 56개 모두 모으기",
  "첫 아이템 획득",
  "다섯 지역 방문",
  "다른 양에게 응답 받기",
  "가끔은 쉬어가도 좋아요.",
  "혼자보다 여럿이 즐거워요.",
  "푹신해 보이지 않나요?",
  "중력은 그저 숫자일 뿐.",
  "조금 다른 친구가 있어요.",
];
export const centers = [
  up,
  new Vector3(0, -1, 0),
  ...Array.from(
    { length: 3 },
    (_, i) =>
      new Vector3(
        Math.sin((i * 2 * Math.PI) / 3),
        0,
        -Math.cos((i * 2 * Math.PI) / 3),
      ),
  ),
];
export function region(v: Vector3) {
  return centers.reduce(
    (best, c, i) => (v.dot(c) > v.dot(centers[best]) ? i : best),
    0,
  );
}
export function orient(v: Vector3) {
  return new Quaternion().setFromUnitVectors(up, v);
}
export function offset(zone: number, x: number, z: number) {
  return new Vector3(x, R, z)
    .normalize()
    .applyQuaternion(orient(centers[zone]));
}
export const items = counts.flatMap((row, zone) => {
  let index = 0;
  return row.flatMap((amount, kind) =>
    Array.from({ length: amount }, (_, n) => {
      const i = index++,
        angle = i * 2.39996 + zone,
        radius = 3.3 + (5.9 * i) / row.reduce((a, b) => a + b);
      return {
        id: zone + "-" + kind + "-" + n,
        zone,
        kind,
        pos: offset(zone, Math.cos(angle) * radius, Math.sin(angle) * radius),
      };
    }),
  );
});
export const flock = [
  offset(0, -2, -2),
  offset(0, -3, -1),
  offset(0, -2, 0),
  offset(1, 2, 1),
];
export const tree = offset(0, 1.9, -2.6);
export const decorations = centers.flatMap((_, zone) =>
  Array.from({ length: 15 }, (_, i) => {
    const a = i * 2.4,
      d = 4 + (i % 5) * 1.35,
      at = offset(zone, Math.cos(a) * d, Math.sin(a) * d);
    return { at, zone, i };
  }).filter(
    ({ at }) => !items.some((item) => item.pos.distanceTo(at) * R < 1.25),
  ),
);
export const trees = [
  tree,
  ...decorations.filter((d) => d.zone === 0).map((d) => d.at),
];
export const storageKey = "blcklamb.ranch.v1";
export function fresh() {
  return {
    found: [] as string[],
    earned: [] as number[],
    visited: [] as number[],
    jumps: 0,
    skies: [] as number[],
    muted: false,
  };
}
export type Progress = ReturnType<typeof fresh>;
export function restore(): Progress {
  const raw = JSON.parse(localStorage.getItem(storageKey) || "{}");
  const p = fresh();
  p.found = items
    .filter((i) => Array.isArray(raw.found) && raw.found.includes(i.id))
    .map((i) => i.id);
  p.earned = Array.from({ length: 33 }).flatMap((_, i) =>
    Array.isArray(raw.earned) && raw.earned.includes(i) ? [i] : [],
  );
  p.visited = regions.flatMap((_, i) =>
    Array.isArray(raw.visited) && raw.visited.includes(i) ? [i] : [],
  );
  p.jumps = Number.isSafeInteger(raw.jumps) ? raw.jumps : 0;
  p.skies = regions.flatMap((_, i) =>
    Array.isArray(raw.skies) && raw.skies.includes(i) ? [i] : [],
  );
  p.muted = raw.muted === true;
  return p;
}
export function collect(p: Progress, item: (typeof items)[number]) {
  if (p.found.includes(item.id)) return [];
  p.found.push(item.id);
  const completed = items.every(
    (i) => i.kind !== item.kind || p.found.includes(i.id),
  );
  return [
    7,
    ...(completed ? [item.kind] : []),
    ...(p.found.length === items.length ? [6] : []),
  ];
}
