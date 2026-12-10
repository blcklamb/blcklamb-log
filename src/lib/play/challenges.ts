import { offset, regions, R } from "./ranch";
import type { Game } from "./game";

import { crystals, pit, rockStart } from "./physics";
// Retired courses retain their saved IDs, but never unlock a replacement.
export const challengeIds = [20, 30, 31, 32, 24, 25, 26, 27, 28, 29];
export const trials = [11, 30, 40, 35, 13];
export const challenges = [
  ["초원의 바람", "목장 초원에서 11초 안에 고리 8개를 순서대로 통과"],
  [
    "깜냥이 술래",
    "외계 숲에서 초록불에만 이동하세요. 빨간불마다 깜냥 근처에서 E로 한 번씩, 총 세 번 인사하세요.",
  ],
  [
    "수정의 메아리",
    "수정 지대에서 여섯 번의 빛과 소리를 기억하고 같은 순서로 수정에 다가가 E를 누르세요.",
  ],
  [
    "운석 당구",
    "달의 분화구에서 운석을 몸으로 밀어 빛나는 구덩이에 넣으세요. B로 운석 위치를 되돌릴 수 있어요.",
  ],
  ["궤도 돌파", "UFO 추락 지점에서 13초 안에 고리 12개를 순서대로 통과"],
  ["별똥별 사냥꾼", "서로 다른 세 지역에서 유성이 지나는 동안 점프 정점에 B"],
  ["공중 인사", "버섯에서 튀어 오른 뒤 착지하기 전에 깜냥 근처에서 E"],
  [
    "행성 횡단 릴레이",
    "초원에서 세 양의 응답을 받은 뒤 10초 안에 외계 숲의 깜냥에게 E",
  ],
  ["다섯 하늘의 노래", "20초 안에 다섯 지역에서 각각 점프 정점에 B"],
  [
    "궤도의 지휘자",
    "다섯 지역 도전을 모두 달성하고, 한 번의 탐험에서 100초 안에 서로 다른 세 지역 도전 연속 성공",
  ],
];
export function course(zone: number) {
  return Array.from({ length: 8 + zone }, (_, i) => {
    // Keep the gate centers clear of the fence, rocks and parked UFO.
    const angle = i * (0.79 + zone * 0.08) + (zone === 0 ? 3.194 : 7.5343),
      radius = i === 0 ? 3.5 : i % 2 ? 7.5 : 4;
    return {
      at: offset(zone, Math.sin(angle) * radius, Math.cos(angle) * radius),
      air: i > 0 && (i + zone) % 3 === 1,
    };
  });
}
export class Trials {
  rock = rockStart.clone();
  melody: number[] = [];
  lastBeat = -1;
  lastGreeting = -1;
  started = 0;
  get elapsed() {
    return this.now - this.started;
  }
  private now = 0;
  get red() {
    return this.elapsed % 5 >= 2.6;
  }
  get flash() {
    const beat = Math.floor(this.elapsed / 0.85);
    return this.elapsed % 0.85 < 0.6 ? (this.melody[beat] ?? -1) : -1;
  }
  get listening() {
    return this.elapsed < 0.85 * this.melody.length;
  }
  zone = -1;
  gates: ReturnType<typeof course> = [];
  index = 0;
  deadline = 0;
  status = "";
  statusUntil = 0;
  relay = 0;
  songs = new Map<number, number>();
  streak = new Map<number, number>();
  lastMeteor = -1;
  start(g: Game) {
    if (this.zone >= 0) this.streak.clear();
    this.zone = g.zone;
    this.gates = g.zone === 0 || g.zone === 4 ? course(g.zone) : [];
    this.started = this.now = g.time;
    this.lastBeat = this.lastGreeting = -1;
    this.rock.copy(rockStart);
    this.melody = [];
    if (g.zone === 2) {
      for (let i = 0; i < 6; i++) {
        const previous = this.melody[i - 1];
        this.melody.push(
          i === 0
            ? Math.floor(Math.random() * 3)
            : (previous + 1 + Math.floor(Math.random() * 2)) % 3,
        );
      }
    }
    this.index = 0;
    this.deadline = g.time + trials[g.zone];
    this.status = "";
    g.refresh();
  }
  get gate() {
    return this.gates[this.index];
  }
  stop(g: Game, failed = false, reason = "시간 초과") {
    this.zone = -1;
    this.gates = [];
    if (failed) this.streak.clear();
    this.statusUntil = g.time + 2.5;
    this.status = failed ? reason + " · Tab에서 재도전" : "도전 성공!";
    g.refresh();
  }
  interact(g: Game) {
    if (this.zone === 1 && this.red && g.near(g.herd[3].position)) {
      const round = Math.floor(this.elapsed / 5);
      if (round !== this.lastGreeting) {
        this.lastGreeting = round;
        g.audio.pick();
        if (++this.index === 3) this.finish(g);
      }
    }
    if (this.zone === 2 && !this.listening) {
      const i = crystals.findIndex((at) => g.near(at, 1.65));
      if (i < 0) return;
      if (i !== this.melody[this.index]) {
        this.stop(g, true, "다른 음이에요");
        return;
      }
      g.audio.chime(i);
      if (++this.index === this.melody.length) this.finish(g);
    }
  }
  tick(g: Game) {
    this.now = g.time;
    if (this.zone < 0) return;
    if (g.time > this.deadline) {
      this.stop(g, true);
      return;
    }
    if (this.zone === 1) {
      if (this.red && this.elapsed % 5 > 2.76 && (g.moving || g.height > 0.1))
        this.stop(g, true, "술래에게 들켰어요");
      return;
    }
    if (this.zone === 2) {
      const beat = Math.floor(this.elapsed / 0.85);
      if (this.listening && beat !== this.lastBeat) {
        this.lastBeat = beat;
        g.audio.chime(this.melody[beat]);
      }
      return;
    }
    if (this.zone === 3) {
      if (this.rock.distanceTo(pit) * R < 0.72) this.finish(g);
      return;
    }
    const gate = this.gate;
    if (
      g.position.distanceTo(gate.at) * R > 1.15 ||
      Math.abs(g.height - (gate.air ? 2 : 0)) > 1.12
    )
      return;
    g.audio.pick();
    this.index++;
    g.refresh();
    if (this.gate) return;
    this.finish(g);
  }
  finish(g: Game) {
    const id = challengeIds[this.zone];
    this.streak.set(this.zone, g.time);
    this.stop(g);
    g.save(id);
    this.master(g);
  }
  master(g: Game) {
    if (
      trials.every((_, i) => g.p.earned.includes(challengeIds[i])) &&
      Array.from(this.streak.values()).filter((t) => g.time - t <= 100)
        .length >= 3 &&
      !g.p.earned.includes(29)
    )
      g.save(29);
  }
  call(g: Game, count: number) {
    if (this.zone === 3) this.rock.copy(rockStart);
    if (count >= 3 && g.zone === 0 && !g.p.earned.includes(27))
      this.relay = g.time + 10;
    if (Math.abs(g.jumpPhase - 0.5) > 0.12) return;
    this.songs.set(g.zone, g.time);
    if (
      Array.from(this.songs.values()).filter((t) => g.time - t <= 20).length ===
      regions.length
    )
      g.save(28);
    const pass = Math.floor(g.time / 17);
    if (g.meteor && pass !== this.lastMeteor && !g.p.skies.includes(g.zone)) {
      this.lastMeteor = pass;
      g.p.skies.push(g.zone);
      g.save(...(g.p.skies.length >= 3 ? [25] : []));
    }
  }
  greet(g: Game) {
    if (g.bouncing && g.height > 0.2) g.save(26);
    if (this.relay > g.time && g.zone === 1) {
      this.relay = 0;
      g.save(27);
    }
  }
}
