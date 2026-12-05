// SPDX-License-Identifier: GPL-3.0-only
// Facet — a Claude Code desktop port of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Copyright (C) 2026 RMvdesi (horizon glow and halftone dot field from ripple-core.js
// HORIZON_FRAGMENT_SHADER; conversation aura states from conv-aura.js; the prism light
// around the composer after prism-rim-canvas.js; pointer ripple after ripple-core.js)
// Modified 2026-12-04: new file; Prism's WebGL2 horizon glow, dot field, composer rim
// and click ripple rewritten in the Claude Code theme shader language, fed the
// palette, turn state, error and context fill as values.
// Modified 2026-12-05: the scheme as a value; water ripples and a pointer trail in a
// low-resolution ping-pong buffer, with a slight prism dispersion off their normals; a rim
// that leans toward the pointer with a white core and four-colour refraction
// (prism-rim-canvas.js); error, done and ask pulses that fade by themselves in a 1x1 state
// buffer (conv-aura.js timings); rim tones and aura strength.
// Modified 2026-12-05: the pointer rim takes the rim tone; aura 0 turns the rim off; colours
// blend in linear light with a filmic highlight roll-off and a faint dither (ripple-core.js);
// the prism loop's green stop and the daylight ink's sky-blue stop; a surge as a reply starts
// and an echo wave when a long task finishes; the water refracts the horizon and dot field.
// Modified 2026-12-06: the water's per-frame constants are named so tools/sync-shader-fps.mjs can
// write the 60 fps file.

import {
  atan,
  buffer,
  composer,
  dt,
  first,
  fresh,
  cos,
  exp,
  floor,
  fract,
  fwidth,
  length,
  log,
  max,
  min,
  mix,
  mod,
  picture,
  pointers,
  scene,
  shader,
  size,
  sin,
  smoothstep,
  step,
  still,
  table,
  time,
  values,
  vec2,
  vec3,
  vec4,
  abs,
  clamp,
  dot,
  PI,
  sqrt,
  tanh,
} from 'claude-code/shader'

import type { Buffer } from 'claude-code/shader'

/**
 * palette: 0 obsidian, 1 warm. scheme: 0 follow the app (read the Svg's page), 1 dark, 2 light.
 * work: 0 idle, 1 thinking, 2 a tool running. context: the context window's fill, 0 to 1.
 * rimTone: 0 default, 1 warm, 2 cobalt, 3 iris, 4 amber, 5 mono. aura: the glow's strength.
 * pulse: a counter the mod steps once per event; kind: what the latest was (1 error, 2 done,
 * 3 ask, 4 start: a reply began, 5 longDone: a long task finished).
 */
const v = values({
  palette: [0, 1],
  scheme: [0, 2],
  work: [0, 2],
  context: [0, 1],
  rimTone: [0, 5],
  aura: [0, 1],
  pulse: [0, 1000],
  kind: [0, 5],
})

/**
 * Colour loops, each a run of rows: Prism's blueLoop, prismLoop, warmLoop, a warm prism,
 * then the daylight inks and warm terracotta inks, then the page colours.
 */
const LOOPS = table([
  // 0: obsidian dark base (ZENITH_BLUE, deep, SKY_BLUE, ice)
  [0.192, 0.525, 1.0],
  [0.12, 0.33, 0.78],
  [0.361, 0.776, 0.988],
  [0.55, 0.83, 1.0],
  // 4: obsidian prism (PRISM_COBALT, PRISM_IRIS, coral, sky, green)
  [0.247, 0.49, 0.878],
  [0.529, 0.392, 0.784],
  [0.808, 0.345, 0.424],
  [0.29, 0.643, 0.847],
  [0.204, 0.659, 0.325],
  // 9: warm dark base (warmLoop)
  [0.86, 0.41, 0.25],
  [0.95, 0.62, 0.25],
  [0.96, 0.76, 0.39],
  [0.71, 0.33, 0.24],
  // 13: warm prism (WARM_DARK_B, iris, amber, terracotta)
  [0.851, 0.467, 0.341],
  [0.62, 0.45, 0.78],
  [0.96, 0.74, 0.38],
  [0.761, 0.349, 0.204],
  // 17: daylight ink (DAY_COBALT, DAY_IRIS, DAY_CORAL, DAY_AMBER, sky blue)
  [0.145, 0.388, 0.922],
  [0.486, 0.227, 0.929],
  [0.918, 0.263, 0.208],
  [0.851, 0.467, 0.024],
  [0.055, 0.647, 0.914],
  // 22: warm daylight ink (DAY_TERRACOTTA, amber, deep rust, DAY_CERULEAN)
  [0.761, 0.349, 0.204],
  [0.851, 0.467, 0.024],
  [0.635, 0.247, 0.141],
  [0.008, 0.518, 0.78],
  // 26: page colours (obsidian dark, obsidian light, warm dark, warm light), as palettes.js surface-0
  [0.035, 0.035, 0.043],
  [0.91, 0.933, 0.965],
  [0.071, 0.067, 0.063],
  [0.929, 0.91, 0.867],
])

