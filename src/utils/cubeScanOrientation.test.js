import test from 'node:test'
import assert from 'node:assert/strict'
import { applyCubeMoves, DEFAULT_CUBE_COLORS, makeExampleCube } from './cubeSolver.js'
import { resolveCubeScanOrientation } from './cubeScanOrientation.js'

const CLOCKWISE = [6, 3, 0, 7, 4, 1, 8, 5, 2]

function rotate(values, turns) {
  let next = values
  for (let index = 0; index < turns; index += 1) next = CLOCKWISE.map(position => next[position])
  return next
}

function rotateFaces(faces, turns) {
  return Object.fromEntries(Object.entries(faces).map(([face, values], index) => [
    face,
    rotate(values, turns[index] ?? 0),
  ]))
}

function solvedFaces() {
  return Object.fromEntries(Object.entries(DEFAULT_CUBE_COLORS).map(([face, color]) => [face, Array(9).fill(color)]))
}

test('keeps a valid snapshot and restores independently rotated camera faces', () => {
  const original = makeExampleCube()
  const rotated = rotateFaces(original, [1, 0, 3, 2, 1, 2])
  const result = resolveCubeScanOrientation(rotated)
  assert.equal(result.valid, true)
  assert.deepEqual(result.faces, original)
})

test('rejects incomplete snapshots before attempting orientation search', () => {
  const incomplete = solvedFaces()
  incomplete.F[0] = null
  const result = resolveCubeScanOrientation(incomplete)
  assert.equal(result.valid, false)
  assert.match(result.message, /补齐|颜色/)
})

test('reports when rotation-only evidence cannot identify a unique cube state', () => {
  const doubleTurn = applyCubeMoves(solvedFaces(), 'U R')
  const result = resolveCubeScanOrientation(doubleTurn)
  assert.equal(result.valid, false)
  assert.equal(result.ambiguous, true)
  assert.match(result.message, /多个可能/)
})
