import test from 'node:test'
import assert from 'node:assert/strict'
import {
  chooseCubeCheckFace,
  createCubeLiveCandidates,
  invertCubeMove,
  matchCubeObservation,
} from './cubeLiveMatch.js'
import { CUBE_MOVES, makeExampleCube } from './cubeSolver.js'

const CLOCKWISE = [6, 3, 0, 7, 4, 1, 8, 5, 2]

function movesOf(result) {
  return result.matches.map(candidate => candidate.move)
}

test('matches a rotated observation by its center and identifies a wrong single turn', () => {
  const candidates = createCubeLiveCandidates(makeExampleCube())
  assert.deepEqual(candidates.map(candidate => candidate.move), [null, ...CUBE_MOVES])
  const wrongTurn = candidates.find(candidate => candidate.move === 'U')
  const result = matchCubeObservation(candidates, CLOCKWISE.map(index => wrongTurn.faces.F[index]))
  assert.equal(result.face, 'F')
  assert.equal(result.usableCount, 9)
  assert.deepEqual(movesOf(result), ['U'])
})

test('keeps all plausible moves when the visible face does not distinguish the turn', () => {
  const candidates = createCubeLiveCandidates(makeExampleCube())
  const expected = candidates.find(candidate => candidate.move === 'R')
  const result = matchCubeObservation(candidates, expected.faces.R)
  assert.ok(movesOf(result).includes(null))
  assert.ok(movesOf(result).includes('R'))
  assert.ok(movesOf(result).includes("R'"))
  assert.equal(chooseCubeCheckFace(result.matches, 'R', ['R']), 'U')
  assert.equal(chooseCubeCheckFace(result.matches, 'R', ['U', 'F', 'D', 'B']), null)
})

test('partial observations only confirm a turn after intersecting independent faces', () => {
  const candidates = createCubeLiveCandidates(makeExampleCube())
  const expected = candidates.find(candidate => candidate.move === 'R')
  const upper = expected.faces.U.map((color, index) => [0, 2, 3, 4, 5].includes(index) ? color : null)
  const lower = expected.faces.D.map((color, index) => index < 5 ? color : null)
  const first = matchCubeObservation(candidates, upper)
  assert.equal(first.usableCount, 5)
  assert.deepEqual(movesOf(first), ['R', 'B'])
  assert.deepEqual(movesOf(matchCubeObservation(candidates, lower)), ['R', 'R2'])
  assert.deepEqual(movesOf(matchCubeObservation(first.matches, lower)), ['R'])
})

test('requires a known center and enough cells and can request a canonical face', () => {
  const candidates = createCubeLiveCandidates(makeExampleCube())
  const expected = candidates.find(candidate => candidate.move === 'R')
  assert.equal(matchCubeObservation(candidates, expected.faces.F.map((color, index) => index === 4 ? null : color)), null)
  assert.equal(matchCubeObservation(candidates, expected.faces.F.map((color, index) => index >= 4 && index <= 7 ? color : null)), null)
  assert.equal(matchCubeObservation(candidates, expected.faces.F, 'B'), null)
  assert.deepEqual(movesOf(matchCubeObservation(candidates, expected.faces.F, 'F')), ['R'])
  const rotated = CLOCKWISE.map(index => expected.faces.F[index])
  assert.ok(!movesOf(matchCubeObservation(candidates, rotated, 'F')).includes('R'))
})

test('inverts a quarter turn and leaves a half turn unchanged', () => {
  assert.equal(invertCubeMove('R'), "R'")
  assert.equal(invertCubeMove("U'"), 'U')
  assert.equal(invertCubeMove('F2'), 'F2')
  assert.equal(invertCubeMove(null), null)
})