/** Where each loop starts in LOOPS, and how many stops it has. */
const OB_BASE = 0
const OB_PRISM = 4
const OB_PRISM_N = 5
const WARM_BASE = 9
const WARM_PRISM = 13
const DAY_INK = 17
const DAY_INK_N = 5
const WARM_INK = 22
const PAGE = 26

const CORAL = vec3(0.918, 0.263, 0.208)
const AMBER = vec3(0.984, 0.737, 0.016)

function hash(p: number): number {
  const a = vec2(fract(p * vec2(123.34, 456.21)))
  const b = vec2(a + dot(a, a + 45.32))
  return fract(b.x * b.y)
}

function noise(p: number): number {
  const i = vec2(floor(p))
  const f = vec2(fract(p))
  const u = vec2(f * f * (3 - 2 * f))
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), u.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x),
    u.y,
  )
}

/** Three octaves, as Prism's fbm3. */
function fbm3(p: number): number {
  let total = 0.0625
  let amp = 0.5
  let q = vec2(p)
  for (let i = 0; i < 3; i++) {
    total = total + amp * noise(q)
    q = vec2(q * 2.03 + 17.1)
    amp = amp * 0.5
  }
  return total
}

/** Blends in linear light, as ripple-core.js: no muddy midpoint between two bright stops. */
function lmix(a: number, b: number, f: number): vec3 {
  const x = vec3(a)
  const y = vec3(b)
  return vec3(sqrt(max(vec3(mix(x * x, y * y, f)), 0)))
}

/**
 * One loop of `n` stops from `LOOPS`, starting at row `base`, at phase `x`. Neighbouring stops
 * are close, so a plain blend serves here; linear light is kept for the compositing.
 */
function loopN(base: number, n: number, x: number): vec3 {
  const t = fract(x) * n
  const i = floor(t)
  const f = smoothstep(0, 1, fract(t))
  return vec3(mix(vec3(LOOPS.at(base + i)), vec3(LOOPS.at(base + mod(i + 1, n))), f))
}

/** A filmic shoulder: straight up to the knee, then rolled off toward white, never clipped. */
function film(c: number): vec3 {
  const knee = 0.62
  const x = vec3(c)
  const over = vec3(max(x - knee, 0))
  return vec3(min(x, knee) + (1 - knee) * tanh(over / (1 - knee)))
}

/**
 * The water: height in x, last frame's height in y. A press drops one bold wave and a moving
 * pointer stirs a faint trail; the damping takes both out within a second or so.
 */
// The water steps once a frame, so its constants are per frame at this file's rate (30 fps).
// tools/sync-shader-fps.mjs writes backdrop-shader-60.ts with them scaled to 60, the same in time.
const WAVE = 0.42
const DAMP = 0.955
const TRAIL = 0.12

