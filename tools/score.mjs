// 16 bars at 96 bpm. All layers share one clock and can enter on any beat.
// D minor pentatonic, with a bending flute answering the plucked strings.
import { execFileSync } from "node:child_process";
const sr = 32000,
  beat = 0.625,
  T = 40 * sr,
  tau = Math.PI * 2;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 2745;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
const { sin, cos, exp, min, floor } = Math;
const themes = ["temple", "summit", "forge", "eclipse"];
for (const track of process.argv.includes("--story")
  ? themes
  : ["trail", "duel", "siege"]) {
  const out = [new Float32Array(T), new Float32Array(T)];
  function voice(start, dur, amp, pan, fn) {
    let offset = Math.round((start * beat + 0.004 * rand()) * sr + T) % T;
    const l = amp * Math.sqrt(1 - pan),
      r = amp * Math.sqrt(1 + pan);
    for (let i = 0; i < dur * sr; i++) {
      const t = i / sr,
        v = fn(t, i) * min(1, (dur - t) * 28, t * 950);
      out[0][offset] += v * l;
      out[1][offset] += v * r;
      offset = (offset + 1) % T;
    }
  }
  function pluck(at, m, v = 0.4, p = -0.36, bend = 0) {
    const w = hz(m) * tau;
    const partials = [1, 0.49, 0.34, 0.12, 0.19, 0.09, 0.04, 0.057, 0.022].map(
      (a, i) => [
        a * (1 + 0.12 * rand()),
        (i + 1) * w * (1 + 0.00018 * i * i),
        1.9 + i * 0.86,
      ],
    );
    voice(at, 2.5, v, p, (t) => {
      let x = rand() * 0.18 * exp(-100 * t);
      const d =
        t +
        0.00014 * (1 - exp(-95 * t)) +
        0.00018 * sin(31 * t) * min(1, t * 3) +
        bend * 0.058 * min(0.6, Math.max(0, t - 0.16));
      for (const [a, f, b] of partials) x += a * sin(f * d) * exp(-t * b);
      return x;
    });
  }
  function flute(at, m, n, v = 0.3) {
    const w = hz(m) * tau,
      len = n * beat;
    let f = 0,
      air = 0;
    voice(at, len, v, 0.3, (t) => {
      f +=
        (w / sr) *
        (1 -
          0.05 * exp(-t * 41) +
          0.004 * sin(t * 32) * min(1, t * 3) -
          0.012 * exp((t - len) * 32));
      air += (rand() - air) * 0.53;
      return (
        (sin(f) +
          0.18 * sin(f * 2) +
          0.09 * sin(f * 3) +
          air * (0.095 + 0.4 * exp(-t * 25))) *
        min(1, t * 12, (len - t) * 4) *
        (1 + 0.061 * sin(t * 28))
      );
    });
  }
  function bow(at, m, n, v, p) {
    const w = hz(m) * tau;
    for (const det of [-0.004, 0, 0.004]) {
      const start = rand();
      voice(at, n * beat + 0.33, v * 0.4, p + det * 55, (t) => {
        const ph = w * t * (1 + det) + start + 0.053 * sin(27 * t);
        return (
          (sin(ph) +
            0.35 * sin(2 * ph) +
            0.25 * sin(3 * ph) +
            0.13 * sin(4 * ph) +
            0.09 * sin(5 * ph) +
            rand() * 0.023) *
          min(1, t * 5, (n * beat + 0.33 - t) * 3) *
          (0.86 + 0.13 * sin(7 * t + start))
        );
      });
    }
  }
  function drum(at, v, base, p) {
    let skin = 0;
    voice(at, 1.48, v, p, (t) => {
      skin += (rand() - skin) * 0.46;
      const a = tau * base * t + 2.4 * (1 - exp(-86 * t));
      return (
        (sin(a) +
          0.64 * sin(a * 1.55) * exp(-t * 3) +
          0.29 * sin(a * 2.39) * exp(-t * 9)) *
          exp(-t * 5.7) +
        skin * (1.8 * exp(-t * 65) + 0.24 * exp(-t * 9))
      );
    });
  }
  const roots = [
    38, 38, 34, 36, 38, 41, 36, 33, 38, 36, 34, 33, 38, 41, 36, 33,
  ];
  for (let j = 0; j < 16; j++) {
    const at = j * 4,
      m = roots[j];
    if (themes.includes(track)) {
      const phrase = j % 4;
      if (track === "temple") {
        bow(at, m, 4, 0.14, -0.15);
        const bell = [62, 57, 53, 60, 62, 65, 67, 57][j % 8];
        voice(at, 4, 0.31, 0.12, (t) =>
          [1, 2.01, 2.79, 4.19, 5.86].reduce(
            (a, r, i) =>
              a +
              (sin(t * tau * hz(bell) * r) * exp(-t * (0.93 + 0.6 * i))) /
                (i + 1),
            0,
          ),
        );
        pluck(at + 1.5, m + 19, 0.25);
        if (phrase % 2) flute(at + 2, bell + 12, 1.6, 0.18);
        drum(at + 3, 0.18, 88, -0.3);
      } else if (track === "summit") {
        const note = [74, 77, 72, 69, 65, 69, 67, 62][j % 8];
        flute(at, note, 2.8, 0.32);
        bow(at, m + 12, 4, 0.14, 0.06);
        [0, 1, 2.5, 3.5].forEach((q, k) =>
          pluck(
            at + q,
            [m + 19, note - 12, note, note + 7][k],
            0.21 - k * 0.025,
            -0.35,
          ),
        );
      } else if (track === "forge") {
        [0, 0.75, 1.5, 2, 3, 3.5].forEach((v, i) =>
          drum(
            at + v,
            i % 3 ? 0.26 : 0.48,
            i % 3 ? 122 : 58,
            i % 2 ? 0.26 : -0.12,
          ),
        );
        bow(at, m, 2.9, 0.21, 0.17);
        [0, 1.5, 2.5].forEach((q, i) =>
          pluck(at + q, m + [12, 19, 24][i], 0.4, -0.29),
        );
      } else {
        bow(at, m, 4, 0.2, -0.14);
        bow(at, m + 19, 3.5, 0.15, 0.32);
        drum(at, 0.43, 50, 0);
        [0, 0.5, 1, 2, 2.5, 3, 3.5].forEach((q, i) =>
          pluck(
            at + q,
            m + [24, 19, 12, 31, 24, 19, 12][i],
            0.18,
            i % 2 ? 0.52 : -0.5,
          ),
        );
        if (phrase === 3) flute(at + 1, 69, 3, 0.25);
      }
    } else if (track === "trail") {
      bow(at, m + 12, 4, 0.133, -0.17);
      bow(at, m + 19, 4, 0.085, 0.2);
      pluck(at, m + 12, 0.36);
      pluck(at + 0.5, m + 19, 0.15, -0.5);
      if (j % 4 === 3) {
        pluck(at + 2.5, 57, 0.25);
        pluck(at + 3, 60, 0.23);
        pluck(at + 3.5, 62, 0.35, 0.1);
      }
      if (j % 2 === 0) drum(at, 0.18, 60, -0.06);
    } else if (track === "duel") {
      drum(at, 0.68, 72, 0);
      drum(at + 1.5, 0.4, 102, -0.38);
      drum(at + 2.5, 0.53, 77, 0.23);
      if (j % 2) {
        drum(at + 3, 0.42, 128, 0.4);
        drum(at + 3.5, 0.31, 112, 0.48);
      }
      const pattern =
        j % 2 ? [0, 7, 12, 7, 0, 12, 7, 12] : [0, 12, 7, 0, 12, 7, 12, 7];
      pattern.forEach((v, i) =>
        pluck(at + i * 0.5, m + v, i % 3 ? 0.16 : 0.31, i % 3 ? 0.38 : -0.24),
      );
      bow(at, m, 3.8, 0.29, 0.03);
    } else {
      drum(at, 0.7, 53, 0);
      drum(at + 2, 0.47, 56, 0.1);
      for (const i of [0, 0.25, 0.75, 1, 1.75, 2.25, 2.75, 3, 3.25, 3.5, 3.75])
        if (j % 4 === 3 || i < 3.25)
          drum(
            at + i,
            0.12 + (0.5 + rand() * 0.4) * 0.23,
            135 + rand() * 19,
            rand() * 0.62,
          );
      for (const k of [0, 1.5, 2.5]) {
        bow(at + k, m + 12, 0.76, 0.33, -0.3);
        bow(at + k, m + 19, 0.65, 0.24, 0.3);
      }
      if (j % 4 === 3)
        for (let i = 0; i < 8; i++)
          pluck(at + 3 + i / 8, 69, 0.16, rand() * 0.45);
    }
  }
  if (track === "trail") {
    for (const [at, m, d] of [
      [1, 69, 1],
      [2, 72, 0.46],
      [2.5, 74, 2.7],
      [5.5, 72, 0.43],
      [6, 69, 1.45],
      [8, 65, 1.85],
      [10, 62, 2.6],
      [17, 65, 0.95],
      [18, 67, 0.5],
      [18.5, 69, 1.7],
      [21, 74, 1.5],
      [22.5, 77, 1.42],
      [24, 79, 1.44],
      [25.5, 77, 0.5],
      [26, 74, 2.8],
      [35, 69, 0.9],
      [36, 67, 1.6],
      [37.5, 65, 0.47],
      [38, 62, 2.8],
      [48.5, 62, 0.5],
      [49, 65, 0.88],
      [50, 67, 0.45],
      [50.5, 69, 2.3],
      [54, 72, 1],
      [55, 74, 2.3],
      [58, 72, 0.45],
      [58.5, 69, 2.4],
    ])
      flute(at, m, d);
    for (const [at, m] of [
      [6.5, 62],
      [7, 65],
      [12, 60],
      [13, 62],
      [14, 69],
      [14.5, 67],
      [15, 65],
      [19.5, 62],
      [27, 65],
      [28, 69],
      [30, 60],
      [33, 62],
      [34, 65],
      [39, 57],
      [40, 62],
      [41, 65],
      [42, 69],
      [42.5, 72],
      [43, 74],
      [44.5, 67],
      [45, 65],
      [46, 62],
      [53, 69],
      [57.5, 65],
      [59, 60],
      [60, 57],
      [62, 62],
    ])
      pluck(at, m, 0.32, -0.38, at === 43 ? 2 : 0);
  }
  // Circular reflections keep the last bar's decay in the first bar.
  for (const channel of [0, 1]) {
    const dry = out[channel].slice();
    for (let k = 0; k < 39; k++) {
      const dt = 0.04 + 0.026 * k + rand() * 0.012,
        offset = floor(dt * sr),
        gain = (k < 2 ? 0.15 : 0.12 * rand()) * exp(-dt * 2.9);
      for (let i = 0; i < T; i++)
        out[channel][(i + offset) % T] += dry[i] * gain;
    }
  }
  const stereo = new Float32Array(2 * T);
  for (let i = 0; i < T; i++)
    for (let k = 0; k < 2; k++)
      stereo[i * 2 + k] = Math.tanh(out[k][i] * 0.87) * 0.84;
  execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-f",
      "f32le",
      "-ar",
      String(sr),
      "-ac",
      "2",
      "-i",
      "-",
      "-b:a",
      "128k",
      "public/audio/" + track + ".mp3",
    ],
    { input: Buffer.from(stereo.buffer) },
  );
}
