import test from 'node:test'
import assert from 'node:assert/strict'
import { applyCubeMoves, FACE_ORDER, validateCubeFaces } from './cubeSolver.js'
import { CUBE_LESSON_SHOTS } from './cubeLesson.js'

const EDGE_CELLS = [1, 3, 5, 7]
const CORNER_CELLS = [0, 2, 6, 8]
const SIDES = ['F', 'R', 'B', 'L']
const after = shot => applyCubeMoves(shot.start, shot.moves.map(({ move }) => move))
const shots = Object.fromEntries(CUBE_LESSON_SHOTS.map(shot => [shot.id, shot]))

test('60-second lesson uses continuous physically legal cube states', () => {
  assert.equal(CUBE_LESSON_SHOTS.reduce((sum, shot) => sum + shot.duration, 0), 60)
  for (const [index, shot] of CUBE_LESSON_SHOTS.entries()) {
    assert.equal(validateCubeFaces(shot.start).valid, true, shot.id)
    if (index < CUBE_LESSON_SHOTS.length - 1) {
      assert.deepEqual(after(shot), CUBE_LESSON_SHOTS[index + 1].start, shot.id)
    }
  }
  const result = after(shots['side-alignment'])
  for (const face of FACE_ORDER) assert.ok(result[face].every(color => color === result[face][4]))
})

test('daisy, white cross, white corners and middle insertion reach the expected layer milestones', () => {
  assert.equal(EDGE_CELLS.filter(index => shots.daisy.start.U[index] === 'white').length, 3)
  assert.ok(EDGE_CELLS.every(index => after(shots.daisy).U[index] === 'white'))
  const cross = after(shots['white-cross'])
  assert.ok(EDGE_CELLS.every(index => cross.D[index] === 'white'))
  assert.ok(SIDES.every(face => cross[face][7] === cross[face][4]))
  assert.ok(cross.D.some(color => color !== 'white'))

  const white = after(shots['white-corner'])
  assert.ok(white.D.every(color => color === 'white'))
  assert.ok(SIDES.every(face => white[face].slice(6).every(color => color === white[face][4])))

  const middle = shots['middle-edge'].start
  assert.equal(middle.F[1], middle.F[4])
  assert.equal(middle.U[7], middle.R[4])
  const twoLayers = after(shots['middle-edge'])
  assert.ok(SIDES.every(face => twoLayers[face].slice(3).every(color => color === twoLayers[face][4])))
  assert.ok(twoLayers.D.every(color => color === 'white'))
})

test('yellow cross and fish cases distinguish the required orientational patterns', () => {
  const crossCases = shots['yellow-cross'].cases
  assert.deepEqual(crossCases.map(({ colors }) => EDGE_CELLS.filter(cell => colors[cell] === 'yellow').length), [0, 2, 2])
  assert.ok(crossCases[1].colors[1] === 'yellow' && crossCases[1].colors[3] === 'yellow')
  assert.ok(crossCases[2].colors[3] === 'yellow' && crossCases[2].colors[5] === 'yellow')
  const cross = after(shots['yellow-cross'])
  assert.ok(EDGE_CELLS.every(index => cross.U[index] === 'yellow'))
  assert.ok(cross.U.some(color => color !== 'yellow'))
  assert.deepEqual(shots['yellow-fish'].cases.map(({ colors }) =>
    CORNER_CELLS.filter(cell => colors[cell] === 'yellow').length), [1, 1, 0])
  assert.ok(after(shots['yellow-fish']).U.every(color => color === 'yellow'))
})