const water: Buffer = buffer({ scale: 0.25, float: 16, filter: 'linear' }, p => {
  const c = vec2(p.cell)
  const here = vec4(water.at(c))
  const around4 =
    water.at(c + vec2(1, 0)).x + water.at(c - vec2(1, 0)).x + water.at(c + vec2(0, 1)).x + water.at(c - vec2(0, 1)).x
  let next = (2 * here.x - here.y + WAVE * (around4 - 4 * here.x)) * DAMP
  for (const one of pointers) {
    const d = length(p.point - one.at)
    const isNew = one.down * (1 - step(0.000001, one.age))
    const press = isNew * exp(-(d * d) / (2 * 9 * 9)) * 1.1
    const speed = min(length(one.at - one.was) / 18, 1)
    const trail = (1 - one.down) * (1 - step(0.000001, one.gone)) * speed * exp(-(d * d) / (2 * 7 * 7)) * TRAIL
    next = next - press - trail
  }
  next = clamp(next, -1.5, 1.5) * (1 - still)
  return vec4(next, here.x, 0, 0)
})

/**
 * Pulse state, two texels. The first: the last counter seen, then the seconds since an error,
 * a finished turn and a question. The second: the seconds since a reply started and since a
 * long task finished. Each fades by itself; nothing waits for the next turn to clear it.
 */
const state: Buffer = buffer({ size: [2, 1], float: 32, filter: 'nearest' }, p => {
  const s = vec4(state.at(vec2(0, 0)))
  const s2 = vec4(state.at(vec2(1, 0)))
  const second = step(0.5, p.cell.x)
  const target = floor(v.pulse + 0.5)
  if (first || fresh) {
    return vec4(mix(target, 9, second), 9, 9, 9)
  }
  const ahead = v.pulse - s.x
  // The counter eases toward its new value: fire once it is nearly there, never on a step back.
  const fire = step(0.9, ahead)
  const kind = floor(v.kind + 0.5)
  // A long task's finish is a done as well: its glow, plus the echo.
  const pick = vec3(isKind(kind, 1), min(isKind(kind, 2) + isKind(kind, 5), 1), isKind(kind, 3))
  const pick2 = vec2(isKind(kind, 4), isKind(kind, 5))
  let ages = vec3(min(vec3(s.y, s.z, s.w) + dt, 9))
  ages = vec3(mix(ages, vec3(0), pick * fire))
  let ages2 = vec2(min(vec2(s2.x, s2.y) + dt, 9))
  ages2 = vec2(mix(ages2, vec2(0), pick2 * fire))
  const settled = fire + step(0.5, -ahead)
  const last = mix(s.x, target, min(settled, 1))
  return vec4(mix(vec4(last, ages), vec4(ages2, 9, 9), second))
})

/** 1 when the rounded kind is `k`, else 0. */
function isKind(kind: number, k: number): number {
  return 1 - step(0.5, abs(kind - k))
}

/** A pulse's envelope: a quick swell, then an exponential fade, as motion-engine.js damps. */
function envelope(age: number, rate: number): number {
  return smoothstep(0, 0.08, age) * exp(-age * rate)
}

/** The palette's loop, blended by `v.palette` as it eases between looks. */
function loopOf(obsidian: number, obsidianN: number, warm: number, warmN: number, x: number): vec3 {
  return vec3(mix(loopN(obsidian, obsidianN, x), loopN(warm, warmN, x), v.palette))
}

/** The rim's colour for `rimTone`, blended as the value eases from one tone to the next. */
function rimColor(around: number, light: number): vec3 {
  const wave = 0.5 + 0.5 * sin(around * 2 * PI)
  const tones = [
    lmix(loopOf(OB_PRISM, OB_PRISM_N, WARM_PRISM, 4, around), loopOf(DAY_INK, DAY_INK_N, WARM_INK, 4, around), light),
    loopN(WARM_PRISM, 4, around),
    vec3(mix(vec3(LOOPS.at(OB_PRISM)), vec3(LOOPS.at(OB_BASE + 2)), wave)),
    vec3(mix(vec3(LOOPS.at(OB_PRISM + 1)), vec3(LOOPS.at(DAY_INK + 1)), wave)),
    vec3(mix(AMBER, vec3(LOOPS.at(WARM_BASE + 1)), wave)),
    vec3(mix(0.86, 0.36, light) + 0.06 * wave),
  ]
  let total = vec3(0)
  for (let i = 0; i < 6; i++) {
    total = vec3(total + vec3(tones[i] ?? 0) * max(0, 1 - abs(v.rimTone - i)))
  }
  return total
}

