"use client";
import { Canvas } from "@react-three/fiber";
import {
  Component,
  ReactNode,
  Suspense,
  useEffect,
  useReducer,
  useState,
  useCallback,
} from "react";
import Link from "next/link";
import { Game } from "@/lib/play/game";
import {
  regions,
  items,
  counts,
  awards,
  hints,
  centers,
  fresh,
  storageKey,
} from "@/lib/play/ranch";
import { challenges, trials, challengeIds } from "@/lib/play/challenges";
import { TouchControls } from "./TouchControls";
import { World } from "./World";
import "./play.css";
import Flight from "@/components/Flight";

class SceneBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="flight" role="alert">
        목장을 불러오지 못했어요.
        <button onClick={() => location.reload()}>다시 시도</button>
        <Link href="/">돌아가기</Link>
      </div>
    ) : (
      this.props.children
    );
  }
}
export default function Play() {
  const [session, setSession] = useState(0);
  return <Session key={session} restart={() => setSession((n) => n + 1)} />;
}
function Session({ restart }: { restart: () => void }) {
  const [, refresh] = useReducer((x: number) => x + 1, 0);
  const [g] = useState(() => new Game(refresh));
  const [touch, setTouch] = useState(false);
  const [expert, setExpert] = useState(false);
  const [panel, setPanel] = useState("");
  const [loaded, setLoaded] = useState(false);
  const open = useCallback(
    (name: string) => {
      g.paused = !!name;
      g.keys.clear();
      g.stick.set(0, 0);
      setPanel(name);
      if (name) g.audio.stop();
      else g.sound();
    },
    [g],
  );
  function mute() {
    g.p.muted = !g.p.muted;
    if (g.p.muted) g.audio.stop();
    else g.sound();
    g.save();
  }
  useEffect(() => {
    setTouch(
      navigator.maxTouchPoints > 0 ||
        matchMedia("(any-pointer: coarse)").matches,
    );
    g.load();
    setLoaded(true);
    function down(e: KeyboardEvent) {
      if (!g.ready || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.code;
      if (k === "Tab" && (g.paused || g.spectating)) return;
      if (k === "Escape" || k === "Tab") {
        e.preventDefault();
        if (!e.repeat) open(g.paused ? "" : k === "Tab" ? "book" : "pause");
        return;
      }
      if (g.spectating) return;
      if (e.target instanceof HTMLButtonElement && k === "Space") return;
      if (
        g.paused ||
        !/^((Arrow(Up|Down|Left|Right))|Key[WASDEB]|Space|Shift(Left|Right))$/.test(
          k,
        )
      )
        return;
      e.preventDefault();
      if (e.repeat) return;
      g.sound();
      g.press(k);
    }
    function up(e: KeyboardEvent) {
      g.keys.delete(e.code);
    }
    function visibility() {
      if (document.hidden) blur();
    }
    function blur() {
      g.keys.clear();
      g.stick.set(0, 0);
      if (g.ready && !g.paused) open("pause");
      g.audio.stop();
    }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visibility);
      g.audio.stop();
    };
  }, [g, open]);
  const found = (i: number) =>
    items.filter((v) => v.zone === i && g.p.found.includes(v.id)).length;
  const total = (i: number) => counts[i].reduce((n, v) => n + v);
  const bonus = g.p.earned.filter((i) => i >= 15 && i < 20).length;
  const done = g.p.earned.filter((i) => challengeIds.includes(i)).length;
  const standard = g.p.earned.filter((id) => id < 15).length;
  return (
    <main
      className={touch ? "ranch touch" : "ranch"}
      onPointerDown={() => g.sound()}
    >
      <SceneBoundary>
        {loaded && (
          <Canvas
            dpr={[1, touch ? 1.25 : 1.5]}
            camera={{
              position: g.spectating ? [0, 32, 60] : [0, 25, 46],
              fov: 48,
              far: 180,
            }}
          >
            <Suspense fallback={null}>
              <World g={g} />
            </Suspense>
          </Canvas>
        )}
        {!g.ready && <Flight />}
      </SceneBoundary>
      {g.ready && (
        <>
          <div className="ranchTop">
            <div>
              <small>✦　SPACE RANCH</small>
              <h1>
                {g.spectating ? "우주 목장" : regions[g.zone]}{" "}
                {!g.spectating && (
                  <em>
                    {found(g.zone)} / {total(g.zone)}
                  </em>
                )}
              </h1>
            </div>
            <div className="actions">
              {!g.spectating && (
                <button onClick={() => open("book")}>
                  도감　{g.p.found.length} / 56
                </button>
              )}
              <button onClick={() => open("pause")}>설정</button>
              {!touch && (
                <button
                  onClick={(e) => {
                    mute();
                    e.currentTarget.blur();
                  }}
                >
                  {g.p.muted ? "소리 켜기" : "음소거"}
                </button>
              )}
              {!touch && <Link href="/">나가기 ↗</Link>}
            </div>
          </div>
          {g.message && (
            <div className="award" role="status">
              <small>✦　업적 달성</small>
              {g.message}
            </div>
          )}
          {g.failed && (
            <p className="warning">브라우저 저장을 사용할 수 없어요.</p>
          )}
          {!g.spectating && <TrialHud g={g} />}
          {touch && !g.spectating && !panel && <TouchControls g={g} />}
          {touch && !g.spectating && g.nearby && (
            <div className="touchHint">{g.nearby}</div>
          )}
          {(!touch || g.spectating) && (
            <footer>
              {g.spectating ? (
                "드래그로 회전 · 두 손가락으로 확대 · 설정에서 플레이"
              ) : (
                <>
                  {g.nearby && <strong>{g.nearby}</strong>}
                  <div>
                    {[
                      "WASD 이동",
                      "Space 점프",
                      "Shift 달리기",
                      "B 울기",
                      "E 인사",
                      "Tab 도감",
                      "Esc 설정",
                    ].map((v) => (
                      <span key={v}>
                        <kbd>{v.split(" ")[0]}</kbd> {v.split(" ")[1]}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </footer>
          )}
          {panel && (
            <div className="veil" onClick={() => open("")}>
              <section
                role="dialog"
                aria-modal="true"
                aria-label={
                  panel === "book"
                    ? "탐험 도감"
                    : panel === "reset"
                      ? "진행 기록 초기화"
                      : "설정"
                }
                onClick={(e) => e.stopPropagation()}
              >
                <button className="close" onClick={() => open("")}>
                  닫기　×
                </button>
                <small>SPACE RANCH</small>
                {panel === "reset" ? (
                  <>
                    <h2>진행 기록을 초기화할까요?</h2>
                    <p className="resetText">
                      이 브라우저의 수집품, 모든 업적과 고난도 도전, 누적 기록을
                      지우고 목장 초원에서 다시 시작합니다. 행성 변화도 사라지며
                      되돌릴 수 없습니다. 음소거 설정은 유지됩니다.
                    </p>
                    <div className="settingsRow">
                      <button autoFocus onClick={() => open("pause")}>
                        취소
                      </button>
                      <button
                        className="danger"
                        onClick={() => {
                          try {
                            localStorage.setItem(
                              storageKey,
                              JSON.stringify({ ...fresh(), muted: g.p.muted }),
                            );
                          } catch {
                            g.failed = true;
                            open("pause");
                            return;
                          }
                          restart();
                        }}
                      >
                        기록 초기화
                      </button>
                    </div>
                  </>
                ) : panel === "book" ? (
                  <>
                    <h2>탐험 도감</h2>
                    <div className="bookTabs">
                      <button
                        aria-pressed={!expert}
                        onClick={() => setExpert(false)}
                      >
                        탐험 기록
                      </button>
                      <button
                        aria-pressed={expert}
                        onClick={() => setExpert(true)}
                      >
                        고난도 도전　{done}/10
                      </button>
                    </div>
                    {expert ? (
                      <div className="expert">
                        <p>
                          현재 지역에서 도전을 시작하세요. 도전 중 도감을 열면
                          시간이 멈춥니다.
                        </p>
                        {challenges.map(([name, desc], i) => {
                          const won = g.p.earned.includes(challengeIds[i]);
                          return (
                            <div className="entry" key={name}>
                              <div>
                                <b>
                                  {won ? "✦" : "○"}　{name}
                                </b>
                                <p>
                                  {desc}
                                  {i < trials.length &&
                                    i > 0 &&
                                    i < 4 &&
                                    " · " + trials[i] + "초"}
                                  {i === 5 && " · " + g.p.skies.length + "/3"}
                                </p>
                              </div>
                              {i < trials.length && (
                                <button
                                  disabled={i !== g.zone}
                                  onClick={() => {
                                    g.trials.start(g);
                                    open("");
                                  }}
                                >
                                  {g.zone === i ? "시작" : regions[i]}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <>
                        <h3>지역별 수집　{g.p.found.length} / 56</h3>
                        {regions.map((name, i) => (
                          <div className="entry" key={name}>
                            {name}
                            <progress value={found(i)} max={total(i)} />
                            {found(i)} / {total(i)}
                          </div>
                        ))}
                        <h3>
                          업적　{standard} / 15 ·{" "}
                          {Math.round((standard * 100) / 15)}%{" "}
                          {bonus > 0 && "　✦ 비밀 " + bonus + "개 발견"}
                        </h3>
                        {awards.map((a, i) => {
                          const won = g.p.earned.includes(i);
                          return i >= 15 && !won ? null : (
                            <div className="entry" key={a}>
                              <b>
                                {won ? "✦ " : "○ "}
                                {i >= 10 && !won ? "???" : a}
                              </b>
                              {i >= 10 && won ? "달성" : hints[i]}
                            </div>
                          );
                        })}
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <h2>설정</h2>
                    {g.failed && (
                      <p role="alert">
                        저장 공간을 사용할 수 없습니다. 브라우저 설정을
                        확인하세요.
                      </p>
                    )}
                    <div className="settingsRow">
                      <button
                        onClick={(e) => {
                          mute();
                          e.currentTarget.blur();
                        }}
                      >
                        {g.p.muted ? "소리 켜기" : "음소거"}
                      </button>{" "}
                      {touch && (
                        <button
                          onClick={() => {
                            g.spectating = !g.spectating;
                            open("");
                          }}
                        >
                          {g.spectating ? "플레이 모드" : "관람 모드"}
                        </button>
                      )}
                      <button onClick={() => open("")}>계속하기</button>
                    </div>
                    <div className="settingsRow">
                      <button className="danger" onClick={() => open("reset")}>
                        초기화
                      </button>
                      <Link href="/">나가기 ↗</Link>
                    </div>
                    <p className="credits">
                      <a href="https://skfb.ly/oERRF">
                        Sheep · Kinga Kroliczek
                      </a>{" "}
                      · <a href="https://skfb.ly/6RIqv">UFO · tab1bit0</a> ·{" "}
                      <a href="https://creativecommons.org/licenses/by/4.0/">
                        CC BY 4.0
                      </a>
                    </p>
                  </>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </main>
  );
}

function TrialHud({ g }: { g: Game }) {
  const [, update] = useReducer((i: number) => i + 1, 0);
  useEffect(() => {
    const id = setInterval(update, 100);
    return () => clearInterval(id);
  }, []);
  const t = g.trials,
    gate = t.gate;
  if (g.paused) return null;
  if (t.zone >= 1 && t.zone <= 3) {
    const seconds = Math.max(0, t.deadline - g.time).toFixed(1);
    const prompt =
      t.zone === 1
        ? (t.red ? "🔴 멈추고 E" : "🟢 깜냥에게 접근") +
          " · " +
          t.index +
          "/3 · " +
          ((t.red ? 5 : 2.6) - (t.elapsed % 5)).toFixed(1) +
          "초"
        : t.zone === 2
          ? t.listening
            ? "기억하세요　" + (["◆ 분홍", "◆ 하늘", "◆ 노랑"][t.flash] ?? "…")
            : "수정 옆에서 E　" + t.index + "/6"
          : "운석을 빛나는 원 안으로 · B 초기화";
    const target =
      t.zone === 1 ? g.herd[3].position : t.zone === 2 ? centers[2] : t.rock;
    const dir = target.clone().applyQuaternion(g.rotation);
    return (
      <div className="trialHud">
        {!g.near(target, 1.7) && (
          <span
            style={{
              transform: "rotate(" + Math.atan2(dir.x, -dir.z) + "rad)",
            }}
          >
            ↑
          </span>
        )}
        {prompt}　{seconds}초
      </div>
    );
  }
  if (!gate && t.statusUntil > g.time)
    return <div className="trialHud">{t.status}</div>;
  if (!gate)
    return t.relay > g.time ? (
      <div className="trialHud">
        깜냥에게 인사　{(t.relay - g.time).toFixed(1)}초
      </div>
    ) : null;
  const v = gate.at.clone().applyQuaternion(g.rotation);
  return (
    <div className="trialHud">
      <span style={{ transform: "rotate(" + Math.atan2(v.x, -v.z) + "rad)" }}>
        ↑
      </span>
      {gate.air ? "점프" : "지상"}　{t.index + 1}/{t.gates.length}　
      {Math.max(0, t.deadline - g.time).toFixed(1)}초
    </div>
  );
}
