import { CUBE_MOVES, FACE_ORDER, applyCubeMoves } from './cubeSolver.js'

export const CUBE_COLORS = {
  white: { name: '白', hex: '#f3f6f2', hue: null },
  yellow: { name: '黄', hex: '#ffdc49', hue: 56 },
  red: { name: '红', hex: '#ee495b', hue: 0 },
  orange: { name: '橙', hex: '#ff9447', hue: 29 },
  green: { name: '绿', hex: '#46d39a', hue: 136 },
  blue: { name: '蓝', hex: '#548ded', hue: 221 },
}

function getColor([r, g, b]) {
  const max = Math.max(r, g, b)
  const range = max - Math.min(r, g, b)
  if (range === 0) return { hue: 0, saturation: 0, light: max }
  const sector = max === r ? (g - b) / range
    : max === g ? 2 + (b - r) / range : 4 + (r - g) / range
  return { hue: (sector * 60 + 360) % 360, saturation: range / max, light: max }
}

function hueDistance(a, b) {
  const diff = Math.abs(a - b)
  return Math.min(diff, 360 - diff)
}

export function classifyCubeFace(samples, centers = {}) {
  const references = Object.entries(CUBE_COLORS).filter(([, color]) => color.hue != null)
    .map(([id, color]) => {
      const sample = centers[id] && getColor(centers[id])
      return { id, hue: sample?.saturation >= 0.25 && hueDistance(sample.hue, color.hue) <= 32 ? sample.hue : color.hue }
    })
  return samples.map((rgb) => {
    const { hue, saturation, light } = getColor(rgb)
    if (light < 45) return null
    if (saturation < 0.22) return light >= 105 ? 'white' : null
    if (saturation < 0.29) return null
    const best = references.map(({ id, hue: reference }) => ({ id, distance: hueDistance(reference, hue) }))
      .sort((a, b) => a.distance - b.distance)
    if (best[0].distance > 48 || best[1].distance - best[0].distance < 4) return null
    return best[0].id
  })
}

export function sameCubeFace(a, b) {
  return !!a && !!b && a.length === 9 && b.length === 9 && a.every((color, index) => color === b[index])
}

export function verificationFaces(before, after, move, finalStep) {
  // Choose a few faces whose combined pattern rules out no turn and all other single turns.
  let alternatives = [before, ...CUBE_MOVES.filter(candidate => candidate !== move)
    .map(candidate => applyCubeMoves(before, [candidate]))]
  const remaining = [...FACE_ORDER]
  const selected = []
  while (alternatives.length && remaining.length) {
    let bestIndex = 0
    let bestCount = -1
    remaining.forEach((face, index) => {
      const count = alternatives.filter(state => !sameCubeFace(state[face], after[face])).length
      if (count > bestCount) {
        bestIndex = index
        bestCount = count
      }
    })
    const [face] = remaining.splice(bestIndex, 1)
    selected.push(face)
    alternatives = alternatives.filter(state => sameCubeFace(state[face], after[face]))
  }
  return finalStep ? [...selected, ...remaining] : selected
}
