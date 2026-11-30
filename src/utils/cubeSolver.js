import Cube from 'cubejs'

export const FACE_ORDER = ['U', 'R', 'F', 'D', 'L', 'B']
export const CUBE_MOVES = FACE_ORDER.flatMap(face => [face, `${face}'`, `${face}2`])
export const DEFAULT_CUBE_COLORS = {
  U: 'white', R: 'red', F: 'green', D: 'yellow', L: 'orange', B: 'blue',
}

const cubeColors = Object.values(DEFAULT_CUBE_COLORS)
const solvedFacelets = new Cube().asString()

export function facesToFacelets(faces) {
  const centerFaces = Object.fromEntries(FACE_ORDER.map(face => [faces[face][4], face]))
  return FACE_ORDER.flatMap(face => faces[face].map(color => centerFaces[color])).join('')
}

function faceletsToFaces(facelets, centerColors) {
  return Object.fromEntries(FACE_ORDER.map((face, index) => [
    face,
    Array.from(facelets.slice(index * 9, index * 9 + 9), letter => centerColors[letter]),
  ]))
}

function permutationParity(pieces) {
  let parity = 0
  for (let i = 1; i < pieces.length; i += 1) {
    for (let j = 0; j < i; j += 1) {
      if (pieces[j] > pieces[i]) parity ^= 1
    }
  }
  return parity
}

export function validateCubeFaces(faces) {
  if (FACE_ORDER.some(face => !Array.isArray(faces?.[face]) || faces[face].length !== 9 ||
    Array.from(faces[face]).some(color => !cubeColors.includes(color)))) {
    return { valid: false, message: '请补齐六个面的颜色，每面需要九格。' }
  }
  if (new Set(FACE_ORDER.map(face => faces[face][4])).size !== 6) {
    return { valid: false, message: '六个中心格必须是不同颜色，请核对是否采集了同一个面。' }
  }
  const facelets = facesToFacelets(faces)
  if (FACE_ORDER.some(face => facelets.split(face).length !== 10)) {
    return { valid: false, message: '每种颜色应恰好有九格，请检查识别结果。' }
  }

  // The parser leaves unknown pieces at identity. A round-trip detects them.
  const cube = Cube.fromString(facelets)
  if (cube.asString() !== facelets || new Set(cube.cp).size !== 8 || new Set(cube.ep).size !== 12) {
    return { valid: false, message: '有重复或无法匹配的角块、棱块，请核对颜色和拍摄方向。' }
  }
  const cornerTwist = cube.co.reduce((sum, twist) => sum + twist, 0) % 3
  const edgeFlip = cube.eo.reduce((sum, flip) => sum + flip, 0) % 2
  if (cornerTwist || edgeFlip || permutationParity(cube.cp) !== permutationParity(cube.ep)) {
    return { valid: false, message: '这组色块无法仅靠转动复原，请检查各面的方向和颜色。' }
  }
  return { valid: true, message: '', facelets }
}

export function applyCubeMoves(faces, moves) {
  const centerColors = Object.fromEntries(FACE_ORDER.map(face => [face, faces[face][4]]))
  const cube = Cube.fromString(facesToFacelets(faces))
  cube.move(Array.isArray(moves) ? moves.join(' ') : moves)
  return faceletsToFaces(cube.asString(), centerColors)
}

export function makeExampleCube() {
  return faceletsToFaces(new Cube().move("R U R' U' F2 D").asString(), DEFAULT_CUBE_COLORS)
}

function requestCubeSolution(facelets, signal) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./cubeSolver.worker.js', import.meta.url), { type: 'module' })
    const finish = (callback, value) => {
      signal?.removeEventListener('abort', onAbort)
      worker.terminate()
      callback(value)
    }
    const onAbort = () => finish(reject, signal.reason)
    signal?.addEventListener('abort', onAbort, { once: true })
    worker.onmessage = ({ data }) => {
      if (data.error) finish(reject, new Error(data.error))
      else finish(resolve, data.moves)
    }
    worker.onerror = () => finish(reject, new Error('求解器加载失败，请重试。'))
    worker.postMessage(facelets)
  })
}

export async function solveCubeFaces(faces, { signal } = {}) {
  signal?.throwIfAborted()
  const validation = validateCubeFaces(faces)
  if (!validation.valid) throw new Error(validation.message)

  const { facelets } = validation
  const centerColors = Object.fromEntries(FACE_ORDER.map(face => [face, faces[face][4]]))
  const cube = Cube.fromString(facelets)
  const states = [faceletsToFaces(facelets, centerColors)]
  if (facelets === solvedFacelets) return { moves: [], states }

  const inverse = CUBE_MOVES.find(move => cube.clone().move(move).asString() === solvedFacelets)
  const moves = inverse ? [inverse] : await requestCubeSolution(facelets, signal)
  for (const move of moves) {
    if (!CUBE_MOVES.includes(move)) throw new Error('无法生成可执行的复原步骤。')
    cube.move(move)
    states.push(faceletsToFaces(cube.asString(), centerColors))
  }
  if (cube.asString() !== solvedFacelets) throw new Error('复原步骤未通过校验，请重试。')
  return { moves, states }
}
