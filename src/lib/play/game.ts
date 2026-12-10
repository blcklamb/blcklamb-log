import { Quaternion, Vector2, Vector3 } from "three";
import {
  R,
  up,
  trees,
  flock,
  centers,
  items,
  collect,
  region,
  orient,
  fresh,
  restore,
  storageKey,
  awards,
} from "./ranch";
import { soundtrack } from "./sound";

import { resolve } from "./physics";
import { Trials, challenges, challengeIds } from "./challenges";
import { Wanderer } from "./flock";
export class Game {
  trials = new Trials();
  herd = flock.map((_, i) => new Wanderer(i));
  bouncing = false;
  private onCap = false;

  p = fresh();
  audio = soundtrack();
  keys = new Set<string>();
  rotation = new Quaternion();
  position = up.clone();
  zone = 0;
  time = 0;
  height = 0;
  yaw = 0;
  stride = 0;
  moving = false;
  motion = new Vector3();
  paused = false;
  spectating = false;
  stick = new Vector2();
  ready = false;
  failed = false;
  response = 0;
  nearby = "";
  message = "";
  private jumpTime = 0;
  private idle = 0;
  private turns = 0;
  private angle = 0;
  private calls = 0;
  private lastCall = -10;
  private step = 0;
  private queue: string[] = [];
  private until = 0;
  private target?: Vector3;
  constructor(public refresh: () => void) {}
  load() {
    try {
      this.p = restore();
    } catch {
      this.failed = true;
    }
    this.refresh();
  }
  save(...ids: number[]) {
    for (const id of ids)
      if (!this.p.earned.includes(id)) {
        this.p.earned.push(id);
        this.queue.push(awards[id] ?? challenges[challengeIds.indexOf(id)][0]);
      }
    try {
      localStorage.setItem(storageKey, JSON.stringify(this.p));
    } catch {
      this.failed = true;
    }
    this.refresh();
  }
  sound() {
    if (!this.p.muted && !this.paused) this.audio.start();
  }
  near(point: Vector3, distance = 2) {
    return this.position.distanceTo(point) * R < distance;
  }
  get jumpPhase() {
    return this.jumpTime / 1.25;
  }
  get meteor() {
    return this.time % 17 < 2.5;
  }
  get moon() {
    return this.time * 0.42;
  }
  private jump(bounce: boolean) {
    this.bouncing = bounce;
    this.idle = 0;
    this.jumpTime = 0.001;
    this.audio.jump();
    const ids: number[] = [];
    if (++this.p.jumps >= 100) ids.push(13);
    if (bounce) ids.push(12);
    if (this.meteor) ids.push(16);
    if (this.p.earned.includes(4) && Math.cos(this.moon) > 0.95) ids.push(18);
    this.save(...ids);
  }
  press(key: string) {
    this.keys.add(key);
    this.idle = 0;
    if (key === "Space" && !this.jumpTime) {
      this.jump(false);
    }
    if (key === "KeyE") this.trials.interact(this);
    if (key === "KeyE" && this.near(this.herd[3].position)) {
      this.trials.greet(this);
      this.save(14);
    }
    if (key === "KeyB") {
      this.audio.baa();
      this.response = this.time + 1.3;
      const count = this.herd.filter((v) => this.near(v.position, 3)).length;
      this.trials.call(this, count);
      const ids: number[] = [];
      if (count) {
        this.audio.baa(0.55);
        ids.push(9);
      }
      if (count >= 3) ids.push(11);
      if (this.near(centers[4])) ids.push(15);
      this.calls = this.near(this.herd[3].position)
        ? this.time - this.lastCall < 3
          ? this.calls + 1
          : 1
        : 0;
      this.lastCall = this.time;
      if (this.calls >= 3) ids.push(19);
      this.save(...ids);
    }
  }
  tick(dt: number) {
    if (this.paused || !this.ready) return;
    for (const sheep of this.herd)
      sheep.tick(
        dt,
        this.herd,
        this.spectating || this.height >= 1 ? undefined : this.position,
      );
    if (this.spectating) return;
    this.time += dt;
    const held = (a: string, b: string) =>
      Number(this.keys.has(a) || this.keys.has(b));
    const x = this.stick.lengthSq()
      ? this.stick.x
      : held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft");
    const z = this.stick.lengthSq()
      ? this.stick.y
      : held("KeyS", "ArrowDown") - held("KeyW", "ArrowUp");
    if (this.jumpTime) {
      this.jumpTime += dt;
      if (this.jumpTime >= 1.25) {
        this.jumpTime = 0;
        this.bouncing = false;
      }
      this.height =
        (this.bouncing ? 3.25 : 2.3) *
        Math.sin((this.jumpTime * Math.PI) / 1.25);
    }
    // Resolve on the sphere before committing the rotation. Only actual travel drives the gait.
    const before = this.position.clone();
    if (x || z) {
      const distance =
        dt *
        Math.min(1, Math.hypot(x, z)) *
        (held("ShiftLeft", "ShiftRight") ? 7 : 4);
      this.rotation
        .premultiply(
          new Quaternion().setFromAxisAngle(
            new Vector3(-z, 0, x).normalize(),
            distance / R,
          ),
        )
        .normalize();
      this.position.copy(up).applyQuaternion(this.rotation.clone().invert());
      this.yaw = Math.atan2(x, z);
    }
    const proposed = this.position.clone();
    if (
      resolve(
        this.position,
        this.height,
        this.herd.map((s) => s.position),
        !this.p.earned.includes(5),
        this.trials.zone,
        this.trials.rock,
      )
    ) {
      this.rotation
        .multiply(new Quaternion().setFromUnitVectors(this.position, proposed))
        .normalize();
    }
    const travel = before.distanceTo(this.position) * R;
    this.moving = !!(x || z) && travel > dt * 0.1;
    this.motion
      .subVectors(this.position, before)
      .applyQuaternion(this.rotation);
    this.motion.y = 0;
    if (this.moving)
      this.motion.setLength(Math.min(7, travel / Math.max(0.001, dt)));
    else this.motion.set(0, 0, 0);
    if (this.moving) {
      this.stride += travel * 2.4;
      if (this.stride > this.step && !this.jumpTime) {
        this.step = this.stride + Math.PI;
        this.audio.walk();
      }
    }
    const cap = this.near(centers[1], 1.05);
    if (
      cap &&
      !this.onCap &&
      (!this.jumpTime || (this.jumpTime > 0.625 && this.height <= 0.6))
    ) {
      this.jump(true);
      this.onCap = true;
    }
    if (!cap) this.onCap = false;
    this.trials.tick(this);
    this.idle = this.moving || this.jumpTime ? 0 : this.idle + dt;
    if (this.idle >= 30 && !this.p.earned.includes(10)) this.save(10);
    const zone = region(this.position);
    if (zone !== this.zone) {
      this.zone = zone;
      this.refresh();
    }
    if (!this.p.visited.includes(zone)) {
      this.p.visited.push(zone);
      this.save(...(this.p.visited.length === 5 ? [8] : []));
    }
    const prompt = this.near(this.herd[3].position)
      ? "E · 깜냥과 인사하기"
      : this.near(centers[4])
        ? "외계 문양이 빛나고 있어요"
        : this.near(centers[1], 1.15)
          ? "자동 점프 · 버섯 트램펄린"
          : "";
    if (this.nearby !== prompt) {
      this.nearby = prompt;
      this.refresh();
    }
    if (!this.near(this.herd[3].position)) this.calls = 0;
    const tree =
      this.target && this.near(this.target, 3.5)
        ? this.target
        : trees.find((v) => this.near(v, 2.5));
    if (tree && !this.near(tree, 0.35)) {
      const v = this.position.clone().applyQuaternion(orient(tree).invert());
      const theta = Math.atan2(v.z, v.x);
      if (this.target === tree) {
        const d = theta - this.angle;
        this.turns += Math.atan2(Math.sin(d), Math.cos(d));
      } else this.turns = 0;
      this.target = tree;
      this.angle = theta;
      if (Math.abs(this.turns) >= 6 * Math.PI && !this.p.earned.includes(17))
        this.save(17);
    } else {
      this.target = undefined;
      this.turns = 0;
    }
    for (const item of items)
      if (
        !this.p.found.includes(item.id) &&
        this.near(item.pos, 0.85) &&
        Math.abs(this.height - (item.kind === 1 ? 2 : 0)) < 0.95
      ) {
        this.audio.pick();
        this.save(...collect(this.p, item));
      }
    if (this.time >= this.until && (this.queue.length || this.message)) {
      this.message = this.queue.shift() || "";
      this.until = this.time + 2.7;
      if (this.message) this.audio.win();
      this.refresh();
    }
  }
}
