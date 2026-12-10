import { solidAt } from "./physics";
import { Vector3 } from "three";
import { R, flock, region, offset, orient, trees, centers } from "./ranch";

export class Wanderer {
  position: Vector3;
  target: Vector3;
  heading = 0;
  pause = Math.random() * 2;
  stride = 0;
  walking = false;
  constructor(public index: number) {
    this.position = flock[index].clone();
    this.target = this.position.clone();
  }
  tick(dt: number, herd: Wanderer[], player?: Vector3) {
    this.walking = false;
    this.pause -= dt;
    if (this.pause > 0) return;
    const zone = this.index === 3 ? 1 : 0;
    if (this.position.distanceTo(this.target) * R < 0.1) {
      const at = offset(zone, Math.random() * 8 - 4, Math.random() * 8 - 4);
      if (
        region(at) !== zone ||
        trees.some((v) => v.distanceTo(at) * R < 1) ||
        at.distanceTo(centers[zone]) * R < 1.6
      )
        return;
      this.target = at;
      this.pause = 0.5 + Math.random() * 2.5;
      return;
    }
    const next = this.position
      .clone()
      .lerp(
        this.target,
        Math.min(1, (dt * 0.72) / (R * this.position.distanceTo(this.target))),
      )
      .normalize();
    if (
      region(next) !== zone ||
      solidAt(next, 0.44) ||
      (player && player.distanceTo(next) * R < 0.94) ||
      trees.some((v) => v.distanceTo(next) * R < 0.7) ||
      herd.some(
        (other) => other !== this && other.position.distanceTo(next) * R < 0.97,
      ) ||
      (zone === 1 && next.distanceTo(centers[1]) * R < 1.35)
    ) {
      this.target.copy(this.position);
      return;
    }
    const dir = this.target.clone().applyQuaternion(orient(next).invert());
    this.heading = Math.atan2(dir.x, dir.z);
    this.position.copy(next);
    this.walking = true;
    this.stride += dt * 7;
  }
}
