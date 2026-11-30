import { DEFAULT_CUBE_COLORS, FACE_ORDER, validateCubeFaces } from './cubeSolver.js'

const COLORS = Object.values(DEFAULT_CUBE_COLORS)
const CLOCKWISE = [6, 3, 0, 7, 4, 1, 8, 5, 2]

function faceRotations(colors) {
  const variants = new Map()
  let current = colors
  for (let turn = 0; turn < 4; turn += 1) {
    const key = current.join(',')
    if (!variants.has(key)) variants.set(key, current)
    current = CLOCKWISE.map(index => current[index])
  }
  return [...variants.values()]
}

export function resolveCubeScanOrientation(faces) {
  const original = validateCubeFaces(faces)

  // Rotation leaves centers and color totals unchanged, so invalid counts cannot be repaired.
  if (FACE_ORDER.some(face => !Array.isArray(faces?.[face]) || faces[face].length !== 9)) return original
  if (new Set(FACE_ORDER.map(face => faces[face][4])).size !== 6) return original
  const colors = FACE_ORDER.flatMap(face => faces[face])
  if (COLORS.some(color => colors.filter(sticker => sticker === color).length !== 9)) return original

  const rotations = FACE_ORDER.map(face => faceRotations(faces[face]))
  const candidate = {}
  let resolved = original.valid ? { ...original, faces } : null

  // There are at most four orientations for each of the six faces.
  function findSolutions(depth) {
    if (depth === FACE_ORDER.length) {
      const validation = validateCubeFaces(candidate)
      if (!validation.valid) return false
      if (resolved?.facelets === validation.facelets) return false
      if (resolved) return true
      resolved = { ...validation, faces: { ...candidate } }
      return false
    }
    for (const rotation of rotations[depth]) {
      candidate[FACE_ORDER[depth]] = rotation
      if (findSolutions(depth + 1)) return true
    }
    return false
  }

  if (findSolutions(0)) {
    return { valid: false, ambiguous: true, message: '有多个可能的色块排列。请按各面的朝上颜色提示重新对齐后补拍。' }
  }
  return resolved || original
}
