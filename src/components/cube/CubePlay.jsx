import React, { useEffect, useRef, useState } from 'react'
import CubeTurn from './CubeTurn'
import { applyCubeMoves, CUBE_MOVES, DEFAULT_CUBE_COLORS, FACE_ORDER, facesToFacelets, solveCubeFaces } from '../../utils/cubeSolver'
import { CUBE_COLORS } from '../../utils/cubeVerification'
import { invertCubeMove } from '../../utils/cubeLiveMatch'
import './CubePlay.css'

const FACE_NAMES = { U: '上', R: '右', F: '前', D: '下', L: '左', B: '后' }
const NET_ORDER = ['U', 'L', 'F', 'R', 'B', 'D']
const DIRECTIONS = [
  { suffix: '', label: '顺时针 90°' },
  { suffix: "'", label: '逆时针 90°' },
  { suffix: '2', label: '转动 180°' },
]
const SOLVED_FACES = Object.fromEntries(FACE_ORDER.map(face => [face, Array(9).fill(DEFAULT_CUBE_COLORS[face])]))
const PALETTE = Object.fromEntries(FACE_ORDER.map(face => [face, CUBE_COLORS[DEFAULT_CUBE_COLORS[face]].hex]))
const SOLVED_FACELETS = facesToFacelets(SOLVED_FACES)

function createRound() {
  const moves = []
  for (let index = 0; index < 8; index += 1) {
    const pool = CUBE_MOVES.filter(move => move[0] !== moves.at(-1)?.[0])
    moves.push(pool[Math.floor(Math.random() * pool.length)])
  }
  let faces = applyCubeMoves(SOLVED_FACES, moves)
  if (facesToFacelets(faces) === SOLVED_FACELETS) faces = applyCubeMoves(faces, 'R')
  return { faces, history: [] }
}

