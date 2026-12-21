import {
  PI, abs, composer, cos, dot, floor, fract, fwidth, max, min, mix, mod, picture, pow, scene,
  shader, shapes, sin, size, smoothstep, time, vec2, vec3, vec4,
} from 'claude-code/shader'

// Seconds for the lotus to go round once: slow enough to read over.
const LAP = 45

// The lotus, turned about its middle. It sits over the middle of the message box,
// so it stays with the chat as the sidebar opens and closes.
const lotus = (point: vec2) => {
  const across = composer.z - composer.x > 0.05 ? (composer.x + composer.z) / 2 : 0.5
  const from = vec2(point - vec2(size.x * across, size.y * 0.52))
  const angle = (mod(time, LAP) / LAP) * 2 * PI
  const c = cos(angle)
  const s = sin(angle)
  const turned = vec2(c * from.x - s * from.y, s * from.x + c * from.y)
  const paint = vec3(scene.sample(vec2(turned / size + 0.5)).rgb)

  // The light stays put while the lotus turns: blue from the upper right, plum
  // at the lower left. The page is lightest at the top and falls to near black.
  const side = smoothstep(-0.32, 0.32, dot(from, vec2(0.7, 0.7)) / min(size.x, size.y))
  const cast = vec3(mix(vec3(1.22, 0.84, 0.94), vec3(0.9, 1.06, 1.05), side))
  const foot = vec3(mix(vec3(0.62, 0.62, 0.7), vec3(1.25, 1.3, 1.35), smoothstep(0, 1, point.y / size.y)))
  const lit = vec3(paint * mix(foot, cast, smoothstep(0.24, 0.4, paint.b)))
  return vec3(min(lit, 1))
}

// Solid everywhere, so the still drawing underneath never shows beside the turning one.
const page = picture(p => vec4(lotus(p.point), 1))

// A steady random number from 0 to 1 for each whole number.
const chance = (seed: number) => fract(sin((seed + 0.5) * 12.9898) * 43758.5453)

// Loose petals coming down like slow rain. Near ones are larger, quicker and clearer.
// Each is a curled strip that rocks and tips as it sways, and starts somewhere new
// every time it comes round.
const petals = shapes(
  { count: 16, instances: 42, draw: 'strip', cover: 0.1 },
  (vertex, instance) => {
    const near = chance(instance)
    const run = time / mix(24, 13, near) + chance(instance + 50)
    const seed = instance + mod(floor(run), 32) * 37
    const reach = min(size.x, size.y) * mix(0.0095, 0.019, near)
    const beat = time * mix(0.5, 0.95, chance(instance + 150)) + chance(instance + 100) * 2 * PI
    const place = vec2(
      size.x * chance(seed + 200) + sin(beat) * reach * 3,
      mix(size.y + reach * 3, -reach * 3, fract(run)) + cos(beat * 2) * reach * 0.5,
    )

    const u = mod(vertex, 2) * 2 - 1
    const v = floor(vertex / 2) / 7
    const curl = (v - 0.35) * (v - 0.35) * 1.3
    const roll = sin(beat * 0.7) * 0.95
    const tip = sin(beat) * 0.6
    const x = u * 0.8 * cos(roll) + curl * sin(roll)
    const z = curl * cos(roll) - u * 0.8 * sin(roll)
    const y = (v * 2 - 1) * cos(tip) - z * sin(tip)
    const heading = chance(seed + 300) * 2 * PI + sin(beat * 0.5) * 0.9
    const c = cos(heading)
    const s = sin(heading)
    const at = vec2(place + vec2(x * c - y * s, x * s + y * c) * reach)
    return { at: vec2((at / size) * 2 - 1), a: vec4(u, v, near, abs(cos(roll) * cos(tip))) }
  },
  spot => {
    const u = spot.a.x
    const v = spot.a.y
    // A lotus petal: rounded at the base and drawn out to a point.
    const wide = pow(v, 0.7) * (1 - v) * 2.35
    const edge = wide - abs(u)
    const shape = smoothstep(0, max(fwidth(edge) * 1.8, 0.001), edge)
    // The lotus's own colors: violet at the base, blue, then sky at the rim.
    const body = vec3(mix(vec3(0.47, 0.36, 0.72), vec3(0.45, 0.52, 0.97), smoothstep(0, 0.5, v)))
    const rim = max(smoothstep(0.55, 1, v), smoothstep(0.22, 0, edge) * 0.8)
    const color = vec3(mix(body, vec3(0.58, 0.76, 1), rim) * (0.72 + 0.3 * spot.a.w))
    const alpha = shape * mix(0.4, 0.74, spot.a.z)
    return vec4(vec3(color * alpha), alpha)
  },
)

export default shader({ fps: 30, passes: [page, petals] })
