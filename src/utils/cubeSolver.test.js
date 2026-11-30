import assert from 'node:assert/strict'
import test from 'node:test'
import Cube from 'cubejs'
import {
  applyCubeMoves,
  DEFAULT_CUBE_COLORS,
  FACE_ORDER,
  facesToFacelets,
  makeExampleCube,
  solveCubeFaces,
  validateCubeFaces,
} from './cubeSolver.js'

function solvedFaces() {
  return Object.fromEntries(FACE_ORDER.map(face => [face, Array(9).fill(DEFAULT_CUBE_COLORS[face])]))
}

test('accepts full cubes regardless of which color is held up and forward', () => {
  const faces = makeExampleCube()
  assert.equal(validateCubeFaces(faces).valid, true)
  const remap = Object.fromEntries(FACE_ORDER.map((face, index) => [
    DEFAULT_CUBE_COLORS[face], DEFAULT_CUBE_COLORS[FACE_ORDER[(index + 1) % FACE_ORDER.length]],
  ]))
  const differentlyOriented = Object.fromEntries(FACE_ORDER.map(face => [face, faces[face].map(color => remap[color])]))
  assert.equal(validateCubeFaces(differentlyOriented).facelets, facesToFacelets(faces))
})

test('rejects missing stickers, reused centers, and incorrect totals', () => {
  const faces = solvedFaces()
  faces.F[0] = null
  assert.match(validateCubeFaces(faces).message, /补齐/)
  faces.F[0] = 'green'
  faces.F[4] = 'red'
  assert.match(validateCubeFaces(faces).message, /中心格/)
  faces.F[4] = 'green'
  faces.F[0] = 'red'
  assert.match(validateCubeFaces(faces).message, /九格/)
})

test('rejects flipped edges, twisted corners, and unequal swap parity', () => {
  const flipped = solvedFaces()
  ;[flipped.U[5], flipped.R[1]] = [flipped.R[1], flipped.U[5]]
  assert.match(validateCubeFaces(flipped).message, /无法仅靠转动/)

  const twisted = solvedFaces()
  ;[twisted.U[8], twisted.R[0], twisted.F[2]] = [twisted.F[2], twisted.U[8], twisted.R[0]]
  assert.match(validateCubeFaces(twisted).message, /无法仅靠转动/)

  const swapped = solvedFaces()
  ;[swapped.R[1], swapped.F[1]] = [swapped.F[1], swapped.R[1]]
  assert.match(validateCubeFaces(swapped).message, /无法仅靠转动/)

  const incompatible = solvedFaces()
  ;[incompatible.U[5], incompatible.D[7]] = [incompatible.D[7], incompatible.U[5]]
  assert.match(validateCubeFaces(incompatible).message, /角块、棱块/)
})

test('reports the exact next state for quarter turns and half turns', async () => {
  const solved = solvedFaces()
  for (const move of ['R', 'F2', "L'"]) {
    const scramble = applyCubeMoves(solved, move)
    const lesson = await solveCubeFaces(scramble)
    assert.deepEqual(lesson.moves, [Cube.inverse(move)])
    assert.deepEqual(lesson.states, [scramble, solved])
  }
  assert.deepEqual(await solveCubeFaces(solved), { moves: [], states: [solved] })
})

test('rejects a cancelled lesson before starting a solver worker', async () => {
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(solveCubeFaces(makeExampleCube(), { signal: controller.signal }), { name: 'AbortError' })
})
