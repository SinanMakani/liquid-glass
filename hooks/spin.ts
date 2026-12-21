import {
  PI, abs, buffer, composer, cos, dot, exp, floor, fract, min, mix, mod, normalize, picture, shader,
  shapes, sin, size, smoothstep, table, time, vec2, vec3, vec4,
} from 'claude-code/shader'
import type { Spot } from 'claude-code/shader'

const ICE = vec3(0.56, 0.83, 1)
const EMBER = vec3(1, 0.48, 0.2)

// Seconds for the frame to go round once.
const LAP = 45

// An invented open-wheel race car frame, in inches: X forward, Y left, Z up. A member
// is two nodes, and 1 where it belongs to the ember nose.
const NODES = table([[-13,8,12],[-13,8,23],[-13,-8,12],[-13,-8,23],[4,13,8],[4,13,25],[4,-13,8],[4,-13,25],[19,15,7],[19,15,28],[19,-15,7],[19,-15,28],[40,14,7],[40,14,27],[40,-14,7],[40,-14,27],[55,9,9],[55,9,23],[55,-9,9],[55,-9,23],[74,5,11],[74,5,18],[74,-5,11],[74,-5,18],[17,8,47],[42,8,37],[0,22,9.5],[64,22,9.5],[17,-8,47],[42,-8,37],[0,-22,9.5],[64,-22,9.5]])
const MEMBERS = table([[0,4,0],[1,5,0],[4,8,0],[5,9,0],[8,12,0],[9,13,0],[12,16,0],[13,17,0],[16,20,1],[17,21,1],[0,1,0],[4,5,0],[8,9,0],[12,13,0],[16,17,1],[20,21,1],[1,4,0],[5,8,0],[13,16,0],[17,20,1],[9,24,0],[24,5,0],[13,25,0],[24,25,0],[0,26,0],[4,26,0],[5,26,0],[12,27,0],[16,27,1],[17,27,1],[2,6,0],[3,7,0],[6,10,0],[7,11,0],[10,14,0],[11,15,0],[14,18,0],[15,19,0],[18,22,1],[19,23,1],[2,3,0],[6,7,0],[10,11,0],[14,15,0],[18,19,1],[22,23,1],[3,6,0],[7,10,0],[15,18,0],[19,22,1],[11,28,0],[28,7,0],[15,29,0],[28,29,0],[2,30,0],[6,30,0],[7,30,0],[14,31,0],[18,31,1],[19,31,1],[0,2,0],[1,3,0],[4,6,0],[5,7,0],[8,10,0],[12,14,0],[16,18,1],[17,19,1],[20,22,1],[21,23,1],[24,28,0],[25,29,0],[4,10,0],[8,14,0],[12,18,0]])

// The middle of the picture: over the message box, as the lotus sits in Bloom.
const middle = () =>
  vec2(size.x * (composer.z - composer.x > 0.05 ? (composer.x + composer.z) / 2 : 0.5), size.y * 0.55)

// Isometric: turned about the upright axis, then seen from 35 degrees above with no
// perspective. x and y are points on the screen, z is how far back it is, -1 to 1.
const project = (spot: vec3) => {
  const angle = (mod(time, LAP) / LAP) * 2 * PI
  const c = cos(angle)
  const s = sin(angle)
  const x = spot.x - 30
  const across = x * c - spot.y * s
  const back = x * s + spot.y * c
  const inch = min(size.x, size.y) * 0.0068
  const at = vec2(middle() + vec2(across, (spot.z - 29) * 0.8165 + back * 0.57735) * inch)
  return vec3(at, back / 50)
}

