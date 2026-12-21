import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { applyCubeMoves, facesToFacelets } from '../src/utils/cubeSolver.js'
import { CUBE_LESSON_SHOTS, LESSON_PALETTE } from '../src/utils/cubeLesson.js'

const W = 1280
const H = 720
const RENDER_W = 670
const RENDER_H = 513
const FACE_ORDER = 'URFDLB'
const COLORS = {
  white: '#f5f7fa', yellow: '#ffd44d', green: '#41c789',
  red: '#f04a67', orange: '#ff914b', blue: '#548bf1',
}
const FACES = {
  U: [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
  R: [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  F: [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  D: [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  L: [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  B: [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
}
const CHAPTERS = [
  { label: '小花与白十字', color: '#79dbef' },
  { label: '白色底层', color: '#b2e1ab' },
  { label: '第二层', color: '#f6b682' },
  { label: '黄色顶层', color: '#ffe092' },
]
const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
const MONO = 'Menlo, Consolas, monospace'
const DEFAULT_VIEW = [4.7, 4.9, 8.7]

const canvas = document.querySelector('canvas')
canvas.width = W
canvas.height = H
const ctx = canvas.getContext('2d')

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
renderer.setSize(RENDER_W, RENDER_H)
const scene = new THREE.Scene()
const aspect = RENDER_W / RENDER_H
const camera = new THREE.OrthographicCamera(-2.75 * aspect, 2.75 * aspect, 2.75, -2.75, 0.1, 40)
scene.add(new THREE.HemisphereLight(0xe0f2ff, 0x23314d, 2.9))
const light = new THREE.DirectionalLight(0xffffff, 2.1)
light.position.set(2, 8, 10)
scene.add(light)

const pieces = []
const currentTransform = new THREE.Matrix4()
const layerTransform = new THREE.Matrix4()
const identity = new THREE.Quaternion()
const one = new THREE.Vector3(1, 1, 1)
const axis = new THREE.Vector3()
const bodyGeometry = new RoundedBoxGeometry(0.953, 0.953, 0.953, 2, 0.09)
const stickerGeometry = new RoundedBoxGeometry(0.828, 0.828, 0.032, 2, 0.031)
const bodies = new THREE.InstancedMesh(bodyGeometry, new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.48 }), 26)
const stickers = new THREE.InstancedMesh(stickerGeometry, new THREE.MeshBasicMaterial({ color: '#fff' }), 54)
bodies.frustumCulled = false
stickers.frustumCulled = false
scene.add(bodies, stickers)

for (let x = -1; x <= 1; x++) {
  for (let y = -1; y <= 1; y++) {
    for (let z = -1; z <= 1; z++) {
      if (x || y || z) pieces.push(new THREE.Vector3(x, y, z))
    }
  }
}

const stickerTransforms = [...FACE_ORDER].flatMap(face => {
  const [normal, right, up] = FACES[face].map(vector => new THREE.Vector3(...vector))
  const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal)
  return Array.from({ length: 9 }, (_, i) => {
    const piece = normal.clone().addScaledVector(right, i % 3 - 1).addScaledVector(up, 1 - Math.floor(i / 3))
    return { piece, rest: new THREE.Matrix4().compose(piece.clone().addScaledVector(normal, 0.485), rotation, one) }
  })
})
const bodyTransforms = pieces.map(position => new THREE.Matrix4().compose(position, identity, one))
const baseBody = new THREE.Color('#172136')
const litBody = new THREE.Color('#46617c')
const palette = Object.fromEntries([...FACE_ORDER].map(face => [face, new THREE.Color(LESSON_PALETTE[face])]))
const cubeCamera = new THREE.Vector3()

function text(value, x, y, size, color, weight = 500, font = FONT) {
  ctx.font = `${weight} ${size}px ${font}`
  ctx.fillStyle = color
  ctx.textBaseline = 'middle'
  ctx.fillText(value, x, y)
}

function rounded(x, y, width, height, radius, fill, stroke) {
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1
    ctx.stroke()
  }
}

function wrap(value, width, size, weight = 500) {
  ctx.font = `${weight} ${size}px ${FONT}`
  const lines = []
  let line = ''
  for (const char of value || '') {
    if (char === '\n' || (ctx.measureText(line + char).width > width && line)) {
      lines.push(line)
      line = char === '\n' ? '' : char
    } else {
      line += char
    }
  }
  if (line) lines.push(line)
  return lines
}

function drawCube(facelets, move, progress, view) {
  const active = FACES[move?.[0]]
  const angle = move?.endsWith('2') ? -Math.PI : move?.endsWith("'") ? Math.PI / 2 : -Math.PI / 2
  axis.set(...(active?.[0] || [0, 1, 0]))
  layerTransform.makeRotationAxis(axis, active ? angle * progress : 0)
  pieces.forEach((piece, index) => {
    const isActive = active && piece.dot(axis) === 1
    currentTransform.copy(bodyTransforms[index])
    if (isActive) currentTransform.premultiply(layerTransform)
    bodies.setMatrixAt(index, currentTransform)
    bodies.setColorAt(index, isActive ? litBody : baseBody)
  })
  stickerTransforms.forEach(({ piece, rest }, index) => {
    currentTransform.copy(rest)
    if (active && piece.dot(axis) === 1) currentTransform.premultiply(layerTransform)
    stickers.setMatrixAt(index, currentTransform)
    stickers.setColorAt(index, palette[facelets[index]])
  })
  bodies.instanceMatrix.needsUpdate = true
  bodies.instanceColor.needsUpdate = true
  stickers.instanceMatrix.needsUpdate = true
  stickers.instanceColor.needsUpdate = true
  camera.position.copy(cubeCamera.set(...view).setLength(10))
  camera.lookAt(0, 0, 0)
  renderer.render(scene, camera)
}

let previousCubeFrame
function updateCube(facelets, active, turn, view) {
  const key = `${facelets}:${active?.move || ''}:${turn}:${view.join(',')}`
  if (key === previousCubeFrame) return
  drawCube(facelets, active?.move, turn, view)
  previousCubeFrame = key
}

let total = 0
const shots = CUBE_LESSON_SHOTS.map(shot => {
  const startTime = total
  total += shot.duration
  const { start, moves } = shot
  const states = [start]
  for (const move of moves) states.push(applyCubeMoves(states.at(-1), move.move))
  return { ...shot, startTime, endTime: total, states: states.map(facesToFacelets) }
})

function drawTimeline(shot, time) {
  const x = 60
  const step = 286
  CHAPTERS.forEach(({ label, color }, index) => {
    const y = 656
    const section = shots.filter(item => Number(item.chapter) === index + 1)
    const from = section[0].startTime
    const to = section.at(-1).endTime
    const progress = Math.max(0, Math.min(1, (time - from) / (to - from)))
    const slot = x + step * index
    const current = Number(shot.chapter) === index + 1
    rounded(slot, y, step - 13, 3, 2, '#506077')
    if (progress) rounded(slot, y, (step - 13) * progress, 3, 2, color)
    text(`0${index + 1}`, slot, y + 22, 13, current ? color : '#99a9bc', 700, MONO)
    text(label, slot + 34, y + 22, 18, current ? '#f2f7fd' : '#aebccf', current ? 650 : 450)
  })
}

function drawCases(cases, x, y, accent, onlyEdges) {
  const cell = 14
  const gap = 3
  const size = cell * 3 + gap * 2
  const step = 473 / cases.length
  cases.forEach(({ colors, label, note, formula }, index) => {
    const left = x + index * step
    const hasNames = colors?.some(name => COLORS[name])
    if (hasNames) {
      colors.forEach((color, tile) => {
        const colorValue = color === 'yellow' && (!onlyEdges || tile % 2 || tile === 4) ? COLORS.yellow : '#405372'
        rounded(left + tile % 3 * (cell + gap), y + Math.floor(tile / 3) * (cell + gap), cell, cell, 2, colorValue)
      })
    }
    text(label, left + size + 8, y + 14, 16, accent, 650)
    const detail = String(note || '').split(' · ')[0]
    const lines = wrap(detail, step - 15, 14)
    lines.slice(0, 2).forEach((line, i) => text(line, left, y + size + 14 + i * 17, 14, '#b7c8df', 550))
    const notation = formula || String(note || '').split(' · ')[1]
    if (notation) {
      text(notation, left, y + size + 50, 13, accent, 650, FONT)
    }
  })
}

function drawMoves(moves, index, y, accent) {
  const cards = moves.length > 8 ? 8 : moves.length
  const width = Math.min(54, 430 / Math.max(1, cards) - 5)
  const gap = 5
  moves.forEach(({ move, notation }, i) => {
    const x = 720 + i % 8 * (width + gap)
    const top = y + Math.floor(i / 8) * 42
    const active = index === i
    const done = i < index
    rounded(x, top, width, 34, 6, active ? accent : done ? '#273e51' : '#172b41', active ? null : '#3c536c')
    ctx.textAlign = 'center'
    text((notation || move).replace("'", '′'), x + width / 2, top + 18, 17, active ? '#111f32' : done ? '#cae3ef' : '#98adc6', 700, MONO)
    ctx.textAlign = 'left'
  })
}

function setFrame(time) {
  const t = Math.max(0, Math.min(total - 0.001, time))
  const shot = shots.find(entry => t < entry.endTime) || shots.at(-1)
  const local = t - shot.startTime
  const phase = CHAPTERS[Number(shot.chapter) - 1]
  const entry = Math.min(1, local / 0.28)
  const eased = entry * entry * (3 - 2 * entry)
  const intro = shot.moves.length >= 12 ? 0.75 : Math.min(1.85, shot.duration * 0.19)
  const hold = Math.min(0.87, shot.duration * 0.13)
  const moveTime = (shot.duration - intro - hold) / Math.max(1, shot.moves.length)
  const activeIndex = local < intro ? -1 : Math.min(shot.moves.length, Math.floor((local - intro) / moveTime))
  const active = shot.moves[activeIndex]
  const turn = active ? Math.max(0, Math.min(1, ((local - intro) / moveTime - activeIndex - 0.06) / 0.77)) : 0
  const turnEase = turn * turn * (3 - 2 * turn)
  let view = active?.orientation || shot.moves[Math.max(0, activeIndex - 1)]?.orientation || shot.orientation || DEFAULT_VIEW
  if (activeIndex === shot.moves.length && shot.resultOrientation) {
    const ratio = Math.min(1, Math.max(0, (local - intro - shot.moves.length * moveTime) / 0.42))
    const mix = ratio * ratio * (3 - 2 * ratio)
    view = view.map((value, index) => value + mix * (shot.resultOrientation[index] - value))
  } else if (active?.orientation && !shot.moves[activeIndex - 1]?.orientation) {
    const mix = Math.min(1, Math.max(0, (local - intro - activeIndex * moveTime) / 0.3))
    const initial = shot.orientation || DEFAULT_VIEW
    view = view.map((value, index) => initial[index] + mix * (value - initial[index]))
  }
  const facelets = shot.states[Math.max(0, activeIndex)]
  updateCube(facelets, active, turnEase, view)

  const background = ctx.createLinearGradient(0, 0, W, H)
  background.addColorStop(0, '#071123')
  background.addColorStop(0.55, '#122941')
  background.addColorStop(1, '#0b182d')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(360, 354, 25, 360, 354, 420)
  glow.addColorStop(0, phase.color + '47')
  glow.addColorStop(0.52, '#2d667449')
  glow.addColorStop(1, '#07112300')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 715, 645)
  ctx.strokeStyle = '#88a3ca1d'
  ctx.lineWidth = 1
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.ellipse(350, 360, 229 + i * 33, 224 + i * 27, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (let y = 136; y < 600; y += 30) {
    for (let x = 61; x < 683; x += 30) {
      ctx.fillStyle = '#9fbbd91c'
      ctx.fillRect(x, y, 2, 2)
    }
  }
  ctx.strokeStyle = '#90afd337'
  ctx.beginPath()
  ctx.moveTo(59, 95)
  ctx.lineTo(1221, 95)
  ctx.stroke()
  rounded(60, 41, 7, 28, 3, phase.color)
  text('三阶魔方', 80, 57, 27, '#f0f7fc', 750)
  text('层先法 · 零基础', 224, 57, 18, '#b0c7dd', 550)
  ctx.textAlign = 'right'
  text(`00:${String(Math.floor(t)).padStart(2, '0')}  /  01:00`, 1220, 57, 16, '#b7ccdf', 550, MONO)
  ctx.textAlign = 'left'
  rounded(695, 118, 524, 507, 18, '#101f33e5', '#637fa66c')

  ctx.save()
  ctx.translate(0, 7 * (1 - eased))
  ctx.globalAlpha = 0.72 + eased * 0.28
  ctx.save()
  ctx.translate(350, 560)
  ctx.scale(1, 0.32)
  const shadow = ctx.createRadialGradient(0, 0, 5, 0, 0, 167)
  shadow.addColorStop(0, '#050a16b0')
  shadow.addColorStop(1, '#050a1600')
  ctx.fillStyle = shadow
  ctx.fillRect(-174, -174, 348, 348)
  ctx.restore()
  ctx.drawImage(renderer.domElement, 18, 99)

  rounded(720, 144, 83, 31, 6, phase.color)
  text(`第 ${Number(shot.chapter)} 步`, 731, 160, 15, '#112136', 750)
  text(phase.label, 819, 160, 17, '#bdcedf', 600)
  text(shot.title, 718, 216, shot.title.length > 11 ? 35 : 42, '#f2f6fd', 750)
  const subtitle = wrap(shot.subtitle, 455, 21)
  subtitle.forEach((line, i) => text(line, 720, 266 + i * 28, 21, '#b9cce0'))
  const detailY = 274 + subtitle.length * 28
  const cue = typeof shot.highlight === 'string' ? shot.highlight : ''
  if (cue) {
    const cueLines = wrap(cue, 434, 20, 650)
    rounded(720, detailY, 473, 18 + cueLines.length * 26, 7, '#22394d')
    rounded(720, detailY + 2, 4, 14 + cueLines.length * 26, 2, phase.color)
    cueLines.forEach((line, i) => text(line, 736, detailY + 20 + i * 26, 20, phase.color, 650))
  }
  if (active?.caption) {
    const captionLines = wrap(active.caption, 452, 18, 550)
    captionLines.forEach((line, i) => text(line, 720, detailY + 66 + i * 22, 18, '#d8e6f4', 550))
  }
  if (shot.cases?.length) drawCases(shot.cases, 720, 422, phase.color, shot.id === 'yellow-cross')
  if (shot.moves.length) {
    const moveY = shot.moves.length > 8 ? 530 : 567
    text('转动顺序', 720, moveY - 16, 14, '#99b3d1', 600)
    drawMoves(shot.moves, activeIndex, moveY, phase.color)
  }
  ctx.restore()

  if (active?.move) {
    rounded(59, 579, 83, 42, 7, '#132339', '#8ca9c355')
    ctx.textAlign = 'center'
    text((active.notation || active.move).replace("'", '′'), 100, 600, 24, phase.color, 700, MONO)
    ctx.textAlign = 'left'
    text(active.move.endsWith('2') ? '半圈 · 180°' : active.move.endsWith("'") ? '逆时针 · 90°' : '顺时针 · 90°',
      156, 601, 17, '#bbd1e7', 550)
  }
  drawTimeline(shot, t)
}

window.renderCubeLessonFrame = time => {
  setFrame(time)
  return canvas.toDataURL('image/jpeg', 0.93).split(',')[1]
}
window.cubeLessonDuration = total
window.cubeLessonTimings = shots.map(({ id, startTime, duration, narration }) => ({ id, startTime, duration, narration }))
setFrame(0.6)
