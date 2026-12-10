"use client";
import { useRef, PointerEvent } from "react";
import type { Game } from "@/lib/play/game";

export function TouchControls({ g }: { g: Game }) {
  const active = useRef<number | null>(null);
  const knob = useRef<HTMLSpanElement>(null!);
  function move(e: PointerEvent<HTMLDivElement>) {
    if (active.current !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2;
    const length = Math.hypot(x, y),
      range = rect.width * 0.32;
    const scale = range / Math.max(range, length);
    knob.current.style.transform = `translate(${x * scale}px,${y * scale}px)`;
    const strength = Math.max(0, Math.min(1, (length / range - 0.15) / 0.85));
    g.stick.set(x, y).normalize().multiplyScalar(strength);
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerId !== active.current) return;
    active.current = null;
    g.stick.set(0, 0);
    knob.current.style.transform = "";
  }
  return (
    <div className="touchControls" onContextMenu={(e) => e.preventDefault()}>
      <div
        className="joystick"
        aria-label="이동 조이스틱"
        role="group"
        onPointerDown={(e) => {
          if (active.current !== null) return;
          active.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={move}
        onLostPointerCapture={release}
        onPointerCancel={release}
        onPointerUp={release}
      >
        <span ref={knob} />
      </div>
      <div className="pad">
        {[
          ["ShiftLeft", "달리기"],
          ["KeyB", "울기"],
          ["KeyE", "상호작용"],
          ["Space", "점프"],
        ].map(([code, label]) => (
          <button
            key={code}
            className={code}
            onPointerDown={(e) => {
              if (g.paused) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              e.currentTarget.dataset.held = "true";
              g.press(code);
            }}
            onLostPointerCapture={(e) => {
              delete e.currentTarget.dataset.held;
              g.keys.delete(code);
            }}
            onClick={(e) => {
              if (e.detail === 0) {
                g.press(code);
                g.keys.delete(code);
              }
            }}
          >
            {label}
            {code.startsWith("Key") && <small>{code.slice(-1)}</small>}
          </button>
        ))}
      </div>
    </div>
  );
}
