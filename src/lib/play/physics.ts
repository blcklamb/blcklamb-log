import { Vector3 } from "three";
import { R, tree, offset, decorations, centers } from "./ranch";

export const fence = [-2, -1, 0, 1, 2].map((i) => offset(0, i * 1.2, -5));
export const ufoSite = offset(4, 0, -2.5);
export const crystals = [
  offset(2, -2.5, -1),
  offset(2, 0, 1.8),
  offset(2, 2.5, -1),
];
export const pit = offset(3, 2.6, 1.4);
export const rockStart = offset(3, -2.6, -1.4);
export const playerRadius = 0.46;
type Body = { at: Vector3; radius: number; height: number };
const sizes = [
  [0.55, 2.84],
  [0.48, 0.88],
  [0.52, 2.25],
  [0.84, 0.18],
  [0.54, 0.78],
];
export const terrain: Body[] = [
  { at: tree, radius: 0.55, height: 2.84 },
  ...decorations.map(({ at, zone, i }) => {
    const scale = 0.5 + (i % 3) * 0.25;
    return {
      at,
      radius: sizes[zone][0] * scale,
      height: sizes[zone][1] * scale,
    };
  }),
  ...fence.flatMap((_, i) =>
    [-0.45, 0, 0.45].map((x) => ({
      at: offset(0, (i - 2) * 1.2 + x, -5),
      radius: 0.16,
      height: 1,
    })),
  ),
];
export const shipBody = { at: ufoSite, radius: 1.65, height: 2.25 };
export const puzzleBodies = crystals.map((at) => ({
  at,
  radius: 0.42,
  height: 1.35,
}));

// Project the proposed contact back onto the surface, preserving tangential travel.
export function separate(point: Vector3, at: Vector3, radius: number) {
  const d = point.distanceTo(at) * R;
  if (d >= radius) return false;
  const tangent = point.clone().addScaledVector(at, -point.dot(at));
  if (tangent.lengthSq() < 1e-12)
    tangent
      .set(Math.abs(at.x) < 0.9 ? 1 : 0, 0, Math.abs(at.x) < 0.9 ? 0 : 1)
      .projectOnPlane(at);
  const angle = 2 * Math.asin(radius / (2 * R));
  point
    .copy(at)
    .multiplyScalar(Math.cos(angle))
    .addScaledVector(tangent.normalize(), Math.sin(angle))
    .normalize();
  return true;
}
export function solidAt(point: Vector3, radius: number) {
  return terrain.some((b) => point.distanceTo(b.at) * R < b.radius + radius);
}
export function resolve(
  point: Vector3,
  height: number,
  herd: Vector3[],
  ship: boolean,
  puzzle: number,
  rock: Vector3,
) {
  let hit = false;
  function block(b: Body) {
    if (height < b.height && separate(point, b.at, b.radius + playerRadius))
      hit = true;
  }
  for (let iteration = 0; iteration < 4; iteration++) {
    for (const body of terrain) block(body);
    if (ship) block(shipBody);
    if (puzzle === 2) for (const body of puzzleBodies) block(body);
    if (height < 1)
      for (const npc of herd) if (separate(point, npc, 0.93)) hit = true;
    if (puzzle === 3 && height < 1.1 && point.distanceTo(rock) * R < 1.05) {
      const next = rock.clone();
      separate(next, point, 1.05);
      // Keep the puzzle inside the clear central basin.
      if (next.distanceTo(centers[3]) * R < 4 && !solidAt(next, 0.55))
        rock.copy(next);
      if (separate(point, rock, 1.05)) hit = true;
    }
    if (!hit) break;
  }
  return hit;
}
