import { applyCubeMoves, FACE_ORDER } from './cubeSolver.js'
import { CUBE_COLORS } from './cubeVerification.js'

// The whole lesson uses yellow up and green forward, with white underneath.
const CENTERS = { U: 'yellow', R: 'orange', F: 'green', D: 'white', L: 'red', B: 'blue' }
const SOLVED = Object.fromEntries(FACE_ORDER.map(face => [face, Array(9).fill(CENTERS[face])]))
const FRONT = [4.3, 4.2, 7.6]
const ABOVE = [1.2, 8.5, 4.2]
const RIGHT_AS_FRONT = [7.6, 4.2, 4.3]

export const LESSON_PALETTE = Object.fromEntries(FACE_ORDER.map(face => [face, CUBE_COLORS[CENTERS[face]].hex]))

const HOOK = "U R U' R'"
const RIGHT_EDGE = `${HOOK} U' F' U F`
const ELBOW = `F ${HOOK} F'`
const LINE = "F R U R' U' F'"
const FISH = "R U R' U R U2 R'"
const REVERSE_FISH = "R U2 R' U' R U' R'"

function beforeMoves(algorithm, goal = SOLVED) {
  const inverse = algorithm.split(' ').reverse().map(move => {
    if (move.endsWith('2')) return move
    return move.endsWith("'") ? move.slice(0, -1) : move + "'"
  })
  return applyCubeMoves(goal, inverse)
}

function moves(algorithm, captions) {
  return algorithm.split(' ').map((move, index) => ({ move, caption: captions[index] }))
}

function topCase(label, state, note, formula) {
  return { label, face: 'U', colors: state.U, note, formula }
}

const YELLOW_FACE = applyCubeMoves(SOLVED, 'U')
const FISH_CASE = beforeMoves(FISH, YELLOW_FACE)
const REVERSE_FISH_CASE = beforeMoves(REVERSE_FISH, YELLOW_FACE)
const NO_FISH_CASE = beforeMoves(FISH, FISH_CASE)
const L_CASE = beforeMoves(ELBOW, FISH_CASE)
const LINE_CASE = beforeMoves(LINE)
const DOT_CASE = applyCubeMoves(SOLVED, `${ELBOW} U ${LINE}`)
const MIDDLE_START = beforeMoves(RIGHT_EDGE, L_CASE)
const WHITE_CORNER_START = beforeMoves(HOOK, MIDDLE_START)
const DAISY = beforeMoves('F2 R2 B2 L2', WHITE_CORNER_START)
const DAISY_START = beforeMoves('F2', DAISY)

export const CUBE_LESSON_SHOTS = [
  {
    id: 'daisy', chapter: '01', title: '拼黄心小花',
    subtitle: '黄色中心朝上，把四条白棱送到它周围。',
    highlight: '找白棱，不找白角', duration: 7, orientation: ABOVE, start: DAISY_START,
    moves: moves('F2', ['最后一片白棱 · 前面转 180°']),
  },
  {
    id: 'white-cross', chapter: '01', title: '小花变白十字',
    subtitle: '每次先对齐花瓣侧色与中心，再把该面转 180°。',
    highlight: '侧色对齐，再翻下去', duration: 6, orientation: FRONT, resultOrientation: [4.3, -4.2, 7.6], start: DAISY,
    moves: moves('F2 R2 B2 L2', ['绿色对齐 · 前面翻下', '橙色对齐 · 右面翻下', '蓝色对齐 · 后面翻下', '红色对齐 · 左面翻下']),
  },
  {
    id: 'white-corner', chapter: '02', title: '拼好白面',
    subtitle: '白十字朝下，按另外两色把白角放到正确槽位上方。',
    highlight: '勾、上、回、下', duration: 10, orientation: FRONT, resultOrientation: [4.3, -4.2, 7.6], start: WHITE_CORNER_START,
    moves: moves(HOOK, ['勾 · 顶层顺转', '上 · 右层上拨', '回 · 顶层拨回', '下 · 右层放下']),
  },
  {
    id: 'middle-edge', chapter: '03', title: '插入第二层',
    subtitle: '白底已好。顶层找不带黄的棱，侧色先对中心。',
    highlight: '右手一组 · 换面后左手一组', duration: 13, orientation: FRONT, start: MIDDLE_START,
    moves: moves(RIGHT_EDGE, ['橙色槽在右 · 右手勾', '右手上', '右手回', '右手下', '橙面朝前 · 左手勾', '左手上', '左手回', '左手下'])
      .map((turn, index) => index < 4 ? turn : {
        ...turn, notation: ["U'", "L'", 'U', 'L'][index - 4], orientation: RIGHT_AS_FRONT,
      }),
  },
  {
    id: 'yellow-cross', chapter: '04', title: '先拼黄色十字',
    subtitle: '只看黄色棱。点先变折角，折角放左后，直线放横。',
    highlight: "折角 · F（勾上回下）F′", duration: 12, orientation: ABOVE, start: L_CASE,
    moves: moves(ELBOW, ['先转前面', '勾', '上', '回', '下', '前面转回']),
    cases: [
      topCase('点', DOT_CASE, '任选一面先变折角', 'F R U R′ U′ F′'),
      topCase('折角', L_CASE, '左后摆放', 'F U R U′ R′ F′'),
      topCase('横线', LINE_CASE, '横着摆放', 'F R U R′ U′ F′'),
    ],
  },
  {
    id: 'yellow-fish', chapter: '04', title: '小鱼补齐黄色面',
    subtitle: '先看唯一朝上的黄角，再看侧面黄角，分左右小鱼。',
    highlight: '小鱼一 · 上勾下勾上勾勾下', duration: 9, orientation: ABOVE, start: FISH_CASE,
    moves: moves(FISH, ['上', '勾', '下', '勾', '上', '勾勾', '下']),
    cases: [
      topCase('小鱼一', FISH_CASE, '黄角在左前，前右角的黄色朝前', 'R U R′ U R U2 R′'),
      topCase('小鱼二', REVERSE_FISH_CASE, '黄角在右后，右前角的黄色朝右', 'R U2 R′ U′ R U′ R′'),
      topCase('仅十字', NO_FISH_CASE, '此朝向做一次，得到小鱼一', 'R U R′ U R U2 R′'),
    ],
  },
  {
    id: 'side-alignment', chapter: '04', title: '检查侧面归位',
    subtitle: '黄面齐后仍要检查四侧。仅顶层偏位时，转顶层即可对齐。',
    highlight: '其他情况还要做顶层角棱换位', duration: 3, orientation: FRONT, start: YELLOW_FACE,
    moves: moves("U'", ['顶层转回 · 四侧对齐']),
  },
]