// One corner of a soft-edged line from one spot to another, 7 points either side.
const corner = (vertex: number, from: vec3, to: vec3, bright: number, hot: number) => {
  const a = project(from)
  const b = project(to)
  const along = vec2(normalize(vec2(b.xy - a.xy) + vec2(0.0001, 0)))
  const end = floor(vertex / 2)
  const side = mod(vertex, 2) * 2 - 1
  const at = vec2(mix(a.xy, b.xy, end) + vec2(-along.y, along.x) * side * 7)
  // Far tubes are dimmer, which is what tells front from back with no perspective.
  const near = 1 - 0.32 * (mix(a.z, b.z, end) + 1)
  return { at: vec2((at / size) * 2 - 1), a: vec4(side * 7, bright * near, hot, 0) }
}

const light = (spot: Spot) => {
  const off = abs(spot.a.x)
  const glow = (smoothstep(1.7, 0.5, off) * 0.62 + 0.1 * exp(-off * off * 0.09) * smoothstep(7, 4, off)) * spot.a.y
  return vec4(vec3(mix(ICE, EMBER, spot.a.z) * glow), glow)
}

const frame = buffer({})

const tubes = shapes(
  { count: 4, instances: 75, draw: 'strip', cover: 0.4, into: frame, blend: 'add', clear: true },
  (vertex, instance) => {
    const member = MEMBERS.at(instance)
    return corner(vertex, NODES.at(member.x), NODES.at(member.y), 1 + 0.35 * member.z, member.z)
  },
  light,
)

// Four wheels, each a tire and a rim of 24 straight pieces.
const wheels = shapes(
  { count: 4, instances: 192, draw: 'strip', cover: 0.2, into: frame, blend: 'add' },
  (vertex, instance) => {
    const wheel = floor(instance / 48)
    const radius = mod(instance, 48) < 24 ? 9.5 : 5.5
    const rim = (piece: number) => {
      const turn = (piece / 24) * 2 * PI
      return vec3(floor(wheel / 2) * 64 + radius * cos(turn), mod(wheel, 2) * 54 - 27, 9.5 + radius * sin(turn))
    }
    const piece = mod(instance, 24)
    return corner(vertex, rim(piece), rim(piece + 1), 0.45, 0)
  },
  light,
)

// The turntable: a ring on the floor with a mark every 15 degrees.
const ring = shapes(
  { count: 4, instances: 96, draw: 'strip', cover: 0.2, into: frame, blend: 'add' },
  (vertex, instance) => {
    const isMark = instance >= 72
    const spot = (piece: number, radius: number) =>
      vec3(30 + radius * cos(piece * 2 * PI), radius * sin(piece * 2 * PI), 0)
    const piece = isMark ? (instance - 72) / 24 : instance / 72
    return corner(vertex, spot(piece, isMark ? 53 : 56), spot(isMark ? piece : piece + 1 / 72, 56), 0.32, 0)
  },
  light,
)

// A steady random number from 0 to 1 for each whole number.
const chance = (seed: number) => fract(sin((seed + 0.5) * 12.9898) * 43758.5453)