export default function CubePlay({ onScan, onLesson }) {
  const [round, setRound] = useState(createRound)
  const [turn, setTurn] = useState(null)
  const [hint, setHint] = useState(null)
  const [hintBusy, setHintBusy] = useState(false)
  const [halfTurnKey, setHalfTurnKey] = useState(false)
  const pendingTurn = useRef(false)
  const hintRequest = useRef(null)
  const displayedFaces = turn?.before ?? round.faces
  const solved = facesToFacelets(displayedFaces) === SOLVED_FACELETS

  useEffect(() => () => hintRequest.current?.abort(), [])

  const clearHint = () => {
    hintRequest.current?.abort()
    hintRequest.current = null
    setHint(null)
    setHintBusy(false)
  }

  const turnFace = (move, undo = false) => {
    if (pendingTurn.current) return
    pendingTurn.current = true
    clearHint()
    setHalfTurnKey(false)
    setTurn({ before: round.faces, move })
    setRound({
      faces: applyCubeMoves(round.faces, move),
      history: undo ? round.history.slice(0, -1) : [...round.history, move],
    })
  }

  const finishTurn = () => {
    pendingTurn.current = false
    setTurn(null)
  }

  const requestHint = async () => {
    if (pendingTurn.current || hintRequest.current || solved) return
    const controller = new AbortController()
    hintRequest.current = controller
    setHintBusy(true)
    setHint(null)
    try {
      const { moves } = await solveCubeFaces(round.faces, { signal: controller.signal })
      if (!controller.signal.aborted) setHint(moves[0] || null)
    } catch {
      if (!controller.signal.aborted) setHint('error')
    } finally {
      if (hintRequest.current === controller) {
        hintRequest.current = null
        setHintBusy(false)
      }
    }
  }

  const undo = () => {
    const move = round.history.at(-1)
    if (move) turnFace(invertCubeMove(move), true)
  }

  const scramble = () => {
    clearHint()
    pendingTurn.current = false
    setTurn(null)
    setHalfTurnKey(false)
    setRound(createRound())
  }

  useEffect(() => {
    const handleKey = event => {
      if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        event.target?.closest?.('input, textarea, select, [contenteditable]')) return
      if (event.key === '2') {
        if (pendingTurn.current) return
        event.preventDefault()
        setHalfTurnKey(value => !value)
        return
      }
      const face = event.key.toUpperCase()
      if (!FACE_ORDER.includes(face)) return
      event.preventDefault()
      turnFace(face + (halfTurnKey ? '2' : event.shiftKey ? "'" : ''))
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  })

  return (
    <section className="cube-play" aria-labelledby="cube-play-title">
      <header className="cube-intro">
        <div>
          <h1 id="cube-play-title">在线魔方</h1>
          <p className="cube-play-count">已用 <strong>{round.history.length}</strong> 步</p>
        </div>
        <div className="cube-intro-actions">
          {onLesson && <button className="cube-secondary" type="button" onClick={onLesson}>1 分钟动画</button>}
          {onScan && <button className="cube-secondary" type="button" onClick={onScan}>扫码复原</button>}
        </div>
      </header>
      <div className="cube-play-layout">
        <div className="cube-play-board">
          <CubeTurn facelets={facesToFacelets(displayedFaces)} move={turn?.move} palette={PALETTE}
            interactive onTurnEnd={finishTurn} />
          <p className="cube-play-result" role="status" aria-atomic="true">
            {solved ? '复原成功' : hint === 'error' ? '暂时无法计算提示，请重试' : hint ? <>下一步建议 <strong>{hint}</strong></> : null}
          </p>
          <div className="cube-play-tools">
            <button className="cube-secondary" type="button" title="撤销上一步" disabled={!!turn || !round.history.length} onClick={undo}>
              <span aria-hidden="true">↶</span> 撤销
            </button>
            <button className="cube-secondary" type="button" disabled={!!turn || solved || hintBusy} onClick={requestHint}>
              {hintBusy ? '计算中…' : '提示'}
            </button>
            <button className="cube-primary" type="button" onClick={scramble}>重新打乱</button>
          </div>
        </div>

        <section className="cube-play-panel" aria-labelledby="cube-play-turns">
          <h2 id="cube-play-turns">转动</h2>
          <div className="cube-play-controls" role="group" aria-label="各面转动">
            {FACE_ORDER.map(face => (
              <div key={face} className="cube-play-face-controls" role="group" aria-label={`${face} ${FACE_NAMES[face]}面`}>
                <span className="cube-play-face-label"><i style={{ background: PALETTE[face] }} />{FACE_NAMES[face]}</span>
                {DIRECTIONS.map(({ suffix, label }) => {
                  const move = face + suffix
                  const shortcut = suffix === '2' ? `先按 2，再按 ${face}` : suffix ? `Shift + ${face}` : face
                  return (
                    <button key={move} type="button" className="cube-play-move"
                      disabled={!!turn} aria-label={`${move} ${FACE_NAMES[face]}面${label}`}
                      title={`${FACE_NAMES[face]}面${label} · ${shortcut}`}
                      aria-keyshortcuts={suffix === '2' ? undefined : shortcut.replaceAll(' ', '')}
                      data-hint={hint === move} data-half-turn={halfTurnKey && suffix === '2'}
                      onClick={() => turnFace(move)}>{move}</button>
                  )
                })}
              </div>
            ))}
          </div>
          <details className="cube-play-unfold">
            <summary>六面展开图</summary>
            <div className="cube-play-net" role="img" aria-label={NET_ORDER.map(face => (
              `${FACE_NAMES[face]}面 ${displayedFaces[face].map(color => CUBE_COLORS[color].name).join('、')}`
            )).join('，')}>
              {NET_ORDER.map(face => (
                <div className={`cube-play-net-face face-${face}`} key={face} aria-hidden="true">
                  {displayedFaces[face].map((color, index) => <i key={index} style={{ background: CUBE_COLORS[color].hex }}>{index === 4 ? face : ''}</i>)}
                </div>
              ))}
            </div>
          </details>
        </section>
      </div>
    </section>
  )
}
