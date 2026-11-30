import test from 'node:test'
import assert from 'node:assert/strict'
import { applyCubeMoves, CUBE_MOVES, makeExampleCube } from './cubeSolver.js'
import { classifyCubeFace, sameCubeFace, verificationFaces } from './cubeVerification.js'

test('recognizes the six standard colors and flags dark or ambiguous cells', () => {
  assert.deepEqual(classifyCubeFace([
    [231, 232, 230], [222, 43, 43], [53, 184, 85],
    [228, 211, 42], [233, 116, 44], [44, 100, 209],
    [17, 18, 16], [121, 94, 92], [160, 73, 50],
  ]), ['white', 'red', 'green', 'yellow', 'orange', 'blue', null, null, null])
})

test('selected verification faces reject no move and each wrong single turn', () => {
  const before = makeExampleCube()
  for (const move of CUBE_MOVES) {
    const after = applyCubeMoves(before, move)
    const checks = verificationFaces(before, after, move, false)
    assert.ok(checks.length > 0 && checks.length < 6, move)
    for (const alternative of ['', ...CUBE_MOVES.filter(candidate => candidate !== move)]) {
      const other = alternative ? applyCubeMoves(before, alternative) : before
      assert.ok(checks.some(face => !sameCubeFace(after[face], other[face])), `${move} rejects ${alternative || 'no turn'}`)
    }
    assert.equal(new Set(verificationFaces(before, after, move, true)).size, 6, move)
  }
})
