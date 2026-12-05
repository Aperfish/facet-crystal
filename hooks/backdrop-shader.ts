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
// Modified 2026-12-05: conversation aura parity with conv-aura.js (the darkAura 'balanced'
// optics: strength, prism, reach and their start, done, ask, error and long-task shapes; the
// home horizon's reach 0.47 at full strength) and ripple-core.js (its 7-stop prismLoop, the
// warm spectrum's sine pairs, the daylight and warm inks, breathing on a flow clock that runs
// at the phase's speed, the dark and light alpha formulas); a resting composer glow on the
// top-right edge and right side in Prism's rim palettes (prism-rim-canvas.js RIM_PALETTES);
// ripple modes off, home only and everywhere; a wallpaper scene sampled through the water.
// Modified 2026-12-06: the water's per-frame constants are named so tools/sync-shader-fps.mjs can
// write the 60 fps file.

import {
  atan,
  buffer,
  composer,
  dt,
  first,
  fresh,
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
  pow,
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
 * rimTone: 0 default, 1 warm, 2 cobalt, 3 iris, 4 amber, 5 mono. aura: the glow's strength,
 * 0.7 being Prism's ambientIntensity 100. pulse: a counter the mod steps once per event.
 * kind packs the latest event's kind with the mode (backdrop.js `packKind`):
 *   kind = event + 6 * mode, event 0..5 (1 error, 2 done, 3 ask, 4 start, 5 longDone),
 *   mode = (2 - ripples) + 3 * home + 6 * wallpaper, ripples 0 off, 1 home only, 2 everywhere.
 * Mode 0 is the old look: ripples everywhere, a conversation, no wallpaper.
 */
const v = values({
  palette: [0, 1],
  scheme: [0, 2],
  work: [0, 2],
  context: [0, 1],
  rimTone: [0, 5],
  aura: [0, 1],
  pulse: [0, 1000],
  kind: [0, 71],
})

/**
 * Colour loops, each a run of rows: Prism's blueLoop and 7-stop prismLoop, the daylight ink,
 * the page colours, then the rim palettes, each tone four dark stops and four light ones.
 */
const LOOPS = table([
  // 0: blueLoop (ZENITH_BLUE, lmix(DEEP_SPACE_BLUE, ZENITH_BLUE, .84), SKY_BLUE, lmix(SKY, HAZE, .35))
  [0.192, 0.525, 1.0],
  [0.177, 0.483, 0.921],
  [0.361, 0.776, 0.988],
  [0.522, 0.816, 0.992],
  // 4: prismLoop (cobalt, iris, coral, amber, coral, iris, sky)
  [0.259, 0.522, 0.957],
  [0.608, 0.447, 0.796],
  [0.94, 0.4, 0.48],
  [0.95, 0.64, 0.32],
  [0.94, 0.4, 0.48],
  [0.608, 0.447, 0.796],
  [0.361, 0.776, 0.988],
  // 11: daylightInkLoop (DAY_COBALT, DAY_IRIS, DAY_CORAL, DAY_AMBER, DAY_CERULEAN)
  [0.145, 0.388, 0.922],
  [0.486, 0.227, 0.929],
  [0.918, 0.263, 0.208],
  [0.851, 0.467, 0.024],
  [0.008, 0.518, 0.78],
  // 16: page colours (obsidian dark, obsidian light, warm dark, warm light), as palettes.js surface-0
  [0.035, 0.035, 0.043],
  [0.91, 0.933, 0.965],
  [0.071, 0.067, 0.063],
  [0.929, 0.91, 0.867],
  // 20: rim palettes (prism-rim-canvas.js RIM_PALETTES), in RIM_TONES order.
  // default: dark, then light
  [0.259, 0.522, 0.957],
  [0.608, 0.447, 0.796],
  [0.918, 0.263, 0.208],
  [0.984, 0.737, 0.016],
  [0.145, 0.388, 0.922],
  [0.486, 0.227, 0.929],
  [0.918, 0.263, 0.208],
  [0.851, 0.467, 0.024],
  // warm: dark, then light
  [0.965, 0.741, 0.376],
  [0.941, 0.639, 0.494],
  [0.851, 0.467, 0.341],
  [0.941, 0.639, 0.494],
  [0.604, 0.204, 0.071],
  [0.761, 0.349, 0.204],
  [0.851, 0.467, 0.341],
  [0.851, 0.467, 0.024],
  // cobalt: dark, then light
  [0.486, 0.886, 1],
  [0.259, 0.522, 0.957],
  [0.106, 0.286, 0.698],
  [0.259, 0.522, 0.957],
  [0.114, 0.306, 0.847],
  [0.145, 0.388, 0.922],
  [0.008, 0.518, 0.78],
  [0.22, 0.741, 0.973],
  // iris: dark, then light
  [0.867, 0.839, 0.996],
  [0.647, 0.541, 0.973],
  [0.427, 0.157, 0.851],
  [0.647, 0.541, 0.973],
  [0.357, 0.129, 0.714],
  [0.486, 0.227, 0.929],
  [0.545, 0.361, 0.965],
  [0.659, 0.333, 0.969],
  // amber: dark, then light
  [0.992, 0.902, 0.541],
  [0.949, 0.722, 0.294],
  [0.851, 0.467, 0.024],
  [0.949, 0.722, 0.294],
  [0.573, 0.251, 0.055],
  [0.706, 0.325, 0.035],
  [0.851, 0.467, 0.024],
  [0.961, 0.62, 0.043],
  // mono: dark, then light
  [0.886, 0.91, 0.941],
  [0.58, 0.639, 0.722],
  [0.392, 0.455, 0.545],
  [0.58, 0.639, 0.722],
  [0.118, 0.161, 0.231],
  [0.2, 0.255, 0.333],
  [0.392, 0.455, 0.545],
  [0.58, 0.639, 0.722],
])

/** Where each loop starts in LOOPS. */
const OB_BASE = 0
const OB_PRISM = 4
const DAY_INK = 11
const PAGE = 16
const RIM = 20

/** The warm spectrum (ripple-core.js spectrum 1): base and prism sine pairs, and its inks. */
const WARM_BASE_A = vec3(0.675, 0.352, 0.252)
const WARM_BASE_B = vec3(0.851, 0.467, 0.341)
const WARM_PRISM_B = vec3(0.933, 0.682, 0.365)
const DAY_COBALT = vec3(0.145, 0.388, 0.922)
const DAY_CERULEAN = vec3(0.008, 0.518, 0.78)
const DAY_TERRACOTTA = vec3(0.761, 0.349, 0.204)
const DAY_AMBER = vec3(0.851, 0.467, 0.024)
const DAY_SIENNA = vec3(0.635, 0.247, 0.141)
const IRIS = vec3(0.608, 0.447, 0.796)
const WARM_IRIS = vec3(0.62, 0.45, 0.78)
const AMBER = vec3(0.984, 0.737, 0.016)
/** Semantic colours (_H_SEM_D, _H_SEM_L): awaiting a decision, an error, a long task done. */
const ASK_D = vec3(0.949, 0.722, 0.294)
const ASK_L = vec3(0.851, 0.467, 0.024)
const ERR_D = vec3(0.851, 0.345, 0.365)
const ERR_L = vec3(0.863, 0.149, 0.149)
const JADE_D = vec3(0.314, 0.745, 0.576)
const JADE_L = vec3(0.02, 0.588, 0.412)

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

/** One loop of `n` stops from `LOOPS`, starting at row `base`, at phase `x`. */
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

/** 1 when the rounded `kind` is `k`, else 0. */
function isKind(kind: number, k: number): number {
  return 1 - step(0.5, abs(kind - k))
}

/** A pulse's envelope: a quick swell, then an exponential fade, as motion-engine.js damps. */
function envelope(age: number, rate: number): number {
  return smoothstep(0, 0.08, age) * exp(-age * rate)
}

/** conv-aura.js's eased fall: 1 as the phase starts, 0 once `seconds` have passed. */
function fall(age: number, seconds: number, power: number): number {
  return pow(clamp(1 - age / seconds, 0, 1), power)
}

/**
 * State, three texels, each fading or easing by itself; nothing waits for the next turn.
 * 0: the last pulse counter seen, then the seconds since an error, a finished turn, a question.
 * 1: the seconds since a reply started and since a long task finished, the flow clock (Prism's
 *    time, which runs at the phase's speed), and last frame's packed `kind`.
 * 2: the settled mode, then home, wallpaper and ripples, each eased from 0 to 1.
 */
const state: Buffer = buffer({ size: [3, 1], float: 32, filter: 'nearest' }, p => {
  const s = vec4(state.at(vec2(0, 0)))
  const s2 = vec4(state.at(vec2(1, 0)))
  const s3 = vec4(state.at(vec2(2, 0)))
  const col = floor(p.cell.x + 0.5)
  const target = floor(v.pulse + 0.5)
  const code = floor(v.kind + 0.5)
  const modeNow = floor(code / 6 + 0.001)
  if (first || fresh) {
    const home0 = mod(floor(modeNow / 3 + 0.001), 2)
    const wall0 = min(floor(modeNow / 6 + 0.001), 1)
    const ripples0 = 2 - mod(modeNow, 3)
    const rip0 = step(1.5, ripples0) + isKind(ripples0, 1) * home0
    const flow0 = first ? 12 : max(s2.z, 12)
    return vec4(
      vec4(target, 9, 9, 9) * isKind(col, 0) +
        vec4(9, 9, flow0, v.kind) * isKind(col, 1) +
        vec4(modeNow, home0, wall0, rip0) * isKind(col, 2),
    )
  }
  // The packed value eases between codes, so read it only once it has stopped on one.
  const steady = (1 - step(0.02, abs(v.kind - s2.w))) * (1 - step(0.2, abs(v.kind - code)))
  const mode = mix(s3.x, modeNow, steady)
  const home = mod(floor(mode / 3 + 0.001), 2)
  const wall = min(floor(mode / 6 + 0.001), 1)
  const ripples = 2 - mod(mode, 3)
  const rippleOn = step(1.5, ripples) + isKind(ripples, 1) * home
  const ahead = v.pulse - s.x
  // The counter eases toward its new value: fire once it is nearly there and the kind has
  // settled, never on a step back.
  const fire = step(0.9, ahead) * steady
  const kind = code - 6 * modeNow
  // A long task's finish is a done as well: its glow, plus the echo.
  const pick = vec3(isKind(kind, 1), min(isKind(kind, 2) + isKind(kind, 5), 1), isKind(kind, 3))
  const pick2 = vec2(isKind(kind, 4), isKind(kind, 5))
  let ages = vec3(min(vec3(s.y, s.z, s.w) + dt, 9))
  ages = vec3(mix(ages, vec3(0), pick * fire))
  let ages2 = vec2(min(vec2(s2.x, s2.y) + dt, 9))
  ages2 = vec2(mix(ages2, vec2(0), pick2 * fire))
  const settled = fire + step(0.5, -ahead)
  const last = mix(s.x, target, min(settled, 1))
  // Prism's speeds: 0.72 at rest in a conversation, 1.45 while it runs, 1.95 as a reply
  // starts, 1 on the home screen.
  const busy = clamp(v.work, 0, 1)
  const starting = 1 - step(1.15, s2.x)
  const speed = mix(mix(0.72, 1.45, busy) + 0.5 * starting, 1, s3.y)
  const flow = s2.z + dt * speed * (1 - still)
  const was = vec3(s3.y, s3.z, s3.w)
  const ease = vec3(min(vec3(dt * 2.5, dt * 2, dt * 3), 1))
  const eased = vec3(was + (vec3(home, wall, rippleOn) - was) * ease)
  return vec4(
    vec4(last, ages) * isKind(col, 0) +
      vec4(ages2, flow, v.kind) * isKind(col, 1) +
      vec4(mode, eased) * isKind(col, 2),
  )
})

/**
 * The water: height in x, last frame's height in y. A press drops one bold wave and a moving
 * pointer stirs a faint trail; the damping takes both out within a second or so. Pointers
 * stir it only where the ripple mode lets them (state texel 2's w).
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
  const stir = step(0.5, state.at(vec2(2, 0)).w)
  for (const one of pointers) {
    const d = length(p.point - one.at)
    const isNew = one.down * (1 - step(0.000001, one.age))
    const press = isNew * exp(-(d * d) / (2 * 9 * 9)) * 1.1
    const speed = min(length(one.at - one.was) / 18, 1)
    const trail = (1 - one.down) * (1 - step(0.000001, one.gone)) * speed * exp(-(d * d) / (2 * 7 * 7)) * TRAIL
    next = next - (press + trail) * stir
  }
  next = clamp(next, -1.5, 1.5) * (1 - still)
  return vec4(next, here.x, 0, 0)
})

/**
 * The rim's colours at phase `x`, from Prism's rim palettes: the tone `rimTone` names, its dark
 * stops or its light ones. The default tone follows the palette, Prism's prism stops on
 * obsidian and its warm stops on warm. A tone or scheme change swaps the stops at once.
 */
function rimColor(x: number, light: number): vec3 {
  const eff = v.rimTone + v.palette * max(0, 1 - v.rimTone)
  return loopN(RIM + floor(eff + 0.5) * 8 + 4 * step(0.5, light), 4, x)
}

const sky = picture(p => {
  const pulses = vec4(state.at(vec2(0, 0)))
  const turns = vec4(state.at(vec2(1, 0)))
  const modes = vec4(state.at(vec2(2, 0)))
  const homeE = modes.y
  const wallE = modes.z
  const rippleE = modes.w
  // Prism's clock: it runs at the phase's speed, and stands still under Reduce Motion.
  const t = turns.z * (1 - still)
  const uv = vec2(p.uv)
  const pt = vec2(p.point)

  // Water: its normals refract what lies under it, the wallpaper, horizon and dot field.
  const texel = vec2(1 / max(water.size, vec2(1)))
  const nx = water.sample(uv + vec2(texel.x, 0)).x - water.sample(uv - vec2(texel.x, 0)).x
  const ny = water.sample(uv + vec2(0, texel.y)).x - water.sample(uv - vec2(0, texel.y)).x
  const wet = (1 - still) * rippleE
  const refr = vec2(clamp(vec2(nx, ny), -1, 1) * 0.016 * wet)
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
  // With a wallpaper the whole scene shows, bent by the water; without one, the page colour.
  const wallpaper = vec3(vec4(scene.sample(wuv)).rgb)
  const ground = vec3(mix(mix(page, sampled, follows), wallpaper, wallE))

  const errP = envelope(pulses.y, 4.2) // about 900 ms
  const doneP = envelope(pulses.z, 2.7) // about 1.4 s
  const askP = envelope(pulses.w, 1.5) // a slower warm hint
  const startP = envelope(turns.x, 1.7) // about 1.2 s
  const longP = envelope(turns.y, 0.95) // about 2.5 s

  const busy = clamp(v.work, 0, 1)
  const tool = clamp(v.work - 1, 0, 1)
  // aura 0.7 is ambientIntensity 100; above it the glow runs a little hotter than Prism's.
  const amb = clamp(v.aura / 0.7, 0, 1.43)
  // At aura 0 the rim and the pulse waves are off, not merely dimmed.
  const auraOn = smoothstep(0, 0.08, v.aura)

  // conv-aura.js optics, darkAura 'balanced' on dark and Prism's light levels on light.
  const startArc = (1 - step(1.15, turns.x)) * sin(clamp(turns.x / 1.15, 0, 1) * PI)
  const doneW = smoothstep(0, 0.06, pulses.z) * fall(pulses.z, 1.4, 2.1)
  const longW = smoothstep(0, 0.06, turns.y) * fall(turns.y, 2.4, 1.6)
  const errW = smoothstep(0, 0.04, pulses.y) * fall(pulses.y, 0.9, 2.2)
  const askW = smoothstep(0, 0.1, pulses.w) * fall(pulses.w, 3.2, 1.4)
  const sBase = mix(mix(0.46, 0.52, light), mix(0.6, 0.64, light), busy)
  const pBase = mix(mix(0.5, 0.26, light), mix(0.8, 0.7, light), busy)
  const rBase = mix(mix(0.2, 0.16, light), mix(0.25, 0.22, light), busy)
  // The strength's own slow sway, on the wall clock as conv-aura.js has it.
  const sway = mix(mix(0.024, 0.035, busy), mix(0.038, 0.045, busy), light) * sin(time * mix(1.8, 2.1, busy)) * (1 - still)
  let sConv =
    sBase +
    sway +
    (mix(0.74, 0.78, light) - sBase) * startArc +
    (mix(0.38, 0.7, light) - sBase) * doneW +
    (mix(0.36, 0.62, light) - sBase) * longW
  sConv = mix(sConv, mix(0.22, 0.42, light), askW) * (1 - 0.6 * errW)
  let pConv = pBase + (0.74 - pBase) * startArc + (0.76 - pBase) * doneW + (0.52 - pBase) * longW
  pConv = mix(pConv, 0.32, askW)
  let rConv = rBase + (0.26 - rBase) * startArc + (0.24 - rBase) * max(doneW, longW)
  rConv = mix(rConv, 0.18, askW)
  // The home screen: the default horizon (reach 0.47, full strength, no prism).
  const str = clamp(mix(sConv, 1, homeE), 0, 1) * amb
  const prism = clamp(mix(pConv, 0, homeE), 0, 1)
  const reach = mix(rConv + 0.02 * v.context, 0.47, homeE)
  const breath = mix(0.46 + 0.24 * sin(t * 1.15) + 0.06 * sin(t * 2.05 + 0.9), 0.58, still)
  const inten = clamp(breath * (0.55 + 0.45 * min(str, 1)), 0, 1)
  const pres = pow(max(str, 0.0001), 0.78)

  // Horizon glow, ripple-core.js's HORIZON_FRAGMENT_SHADER, its reach a share of the window.
  const y = wuv.y / max(reach, 0.05)
  const wA = sin(wuv.x * 5.2 - t * 0.68)
  const wB = sin(wuv.x * 8.6 + t * 0.46 + 1.4)
  const cu = 0.5 + 0.32 * wA + 0.18 * wB
  const xE = mix(0.35, 1, smoothstep(0, 0.3, wuv.x) * (1 - smoothstep(0.7, 1, wuv.x)))
  const jW = (wA * 0.65 + wB * 0.35) * 0.24
  const jut = (fbm3(vec2(wpt.x / 220 + t * 0.18, t * 0.11)) - 0.5) * 0.68 + jW
  const h = max(y + 0.216 * jut, 0)
  const glow = exp(-h * h * 4) * (0.76 + 0.42 * cu) * xE
  const feather = 1 - smoothstep(1.15, 1.58, y - 0.15)

  // One noise field, warped by slow sines, stands in for Prism's warp and both phase noises.
  const q = vec2(wuv * vec2(1.6, 1) + 0.045 * vec2(sin(wuv.y * 4 + t * 0.16), sin(wuv.x * 3 - t * 0.13)))
  const n = fbm3(q * 3 + t * 0.16)
  const rawField = (1 - exp(-1.8 * glow * (0.75 + 0.45 * n))) * 1.13
  const hot = 0.75 * smoothstep(0.65, 1, rawField)
  const field = rawField * feather

  const basePhase = wuv.x * 0.9 + t * 0.15 + 0.22 * n
  const prismPhase = wuv.x * 1.18 - t * 0.18 + 0.28 * n + 0.14 * y
  const wBase = 0.5 + 0.5 * sin(basePhase * 2 * PI)
  const wPrism = 0.5 + 0.5 * sin(prismPhase * 2 * PI)
  // The semantic colour an ask, an error or a long task's finish lays over the spectrum.
  const semSum = askW + errW + longW
  const semW = clamp(semSum, 0, 1) * auraOn
  const semD = vec3((ASK_D * askW + ERR_D * errW + JADE_D * longW) / max(semSum, 0.001))
  const semL = vec3((ASK_L * askW + ERR_L * errW + JADE_L * longW) / max(semSum, 0.001))

  // Dark: blueLoop and prismLoop on obsidian, the warm sine pairs on warm.
  let darkBase = vec3(mix(loopN(OB_BASE, 4, basePhase), mix(WARM_BASE_A, WARM_BASE_B, wBase), v.palette))
  let darkPrism = vec3(
    mix(loopN(OB_PRISM, 7, prismPhase), mix(WARM_BASE_B, WARM_PRISM_B, 0.5 + 0.5 * sin(prismPhase * 2 * PI + 1.1)), v.palette),
  )
  darkBase = vec3(mix(darkBase, semD, semW))
  darkPrism = vec3(mix(darkPrism, semD, semW))
  const wing = smoothstep(0.04, 0.34, field) * (1 - 0.18 * smoothstep(0.76, 0.99, field))
  const caustics = 0.62 + 0.38 * smoothstep(-0.24, 0.26, jut)
  const tinted = vec3(mix(darkBase, darkPrism, clamp(prism * 1.45, 0, 1)) * (0.86 + 0.28 * wing * caustics))
  // A nearly full context leans amber.
  const full = smoothstep(0.75, 0.95, v.context)
  const fill = vec3(mix(tinted, AMBER, full * 0.3) * (1 + 0.28 * hot + 0.12 * tool) * mix(0.92, 1.24, inten))
  const alphaD = clamp(field * 0.56 * mix(0.68, 1.24, inten) * pres, 0, 0.9)

  // Light: the daylight ink loop washed over cobalt and cerulean; terracotta inks on warm.
  const washPh = wuv.x * 3.1 + t * 0.48 + 1.3 * n
  const sw = 0.5 + 0.5 * sin(washPh)
  const warmInk = vec3(mix(DAY_AMBER, DAY_SIENNA, sw))
  let ink = vec3(mix(loopN(DAY_INK, 5, prismPhase), mix(DAY_TERRACOTTA, warmInk, 0.45 + 0.45 * wPrism), v.palette))
  let wash = vec3(mix(mix(DAY_COBALT, DAY_CERULEAN, sw), mix(DAY_TERRACOTTA, warmInk, 0.45 + 0.45 * wBase), v.palette))
  ink = vec3(mix(ink, semL, semW))
  wash = vec3(mix(wash, semL, semW))
  const causticsL = 0.48 + 0.52 * smoothstep(-0.24, 0.26, jut)
  const dichroic = clamp((0.48 + 0.46 * prism) * (0.58 + 0.42 * causticsL), 0, 0.94)
  const inkRgb = vec3(mix(mix(wash, ink, dichroic), AMBER * 0.8, full * 0.2) * (1 - 0.12 * hot))
  const presL = pow(min(pres, 1), 0.68)
  const alphaL = clamp(field * 0.66 * mix(1.02, 1.62, inten) * presL, 0, 0.84)

  const alpha = mix(alphaD, alphaL, light)
  let color = vec3(mix(ground, mix(film(fill), inkRgb, light), alpha))

  // Halftone dots, bottom weighted, where the glow thins out.
  const ps = 1 / (0.55 + wuv.y)
  let g = vec2((wpt.x - size.x * 0.5) * ps, size.y * log(0.55 + wuv.y))
  g = vec2(g.x, g.y + 10 * sin(g.x * 0.007 + t * 0.42) + 3.2 * sin(g.x * 0.019 - t * 0.28) - t * 1.5)
  const dist = length(fract(g / 7) - 0.5)
  const aa = clamp(fwidth(dist) * 1.15, 0.035, 0.14)
  const mask = smoothstep(0.3, 0.55, field) * (1 - smoothstep(0.7, 0.98, field)) * 0.8 * smoothstep(0.12, 0.32, -jut)
  const r = 0.08 + 0.16 * mask
  const dotA = (1 - smoothstep(r - aa, r + aa * 0.35, dist)) * mask
  const dotMix = clamp(prism * 1.25 * (0.45 + 0.55 * caustics), 0, 0.78)
  const dotD = vec3(mix(min(fill * 1.6, vec3(1)), min(darkPrism * 1.22 + 0.08, vec3(1)), dotMix))
  const dotL = vec3(mix(wash * 0.86, ink * 0.92, clamp(0.26 + dotMix * 0.68, 0, 0.9)))
  const dotAlpha = mix(dotA * sqrt(alphaD) * 0.78, dotA * (0.52 + 0.44 * sqrt(alphaL)) * presL, light)
  color = vec3(mix(color, mix(dotD, dotL, light), clamp(dotAlpha, 0, 0.88)))

  // A soft glow down the left edge, which shows through the frosted sidebar.
  const ex = pt.x / 420
  const ey = (uv.y - 0.38) / 0.76
  const edge = exp(-(ex * ex + ey * ey) * 2.2) * mix(0.2, 0.1, light) * min(amb, 1)
  color = vec3(mix(color, vec3(mix(IRIS, WARM_IRIS, v.palette)), edge))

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
  const surgeTone = vec3(mix(darkPrism, ink, light))
  color = lmix(color, film(surgeTone * mix(1.35, 0.95, light)), clamp(surgeA, 0, 0.7))

  const echoFront = turns.y * 0.42
  const echoBack = (turns.y - 0.38) * 0.42
  const echoW = 0.03 + 0.03 * turns.y
  const echo =
    exp(-((fd - echoFront) * (fd - echoFront)) / (echoW * echoW)) +
    0.6 * step(0, echoBack) * exp(-((fd - echoBack) * (fd - echoBack)) / (echoW * echoW))
  const echoA = echo * longP * mix(0.42, 0.3, light) * motion
  const echoTone = vec3(mix(mix(darkPrism, vec3(1), 0.3), ink, light))
  color = lmix(color, film(echoTone * mix(1.3, 0.95, light)), clamp(echoA, 0, 0.6))

  // The water's normals also tint the light a little, red one way and blue the other.
  const bend = clamp(nx + ny, -1, 1) * mix(0.06, 0.04, light) * wet
  const sheen = clamp(length(vec2(nx, ny)), 0, 1) * mix(0.05, 0.03, light) * wet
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
  // At rest Prism keeps a soft glow on the top-right edge and down the right side.
  const rx = clamp(rel.x / max(half.x, 1), -1.2, 1.2)
  const ry = clamp(rel.y / max(half.y, 1), -1.2, 1.2)
  const restW = smoothstep(-0.3, 1, rx * 0.75 + ry * 0.45 + 0.15)
  const restHalo = exp(-max(sd, 0) / 13) * outside * has
  const restBreath = mix(0.84 + 0.16 * sin(time * 1.3), 1, still)
  const around = atan(rel.y, rel.x) / (2 * PI) + t * mix(0.03, 0.08, busy)
  // Out from the edge the tone's colours spread, a prism's dispersion; the pointer's glint
  // refracts the same colours.
  const along = clamp(sd / 22, 0, 0.99)
  const refract = rimColor(around + along * 0.6, light)
  let rim = refract
  rim = vec3(mix(rim, AMBER, askP * 0.5))
  rim = vec3(mix(rim, vec3(mix(ERR_D, ERR_L, light)), errP * 0.7))
  const lineTint = vec3(mix(mix(rim, vec3(1, 0.96, 0.92), 0.35), rim * 0.85, light))
  const lineW = mix(0.22, 1, restW) * restBreath
  const rimA =
    (halo * mix(0.1, 0.45, busy) + restHalo * restW * 0.3 * restBreath + rimLine * lineW * mix(0.72, 0.58, light)) *
    mix(1, 0.78, light) *
    (1 + 0.4 * doneP) *
    min(amb, 1.2) *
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

export default shader({ fps: 30, passes: [state, water, sky] })