// Hardware coming down like slow rain: hex nuts, washers and bolts, drawn as the frame
// is. A kind is 30 straight pieces, from one row of STARTS to the same row of ENDS.
const STARTS = table([[1,0,0.4],[0.5,0.87,0.4],[-0.5,0.87,0.4],[-1,0,0.4],[-0.5,-0.87,0.4],[0.5,-0.87,0.4],[1,0,-0.4],[0.5,0.87,-0.4],[-0.5,0.87,-0.4],[-1,0,-0.4],[-0.5,-0.87,-0.4],[0.5,-0.87,-0.4],[1,0,-0.4],[0.5,0.87,-0.4],[-0.5,0.87,-0.4],[-1,0,-0.4],[-0.5,-0.87,-0.4],[0.5,-0.87,-0.4],[0.55,0,0.4],[0.48,0.27,0.4],[0.28,0.48,0.4],[0,0.55,0.4],[-0.27,0.48,0.4],[-0.48,0.27,0.4],[-0.55,0,0.4],[-0.48,-0.27,0.4],[-0.28,-0.48,0.4],[-0,-0.55,0.4],[0.28,-0.48,0.4],[0.48,-0.28,0.4],[1,0,0],[0.94,0.34,0],[0.77,0.64,0],[0.5,0.87,0],[0.17,0.98,0],[-0.17,0.98,0],[-0.5,0.87,0],[-0.77,0.64,0],[-0.94,0.34,0],[-1,0,0],[-0.94,-0.34,0],[-0.77,-0.64,0],[-0.5,-0.87,0],[-0.17,-0.98,0],[0.17,-0.98,0],[0.5,-0.87,0],[0.77,-0.64,0],[0.94,-0.34,0],[0.52,0,0],[0.45,0.26,0],[0.26,0.45,0],[0,0.52,0],[-0.26,0.45,0],[-0.45,0.26,0],[-0.52,0,0],[-0.45,-0.26,0],[-0.26,-0.45,0],[-0,-0.52,0],[0.26,-0.45,0],[0.45,-0.26,0],[0.8,0,1.3],[0.4,0.69,1.3],[-0.4,0.69,1.3],[-0.8,0,1.3],[-0.4,-0.69,1.3],[0.4,-0.69,1.3],[0.8,0,0.8],[0.4,0.69,0.8],[-0.4,0.69,0.8],[-0.8,0,0.8],[-0.4,-0.69,0.8],[0.4,-0.69,0.8],[0.8,0,0.8],[0.4,0.69,0.8],[-0.4,0.69,0.8],[-0.8,0,0.8],[-0.4,-0.69,0.8],[0.4,-0.69,0.8],[0.42,0,-1.3],[0.3,0.3,-1.3],[0,0.42,-1.3],[-0.3,0.3,-1.3],[-0.42,0,-1.3],[-0.3,-0.3,-1.3],[-0,-0.42,-1.3],[0.3,-0.3,-1.3],[0.42,0,-1.3],[0,0.42,-1.3],[-0.42,0,-1.3],[-0,-0.42,-1.3]])
const ENDS = table([[0.5,0.87,0.4],[-0.5,0.87,0.4],[-1,0,0.4],[-0.5,-0.87,0.4],[0.5,-0.87,0.4],[1,0,0.4],[0.5,0.87,-0.4],[-0.5,0.87,-0.4],[-1,0,-0.4],[-0.5,-0.87,-0.4],[0.5,-0.87,-0.4],[1,0,-0.4],[1,0,0.4],[0.5,0.87,0.4],[-0.5,0.87,0.4],[-1,0,0.4],[-0.5,-0.87,0.4],[0.5,-0.87,0.4],[0.48,0.27,0.4],[0.28,0.48,0.4],[0,0.55,0.4],[-0.27,0.48,0.4],[-0.48,0.27,0.4],[-0.55,0,0.4],[-0.48,-0.27,0.4],[-0.28,-0.48,0.4],[-0,-0.55,0.4],[0.28,-0.48,0.4],[0.48,-0.28,0.4],[0.55,0,0.4],[0.94,0.34,0],[0.77,0.64,0],[0.5,0.87,0],[0.17,0.98,0],[-0.17,0.98,0],[-0.5,0.87,0],[-0.77,0.64,0],[-0.94,0.34,0],[-1,0,0],[-0.94,-0.34,0],[-0.77,-0.64,0],[-0.5,-0.87,0],[-0.17,-0.98,0],[0.17,-0.98,0],[0.5,-0.87,0],[0.77,-0.64,0],[0.94,-0.34,0],[1,0,0],[0.45,0.26,0],[0.26,0.45,0],[0,0.52,0],[-0.26,0.45,0],[-0.45,0.26,0],[-0.52,0,0],[-0.45,-0.26,0],[-0.26,-0.45,0],[-0,-0.52,0],[0.26,-0.45,0],[0.45,-0.26,0],[0.52,0,0],[0.4,0.69,1.3],[-0.4,0.69,1.3],[-0.8,0,1.3],[-0.4,-0.69,1.3],[0.4,-0.69,1.3],[0.8,0,1.3],[0.4,0.69,0.8],[-0.4,0.69,0.8],[-0.8,0,0.8],[-0.4,-0.69,0.8],[0.4,-0.69,0.8],[0.8,0,0.8],[0.8,0,1.3],[0.4,0.69,1.3],[-0.4,0.69,1.3],[-0.8,0,1.3],[-0.4,-0.69,1.3],[0.4,-0.69,1.3],[0.3,0.3,-1.3],[0,0.42,-1.3],[-0.3,0.3,-1.3],[-0.42,0,-1.3],[-0.3,-0.3,-1.3],[-0,-0.42,-1.3],[0.3,-0.3,-1.3],[0.42,0,-1.3],[0.42,0,0.8],[0,0.42,0.8],[-0.42,0,0.8],[-0,-0.42,0.8]])

