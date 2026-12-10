export function soundtrack() {
  let ctx: AudioContext | undefined,
    timer: number | undefined,
    step = 0;
  function note(
    hz: number,
    end: number,
    length: number,
    volume: number,
    delay = 0,
    type: OscillatorType = "sine",
  ) {
    if (!ctx) return;
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      t = ctx.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(end, t + length);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + Math.min(length * 0.2, 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + length);
  }
  function start() {
    if (ctx) {
      void ctx.resume();
      return;
    }
    if (!window.AudioContext) return;
    ctx = new AudioContext();
    function chord() {
      const f = [146.83, 110, 130.81, 98][step++ % 4];
      [1, 1.5, 2, 3, 4.5].forEach((x, i) =>
        note(f * x, f * x, 5, 0.024, i * 0.42),
      );
    }
    chord();
    timer = window.setInterval(chord, 4200);
  }
  function stop() {
    window.clearInterval(timer);
    void ctx?.close();
    ctx = undefined;
  }
  function baa(delay = 0) {
    for (let i = 0; i < 5; i++)
      note(260 + (i % 2) * 35, 220, 0.16, 0.06, delay + i * 0.083, "triangle");
  }
  return {
    start,
    stop,
    baa,
    chime: (i: number) =>
      note([392, 494, 587][i], [392, 494, 587][i], 0.65, 0.08),
    jump: () => note(240, 620, 0.34, 0.045),
    walk: () => note(110, 45, 0.08, 0.045),
    pick: () => note(740, 1480, 0.27, 0.06),
    win: () =>
      [523, 659, 784, 1046].forEach((f, i) =>
        note(f, f, 0.65, 0.055, i * 0.11),
      ),
  };
}