const sky = picture(p => {
  const t = time * (1 - still)
  const uv = vec2(p.uv)
  const pt = vec2(p.point)

  // Water: its normals refract what lies under it, the horizon and the dot field both.
  const texel = vec2(1 / max(water.size, vec2(1)))
  const nx = water.sample(uv + vec2(texel.x, 0)).x - water.sample(uv - vec2(texel.x, 0)).x
  const ny = water.sample(uv + vec2(0, texel.y)).x - water.sample(uv - vec2(0, texel.y)).x
  const refr = vec2(clamp(vec2(nx, ny), -1, 1) * 0.016 * (1 - still))
  const wuv = vec2(uv + refr)
  const wpt = vec2(pt + refr * size)

  // Light or dark: told for a look that pins its mode, read off the Svg's page otherwise.
  const sampled = vec3(vec4(scene.sample(vec2(0.5, 0.985))).rgb)
  const follows = 1 - step(0.5, v.scheme)
  const told = clamp(v.scheme - 1, 0, 1)
  const light = mix(told, smoothstep(0.45, 0.6, dot(sampled, vec3(0.2126, 0.7152, 0.0722))), follows)
  const page = vec3(
    mix(mix(vec3(LOOPS.at(PAGE)), vec3(LOOPS.at(PAGE + 1)), light), mix(vec3(LOOPS.at(PAGE + 2)), vec3(LOOPS.at(PAGE + 3)), light), v.palette),
  )
  const ground = vec3(mix(page, sampled, follows))

  const pulses = vec4(state.at(vec2(0, 0)))
  const errP = envelope(pulses.y, 4.2) // about 900 ms
  const doneP = envelope(pulses.z, 2.7) // about 1.4 s
  const askP = envelope(pulses.w, 1.5) // a slower warm hint
  const turns = vec4(state.at(vec2(1, 0)))
  const startP = envelope(turns.x, 1.7) // about 1.2 s
  const longP = envelope(turns.y, 0.95) // about 2.5 s

  const busy = clamp(v.work, 0, 1)
  const tool = clamp(v.work - 1, 0, 1)
  const strength = v.aura / 0.7
  // At aura 0 the rim and the pulse waves are off, not merely dimmed.
  const auraOn = smoothstep(0, 0.08, v.aura)

  // Horizon glow: Prism's non-conversation branch, its reach lifted a little by work and context.
  const reach = 0.3 + 0.05 * busy + 0.06 * v.context + 0.04 * doneP
  const y = wuv.y / reach
  const wA = sin(wuv.x * 5.2 - t * 0.68)
  const wB = sin(wuv.x * 8.6 + t * 0.46 + 1.4)
  const cu = 0.5 + 0.32 * wA + 0.18 * wB
  const xE = mix(0.35, 1, smoothstep(0, 0.3, wuv.x) * (1 - smoothstep(0.7, 1, wuv.x)))
  const jW = (wA * 0.65 + wB * 0.35) * 0.24
  const jut = (fbm3(vec2(wpt.x / 220 + t * 0.18, t * 0.11)) - 0.5) * 0.68 + jW
  const h = max(y + 0.36 * jut, 0)
  const glow = exp(-h * h * 4) * (0.76 + 0.42 * cu) * xE
  const feather = 1 - smoothstep(1.15, 1.58, y)

  // One noise field, warped by slow sines, stands in for Prism's warp and both phase noises.
  const q = vec2(wuv * vec2(1.6, 1) + 0.045 * vec2(sin(wuv.y * 4 + t * 0.16), sin(wuv.x * 3 - t * 0.13)))
  const n = fbm3(q * 3 + t * 0.16)
  const field = clamp((1 - exp(-1.8 * glow * (0.75 + 0.45 * n))) * 1.13, 0, 1) * feather

  const basePhase = wuv.x * 0.9 + t * 0.15 + 0.22 * n
  const prismPhase = wuv.x * 1.18 - t * 0.18 + 0.28 * n + 0.14 * y
  const darkBase = loopOf(OB_BASE, 4, WARM_BASE, 4, basePhase)
  const darkPrism = loopOf(OB_PRISM, OB_PRISM_N, WARM_PRISM, 4, prismPhase)
  const ink = loopOf(DAY_INK, DAY_INK_N, WARM_INK, 4, prismPhase)
  const darkLight = lmix(darkBase, darkPrism, clamp(busy * 0.8 + doneP * 0.5, 0, 1))
  let tone = lmix(darkLight, ink, light)
  // A nearly full context leans amber; an error swells coral and a question a warm hint, then fade.
  const full = smoothstep(0.75, 0.95, v.context)
  tone = lmix(tone, AMBER, clamp(full * 0.3 + askP * 0.25, 0, 1))
  tone = lmix(tone, CORAL, errP * 0.55)

  const hot = 0.75 * smoothstep(0.65, 1, field)
  const lift = 1 + 0.28 * hot + 0.12 * tool + 0.2 * doneP
  let alpha = field * mix(0.56, 0.46, light) * mix(1, 1.25, busy) * strength
  alpha = clamp(alpha, 0, mix(0.9, 0.65, light))

  // Halftone dots, bottom weighted, where the glow thins out.
  const ps = 1 / (0.55 + wuv.y)
  let g = vec2((wpt.x - size.x * 0.5) * ps, size.y * log(0.55 + wuv.y))
  g = vec2(g.x, g.y + 10 * sin(g.x * 0.007 + t * 0.42) + 3.2 * sin(g.x * 0.019 - t * 0.28) - t * 1.5)
  const dist = length(fract(g / 7) - 0.5)
  const aa = clamp(fwidth(dist) * 1.15, 0.035, 0.14)
  const mask = smoothstep(0.3, 0.55, field) * (1 - smoothstep(0.7, 0.98, field)) * 0.8 * smoothstep(0.12, 0.32, -jut)
  const r = 0.08 + 0.16 * mask
  const dotA = (1 - smoothstep(r - aa, r + aa * 0.35, dist)) * mask * mix(0.7, 0.55, light) * min(strength, 1)

  let color = lmix(ground, film(tone * lift), alpha)
  color = lmix(color, film(tone * mix(1.6, 0.9, light)), dotA)

  // A soft glow down the left edge, which shows through the frosted sidebar.
  const ex = pt.x / 420
  const ey = (uv.y - 0.38) / 0.76
  const edge = exp(-(ex * ex + ey * ey) * 2.2) * mix(0.2, 0.1, light) * min(strength, 1)
  const iris = vec3(mix(vec3(LOOPS.at(OB_PRISM + 1)), vec3(LOOPS.at(WARM_PRISM + 1)), v.palette))
  color = lmix(color, iris, edge)

  // Turn waves from the bottom centre: a prismatic arc surging up as a reply starts, and a
  // double echo spreading out when a long task finishes.
  const aspect = size.x / max(size.y, 1)
  const fromFloor = vec2((wuv.x - 0.5) * aspect * 0.55, wuv.y)
  const fd = length(fromFloor)
  const motion = (1 - still) * auraOn
  const surgeFront = 0.06 + turns.x * 0.8
  const surgeW = 0.035 + 0.05 * turns.x
  const surgeRing = exp(-((fd - surgeFront) * (fd - surgeFront)) / (surgeW * surgeW))
  const surgeTail = smoothstep(surgeFront, surgeFront - 0.3, fd) * smoothstep(0, 0.05, fd) * 0.25
  const surgeA = (surgeRing + surgeTail) * startP * mix(0.5, 0.36, light) * motion
  // The horizon's own prism colours, which run across the arc's width.
  const surgeTone = lmix(darkPrism, ink, light)
  color = lmix(color, film(surgeTone * mix(1.35, 0.95, light)), clamp(surgeA, 0, 0.7))

  const echoFront = turns.y * 0.42
  const echoBack = (turns.y - 0.38) * 0.42
  const echoW = 0.03 + 0.03 * turns.y
  const echo =
    exp(-((fd - echoFront) * (fd - echoFront)) / (echoW * echoW)) +
    0.6 * step(0, echoBack) * exp(-((fd - echoBack) * (fd - echoBack)) / (echoW * echoW))
  const echoA = echo * longP * mix(0.42, 0.3, light) * motion
  const echoTone = lmix(lmix(darkPrism, vec3(1), 0.3), ink, light)
  color = lmix(color, film(echoTone * mix(1.3, 0.95, light)), clamp(echoA, 0, 0.6))

  // The water's normals also tint the light a little, red one way and blue the other.
  const bend = clamp(nx + ny, -1, 1) * mix(0.06, 0.04, light) * (1 - still)
  const sheen = clamp(length(vec2(nx, ny)), 0, 1) * mix(0.05, 0.03, light) * (1 - still)
  color = vec3(clamp(color + vec3(bend, -abs(bend) * 0.25, -bend) + sheen * darkPrism, 0, 1))

  // The prism light hugging the message box: a crisp capsule rim + outer spectrum halo.
  const lo = vec2(composer.x, composer.y)
  const hi = vec2(composer.z, composer.w)
  const half = vec2((hi - lo) * 0.5 * size)
  const has = smoothstep(4, 12, min(half.x, half.y))
  const mid = vec2((lo + hi) * 0.5 * size)
  const rel = vec2(pt - mid)
  const cr = min(half.y, 20)
  const k = vec2(max(abs(rel) - half + cr, 0))
  const sd = length(k) + min(max(abs(rel.x) - half.x + cr, abs(rel.y) - half.y + cr), 0) - cr
  const outside = smoothstep(-2, 2, sd)
  const halo = exp(-max(sd, 0) / mix(16, 24, busy)) * outside * has
  const rimLine = exp(-abs(sd - 0.6) / 1.25) * has
  const topLeftBias =
    mix(0.4, 1, smoothstep(-0.5, 0.7, rel.y / max(half.y, 1))) *
    mix(1, 0.55, smoothstep(-0.25, 0.9, rel.x / max(half.x, 1)))
  const around = atan(rel.y, rel.x) / (2 * PI) + t * mix(0.03, 0.08, busy)
  // Out from the edge the tone's colours spread, a prism's dispersion; the pointer's glint
  // refracts the same colours.
  const along = clamp(sd / 22, 0, 0.99)
  const refract = rimColor(around + along * 0.6, light)
  let rim = refract
  rim = lmix(rim, AMBER, askP * 0.5)
  rim = lmix(rim, CORAL, errP * 0.7)
  const lineTint = vec3(mix(mix(rim, vec3(1, 0.96, 0.92), 0.35), rim * 0.85, light))
  const rimA =
    (halo * mix(0.28, 0.45, busy) + rimLine * topLeftBias * mix(0.72, 0.58, light)) *
    mix(1, 0.78, light) *
    (1 + 0.4 * doneP) *
    mix(0.6, 1.3, v.aura) *
    auraOn
  color = lmix(color, lmix(rim, lineTint, clamp(rimLine, 0, 1)), clamp(rimA, 0, 0.92))

  // Magnetic rim: the edge nearest the pointer lights up, a white core with the rim tone's
  // colours refracted outward from it.
  let pull = 0
  for (const one of pointers) {
    const d = length(pt - one.at)
    pull = max(pull, exp(-(d * d) / (2 * 150 * 150)) * (1 - clamp(one.gone, 0, 1)))
  }
  const core = exp(-(sd * sd) / (2 * 1.6 * 1.6))
  const bands = exp(-max(sd, 0) / 9) * outside
  const glint = lmix(refract, mix(vec3(1), vec3(0.15, 0.2, 0.35), light), clamp(core, 0, 1))
  const glintA = pull * has * (core * 0.75 + bands * 0.35) * (1 - still * 0.5) * auraOn
  color = lmix(color, glint, clamp(glintA, 0, 0.8))

  // A faint dither, about 0.012 either way, so dark gradients don't band.
  const grain = (hash(p.pixel) - 0.5) * 0.024
  color = vec3(clamp(color + grain, 0, 1))

  return vec4(color, 1)
})

export default shader({ fps: 30, passes: [water, state, sky] })