const hardware = shapes(
  { count: 4, instances: 660, draw: 'strip', cover: 0.2, into: frame, blend: 'add' },
  (vertex, instance) => {
    const part = floor(instance / 30)
    const near = chance(part)
    const run = time / mix(21, 11, near) + chance(part + 50)
    const seed = part + mod(floor(run), 32) * 37
    const reach = min(size.x, size.y) * mix(0.0075, 0.0145, near)
    const place = vec2(size.x * chance(seed + 200), mix(size.y + reach * 3, -reach * 3, fract(run)))

    // Tumbles about two axes; metal falls straight, so there is no sway.
    const spin = time * mix(0.35, 0.8, chance(part + 100)) + chance(part + 150) * 2 * PI
    const lean = spin * 0.6 + chance(part + 250) * 2 * PI
    const seen = (spot: vec3) => {
      const x = spot.x * cos(spin) + spot.z * sin(spin)
      const z = spot.z * cos(spin) - spot.x * sin(spin)
      return vec2(place + vec2(x * cos(lean) - spot.y * sin(lean), (x * sin(lean) + spot.y * cos(lean)) * 0.82 + z * 0.57) * reach)
    }
    const row = mod(part, 3) * 30 + mod(instance, 30)
    const from = seen(STARTS.at(row))
    const to = seen(ENDS.at(row))
    const along = vec2(normalize(vec2(to - from) + vec2(0.0001, 0)))
    const side = mod(vertex, 2) * 2 - 1
    const at = vec2(mix(from, to, floor(vertex / 2)) + vec2(-along.y, along.x) * side * 2.5)
    // One part in five is ember.
    const hot = mod(part, 5) < 0.5 ? 1 : 0
    return { at: vec2((at / size) * 2 - 1), a: vec4(side * 2.5, mix(0.22, 0.46, near), hot, 0) }
  },
  spot => {
    const glow = smoothstep(1.4, 0.3, abs(spot.a.x)) * spot.a.y
    return vec4(vec3(mix(ICE, EMBER, spot.a.z) * glow), glow)
  },
)

// Graphite, lit cool from above, with a pool of ice behind the frame and ember that
// goes round with the nose.
const view = (point: vec2) => {
  const uv = vec2(point / size)
  const unit = min(size.x, size.y)
  const ground = mix(vec3(0.06, 0.094, 0.141), vec3(0.027, 0.035, 0.047), smoothstep(0, 0.95, uv.y < 1 ? 1 - uv.y : 0))
  const from = vec2((point - middle()) / unit)
  const front = vec2((point - project(vec3(66, 0, 17)).xy) / unit)
  const pools = vec3(ICE * 0.1 * exp(-dot(from, from) * 9) + EMBER * 0.13 * exp(-dot(front, front) * 60))
  return vec3(min(ground + pools + frame.sample(uv).rgb, 1))
}

// Solid everywhere, so the still drawing underneath never shows beside the turning one.
const page = picture(p => vec4(view(p.point), 1))

export default shader({ fps: 30, passes: [frame, tubes, wheels, ring, hardware, page] })
