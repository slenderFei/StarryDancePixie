import { CUBE_MOVES, FACE_ORDER, applyCubeMoves } from './cubeSolver.js'

const CLOCKWISE = [6, 3, 0, 7, 4, 1, 8, 5, 2]
const MIN_USABLE_CELLS = 5

function matchesPattern(pattern, observed, allowRotations) {
  if (!allowRotations) return observed.every((color, index) => color == null || color === pattern[index])
  let rotated = pattern
  for (let turn = 0; turn < 4; turn += 1) {
    if (observed.every((color, index) => color == null || color === rotated[index])) return true
    rotated = CLOCKWISE.map(index => rotated[index])
  }
  return false
}

export function createCubeLiveCandidates(before) {
  return [
    { move: null, faces: before },
    ...CUBE_MOVES.map(move => ({ move, faces: applyCubeMoves(before, move) })),
  ]
}

export function matchCubeObservation(candidates, observed, canonicalFace) {
  if (!Array.isArray(observed) || observed.length !== 9 || observed[4] == null || !candidates.length) return null
  const usableCount = observed.filter(color => color != null).length
  if (usableCount < MIN_USABLE_CELLS) return null
  const face = FACE_ORDER.find(name => candidates[0].faces[name][4] === observed[4])
  if (!face || (canonicalFace && canonicalFace !== face)) return null
  const matches = candidates.filter(candidate => matchesPattern(candidate.faces[face], observed, !canonicalFace))
  return { face, usableCount, matches }
}

export function chooseCubeCheckFace(candidates, expectedMove, excluded = []) {
  const expected = candidates.find(candidate => candidate.move === expectedMove)
  if (!expected) return null

  let bestFace = null
  let bestGain = 0
  for (const face of FACE_ORDER) {
    if (excluded.includes(face)) continue
    const gain = candidates.filter(candidate => !matchesPattern(candidate.faces[face], expected.faces[face], true)).length
    if (gain <= bestGain) continue
    bestFace = face
    bestGain = gain
  }
  return bestFace
}

export function invertCubeMove(move) {
  if (!move || move.endsWith('2')) return move
  return move.endsWith("'") ? move.slice(0, -1) : move + "'"
}
