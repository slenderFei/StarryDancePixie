import React, { useEffect, useMemo, useRef, useState } from 'react'
import { DEFAULT_CUBE_COLORS, FACE_ORDER, facesToFacelets, makeExampleCube, solveCubeFaces, validateCubeFaces } from '../../utils/cubeSolver'
import { CUBE_COLORS, classifyCubeFace, sameCubeFace, verificationFaces } from '../../utils/cubeVerification'
import { resolveCubeScanOrientation } from '../../utils/cubeScanOrientation'
import { chooseCubeCheckFace, createCubeLiveCandidates, invertCubeMove, matchCubeObservation } from '../../utils/cubeLiveMatch'
import CubeCamera from './CubeCamera'
import CubeLessonVideo from './CubeLessonVideo'
import CubePlay from './CubePlay'
import CubeTurn from './CubeTurn'
import './CubeGame.css'

const FACE_NAMES = { U: '上', R: '右', F: '前', D: '下', L: '左', B: '后' }
const TOP_FACE = { U: 'B', R: 'U', F: 'U', D: 'F', L: 'U', B: 'U' }
const SCAN_ORDER = ['F', 'R', 'B', 'L', 'U', 'D']
const FACE_BY_CENTER = Object.fromEntries(FACE_ORDER.map(face => [DEFAULT_CUBE_COLORS[face], face]))
const EMPTY_FACE = Array(9).fill(null)
const STABLE_FRAMES = 3

function ColorChip({ color }) {
  const detail = CUBE_COLORS[color]
  return detail && <span className="cube-color-chip"><i style={{ background: detail.hex }} />{detail.name}色</span>
}

function HoldInstruction({ face, centers }) {
  return <p className="cube-hold">将 <ColorChip color={centers[face]} /> 中心朝向镜头，
    <ColorChip color={centers[TOP_FACE[face]]} /> 中心朝上。</p>
}

function FaceGrid({ colors, label, selected, onSelect }) {
  return (
    <div className="cube-face-grid" role="group" aria-label={label}>
      {colors.map((color, index) => {
        const detail = CUBE_COLORS[color]
        const style = { '--sticker': detail?.hex }
        return onSelect ? (
          <button key={index} type="button" style={style}
            aria-label={`第 ${index + 1} 格，${detail ? detail.name + '色' : '未识别'}`}
            aria-pressed={selected === index} disabled={index === 4} onClick={() => onSelect(index)}>
            <span aria-hidden="true">{detail?.name || '·'}</span>
          </button>
        ) : <span key={index} style={style} title={detail?.name}>{detail?.name || '·'}</span>
      })}
    </div>
  )
}

function ScanFace({ face, draft, selected, setSelected, setDraft, onSave }) {
  return (
    <div className="cube-scan-editor">
      <FaceGrid colors={draft} label={`${face} 面色块`} selected={selected} onSelect={setSelected} />
      <div className="cube-edit-controls">
        <span className="cube-caption">点选格子核对颜色</span>
        <div className="cube-swatches" aria-label="色块选色">
          {Object.entries(CUBE_COLORS).map(([color, detail]) => (
            <button key={color} type="button" title={detail.name + '色'} aria-label={detail.name + '色'}
              style={{ backgroundColor: detail.hex }} aria-pressed={draft[selected] === color}
              onClick={() => {
                setDraft(draft.map((value, index) => index === selected ? color : value))
                const next = draft.findIndex((value, index) => index > selected && !value)
                if (next >= 0) setSelected(next)
              }}>{detail.name}</button>
          ))}
        </div>
        <button className="cube-primary" type="button" disabled={draft.some(color => !color)} onClick={onSave}>保存修正</button>
      </div>
    </div>
  )
}

export default function CubeGame({ startOnline = false, startLesson = false }) {
  const [online, setOnline] = useState(startOnline)
  const [showLesson, setShowLesson] = useState(startLesson)
  const [faces, setFaces] = useState({})
  const [lastScanned, setLastScanned] = useState(null)
  const [scanNotice, setScanNotice] = useState('等待魔方入镜')
  const [face, setFace] = useState(null)
  const [draft, setDraft] = useState(() => EMPTY_FACE.map((_, index) => index === 4 ? DEFAULT_CUBE_COLORS.F : null))
  const [selected, setSelected] = useState(0)
  const [centerSamples, setCenterSamples] = useState({})
  const [message, setMessage] = useState('')
  const [plan, setPlan] = useState(null)
  const [isExample, setIsExample] = useState(false)
  const [solving, setSolving] = useState(false)
  const [step, setStep] = useState(0)
  const [checkIndex, setCheckIndex] = useState(0)
  const [verified, setVerified] = useState(false)
  const [matchCount, setMatchCount] = useState(null)
  const [preview, setPreview] = useState(null)
  const [wrongTurn, setWrongTurn] = useState(null)
  const [seenFace, setSeenFace] = useState(null)
  const checkRun = useRef({ key: '', count: 0, at: 0 })
  const liveRun = useRef(null)
  const scanRun = useRef(null)
  const request = useRef(null)

  useEffect(() => () => request.current?.abort(), [])

  const completed = !!plan && step >= plan.moves.length
  const move = plan?.moves[step]
  const before = plan?.states[step]
  const after = plan?.states[step + 1]
  const finalStep = !!move && step === plan.moves.length - 1
  const candidates = useMemo(() => move && !isExample ? createCubeLiveCandidates(before) : [], [move, before, isExample])
  const checks = useMemo(() => move && !isExample
    ? verificationFaces(before, after, move, finalStep)
    : [], [move, before, after, isExample, finalStep])
  const checkFace = checks[checkIndex]
  const suggestedFace = useMemo(() => chooseCubeCheckFace(candidates, move), [candidates, move])
  const centers = plan ? Object.fromEntries(FACE_ORDER.map(name => [name, before[name][4]])) : DEFAULT_CUBE_COLORS
  const palette = useMemo(() => Object.fromEntries(FACE_ORDER.map(name => [name, CUBE_COLORS[DEFAULT_CUBE_COLORS[name]].hex])), [])
  const scanned = SCAN_ORDER.filter(name => faces[name]).length
  const validation = useMemo(() => scanned === 6 ? resolveCubeScanOrientation(faces) : null, [faces, scanned])
  const canUseCurrentOrientation = !!face && validation?.ambiguous && validateCubeFaces(faces).valid
  const reviewing = !plan && !face && scanned === 6

  const showPreview = (colors, progress = 0) => {
    setPreview(current => current?.progress === progress && sameCubeFace(current.colors, colors)
      ? current : { colors, progress })
  }

  const resetTracking = () => {
    scanRun.current = null
    liveRun.current = null
    checkRun.current = { key: '', count: 0, at: 0 }
    setPreview(null)
    setSeenFace(null)
    setMatchCount(null)
  }

  const loadFace = (name) => {
    scanRun.current = null
    setPreview(null)
    setFace(name)
    setDraft(faces[name] || EMPTY_FACE.map((_, index) => index === 4 ? DEFAULT_CUBE_COLORS[name] : null))
    setSelected(0)
    setMessage('')
  }

  const readScan = (samples, { hasGrid, trusted } = {}) => {
    if (!hasGrid) {
      scanRun.current = null
      setPreview(null)
      setScanNotice('等待完整九宫格入镜')
      return
    }
    const center = trusted?.[4] === false ? null : classifyCubeFace([samples[4]])[0]
    const detected = FACE_BY_CENTER[center]
    if (!detected) {
      scanRun.current = null
      setPreview(null)
      setScanNotice('中心颜色不清晰，请避开反光')
      return
    }
    const label = CUBE_COLORS[center].name + '色面'
    const calibrated = { ...centerSamples, [center]: samples[4] }
    const colors = classifyCubeFace(samples, calibrated).map((color, index) => trusted?.[index] === false ? null : color)
    colors[4] = center
    if (faces[detected]) {
      scanRun.current = null
      showPreview(colors, 1)
      setScanNotice(`${label}已采集，请换一面`)
      return
    }
    if (colors.includes(null)) {
      scanRun.current = null
      showPreview(colors)
      setScanNotice(`已识别${label}，请让九格清晰入镜`)
      return
    }
    const now = performance.now()
    const previous = scanRun.current
    const count = previous && now - previous.at <= 650 && sameCubeFace(previous.colors, colors)
      ? previous.count + 1
      : 1
    scanRun.current = { colors, count, at: now }
    showPreview(colors, count / STABLE_FRAMES)
    if (count < STABLE_FRAMES) {
      setScanNotice(`正在识别${label}，请保持不动`)
      return
    }
    scanRun.current = null
    setFaces(current => current[detected] ? current : { ...current, [detected]: colors })
    setCenterSamples(calibrated)
    setLastScanned(detected)
    setScanNotice(`已采集${label}`)
  }

  const captureManual = (samples) => {
    const center = classifyCubeFace([samples[4]])[0]
    if (center !== DEFAULT_CUBE_COLORS[face]) {
      setMessage(`当前选择的是${FACE_NAMES[face]}面，请让${CUBE_COLORS[DEFAULT_CUBE_COLORS[face]].name}色中心朝向镜头。`)
      return
    }
    const calibrated = { ...centerSamples, [center]: samples[4] }
    const colors = classifyCubeFace(samples, calibrated)
    colors[4] = center
    setCenterSamples(calibrated)
    setDraft(colors)
    setSelected(Math.max(0, colors.indexOf(null)))
    setMessage(colors.includes(null) ? '有色块无法确定，请点选补齐后保存修正。' : '请核对九格颜色，确认后保存修正。')
  }

  const saveFace = () => {
    setFaces(current => ({ ...current, [face]: draft }))
    setLastScanned(face)
    setMessage('')
  }

  const removeFace = () => {
    setFaces(current => {
      const next = { ...current }
      delete next[face]
      return next
    })
    if (lastScanned === face) setLastScanned(null)
    setFace(null)
    setScanNotice('等待重新采集')
    setMessage('')
  }

  const generate = async (example = false, useCurrentOrientation = false) => {
    const controller = new AbortController()
    request.current?.abort()
    request.current = controller
    setSolving(true)
    setMessage('')
    try {
      const input = example ? makeExampleCube() : useCurrentOrientation ? faces : validation.faces
      const solution = await solveCubeFaces(input, { signal: controller.signal })
      if (controller.signal.aborted) return
      setIsExample(example)
      setPlan(solution)
      setStep(0)
      setCheckIndex(0)
      setVerified(false)
      setWrongTurn(null)
      resetTracking()
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error.message)
    } finally {
      if (!controller.signal.aborted) setSolving(false)
    }
  }

  const readCheck = (samples, { hasGrid, trusted } = {}) => {
    if (verified || !checkFace) return
    if (!hasGrid) {
      liveRun.current = null
      checkRun.current.count = 0
      setPreview(null)
      setSeenFace(null)
      setMatchCount(null)
      return
    }
    const observed = classifyCubeFace(samples, centerSamples).map((color, index) => trusted?.[index] === false ? null : color)
    showPreview(observed)
    const observation = matchCubeObservation(candidates, observed)
    setSeenFace(observation?.face ?? null)
    const now = performance.now()
    const previous = liveRun.current
    const stable = previous && now - previous.at <= 650 && sameCubeFace(previous.colors, observed)
    const count = stable ? Math.min(previous.count + 1, STABLE_FRAMES) : 1
    liveRun.current = { colors: observed, count, at: now }
    if (count >= STABLE_FRAMES && observation?.usableCount >= 7) {
      const { matches } = observation
      if (matches.length === 1) {
        const [detected] = matches
        if (detected.move === move) {
          setWrongTurn(null)
          if (!finalStep) {
            setVerified(true)
            return
          }
        } else if (detected.move) {
          setWrongTurn(detected)
        }
      } else if (wrongTurn && matches.some(candidate => candidate.move === null) && !matches.includes(wrongTurn)) {
        setWrongTurn(null)
      }
    }
    const expected = after[checkFace]
    const matches = observed.filter((color, index) => color === expected[index]).length
    setMatchCount(observed[4] === expected[4] ? matches : -1)
    const run = checkRun.current
    const key = `${step}:${checkIndex}`
    const matchesFace = sameCubeFace(observed, expected)
    if (run.key !== key || now - run.at > 650 || !matchesFace) run.count = 0
    run.key = key
    run.at = now
    if (!matchesFace || ++run.count < STABLE_FRAMES) return
    run.count = 0
    setMatchCount(null)
    if (checkIndex === checks.length - 1) {
      setWrongTurn(null)
      setVerified(true)
    }
    else setCheckIndex(checkIndex + 1)
  }

  const advance = () => {
    if (!isExample && !verified) return
    setStep(step + 1)
    setCheckIndex(0)
    setVerified(false)
    setWrongTurn(null)
    resetTracking()
  }

  const scanAgain = () => {
    resetTracking()
    setFaces({})
    setCenterSamples({})
    setLastScanned(null)
    setPlan(null)
    setFace(null)
    setScanNotice('等待魔方入镜')
    setMessage('')
  }

  const openOnline = () => {
    resetTracking()
    setOnline(true)
  }

  const canSolve = validation?.valid && (!face || draft === faces[face])
  const scanning = !plan && !face && !solving && scanned < 6
  const showCamera = !completed && (!plan || !isExample)
  const workspaceClass = plan ? (isExample ? ' is-example' : ' is-live-lesson') : ''
  const displayMove = wrongTurn ? invertCubeMove(wrongTurn.move) : move
  const displayAngle = displayMove?.endsWith('2') ? '180°' : '90°'
  const displayDirection = displayMove?.endsWith('2') ? '' : displayMove?.endsWith("'") ? '逆时针 ' : '顺时针 '

  if (showLesson) {
    return (
      <main className="cube-game">
        <div className="cube-game-content">
          <CubeLessonVideo
            onPractice={() => { setShowLesson(false); openOnline() }}
            onScan={() => { setShowLesson(false); setOnline(false) }}
          />
        </div>
      </main>
    )
  }

  if (online) return <main className="cube-game"><div className="cube-game-content"><CubePlay onScan={() => setOnline(false)} onLesson={() => setShowLesson(true)} /></div></main>

  return (
    <main className="cube-game">
      <div className="cube-game-content">
        <header className="cube-intro">
          <div>
            <p className="cube-caption">AI-SOP · 实体魔方教学</p>
            <h1>{completed ? (plan.moves.length ? '魔方已复原' : '你的魔方已经复原') : plan ? '跟着动画转动' : reviewing ? '核对六面色块' : '采集魔方六面'}</h1>
          </div>
          <div className="cube-intro-actions">
            <button className="cube-secondary" type="button" disabled={solving}
              onClick={() => { resetTracking(); setShowLesson(true) }}>1 分钟动画</button>
            {!plan && <button className="cube-secondary" type="button" disabled={solving} onClick={() => generate(true)}>试用示例</button>}
            {plan && <button className="cube-secondary" type="button" onClick={scanAgain}>重新采集</button>}
            <button className="cube-secondary" type="button" disabled={solving} onClick={openOnline}>在线玩</button>
          </div>
        </header>

        {completed ? (
          <div className="cube-completion">
            <CubeTurn facelets={facesToFacelets(before)} palette={palette} />
            <p>{isExample ? '示例练习完成' : plan.moves.length ? '六面实拍校验通过' : '采集的六面已全部同色'}{plan.moves.length ? ` · ${plan.moves.length} 步` : ''}</p>
          </div>
        ) : (
          <div className={`cube-workspace${workspaceClass}${reviewing ? ' is-review' : ''}${scanning ? ' is-scanning' : ''}`}>
            <section className="cube-work-area">
              {!plan ? (
                <>
                  <div className="cube-scan-mode" role="group" aria-label="魔方采集模式">
                    <button className="cube-secondary" type="button" aria-pressed={!face} disabled={solving}
                      onClick={() => { setFace(null); setMessage('') }}>自动识别</button>
                    <button className="cube-secondary" type="button" aria-pressed={!!face} disabled={solving}
                      onClick={() => !face && loadFace(lastScanned || SCAN_ORDER.find(name => !faces[name]) || SCAN_ORDER[0])}>手动选面</button>
                  </div>
                  {reviewing ? (
                    <div className="cube-review-faces" aria-label="已采集六面">
                      {SCAN_ORDER.map(name => (
                        <button type="button" key={name} disabled={solving} onClick={() => loadFace(name)}
                          aria-label={`修正${FACE_NAMES[name]}面 ${name}`}>
                          <ColorChip color={DEFAULT_CUBE_COLORS[name]} />
                          <FaceGrid colors={faces[name]} label={`${name} 面色块`} />
                        </button>
                      ))}
                    </div>
                  ) : <div className="cube-scan-faces" role="group" aria-label="六面采集进度">
                    {SCAN_ORDER.map(name => {
                      const content = <>
                        <ColorChip color={DEFAULT_CUBE_COLORS[name]} />
                        <span>{name} {faces[name] ? '✓' : FACE_NAMES[name]}</span>
                      </>
                      const label = `${FACE_NAMES[name]}面 ${name}，${faces[name] ? '已采集' : '待采集'}`
                      return face ? (
                        <button key={name} type="button" disabled={solving} aria-pressed={face === name}
                          onClick={() => loadFace(name)} aria-label={label}>{content}</button>
                      ) : (
                        <div key={name} className={faces[name] ? 'is-scanned' : ''} aria-label={label}>{content}</div>
                      )
                    })}
                  </div>}
                  {face ? (
                    <>
                      <h2>{FACE_NAMES[face]}面 <span>{face}</span></h2>
                      <HoldInstruction face={face} centers={centers} />
                      <ScanFace {...{ face, draft, selected, setSelected, setDraft, onSave: saveFace }} />
                    </>
                  ) : lastScanned && !reviewing ? (
                    <div className="cube-scan-result">
                      <h2>最近采集 <ColorChip color={DEFAULT_CUBE_COLORS[lastScanned]} /></h2>
                      <FaceGrid colors={faces[lastScanned]} label={`${lastScanned} 面已识别色块`} />
                    </div>
                  ) : null}
                  <div className="cube-solve">
                    <span className="cube-caption" aria-live="polite">已采集 {scanned} / 6 面</span>
                    <button className="cube-primary" type="button" disabled={!canSolve || solving}
                      onClick={() => generate()}>{solving ? '正在计算复原步骤…' : '生成复原步骤'}</button>
                    {canUseCurrentOrientation && (
                      <button className="cube-secondary" type="button" disabled={solving || draft !== faces[face]}
                        onClick={() => generate(false, true)}>按当前朝向求解</button>
                    )}
                  </div>
                  {face && faces[face] && (
                    <button className="cube-secondary cube-rescan-face" type="button" disabled={solving} onClick={removeFace}>转为自动重扫</button>
                  )}
                  <p className="cube-status" role="status">{message || (validation && !validation.valid ? validation.message : '')}</p>
                </>
              ) : (
                <>
                  <p className="cube-caption">第 {step + 1} / {plan.moves.length} 步 · {isExample ? '示例练习' : '双阶段复原'}</p>
                  <progress className="cube-progress" value={step + Number(verified)} max={plan.moves.length} aria-label="复原进度" />
                  <h2 className="cube-move"><strong>{displayMove}</strong><span>{wrongTurn ? '撤销错转' : '转动'} <ColorChip color={centers[displayMove[0]]} /> 面<br />{displayDirection}{displayAngle}</span></h2>
                  <p className="cube-hold" role="status">{wrongTurn ? `检测到 ${wrongTurn.move}。按动画撤销后再继续。` : '正对转动面判断方向，只转该面所在的一层。'}</p>
                  <CubeTurn facelets={facesToFacelets(wrongTurn?.faces || before)} move={displayMove} palette={palette} />
                  <div className="cube-next">
                    <button className="cube-primary" type="button" disabled={!verified && !isExample} onClick={advance}>
                      {step + 1 === plan.moves.length ? '完成复原' : '进入下一步'}
                    </button>
                  </div>
                </>
              )}
            </section>
            {showCamera && (
              <section className="cube-work-area cube-camera-area" hidden={reviewing}>
                <h2>{plan ? '实时校验' : '摄像头采集'}</h2>
                <p className="cube-hold">{plan ? '转完后只调整整颗魔方的朝向。' : face ? `手动采集${FACE_NAMES[face]}面，确认后保存修正。` : '任选一面正对九宫格，让九格中心落入小框。'}</p>
                {plan && (
                  <div className="cube-check">
                    {verified ? <p className="cube-success" role="status">本步校验通过</p> : (
                      <>
                        <div>
                          <p className="cube-caption">{finalStep ? `最终复核 ${checkIndex + 1} / ${checks.length} 面` : '无法确认时，按下方朝向补验'}</p>
                          <HoldInstruction face={checkFace} centers={centers} />
                          <p className="cube-status" aria-live="polite">
                            {matchCount === -1 ? (seenFace ? `看到${CUBE_COLORS[centers[seenFace]].name}色面，${finalStep ? '请换到指定面' : '若证据不足请换面'}` : '请让中心格清晰入镜') : matchCount === 9 ? '保持不动，正在确认' :
                              matchCount == null ? '等待摄像头比对' : `已匹配 ${matchCount} / 9 格，请检查转动和朝向`}
                          </p>
                          {!finalStep && !seenFace && suggestedFace !== checkFace && suggestedFace && (
                            <span className="cube-caption">也可先展示 <ColorChip color={centers[suggestedFace]} /> 面</span>
                          )}
                        </div>
                        <FaceGrid colors={after[checkFace]} label="转动后的预期排列" />
                      </>
                    )}
                  </div>
                )}
                <CubeCamera faceLabel={(plan ? checkFace : face) ? `${plan ? checkFace : face} 面` : undefined}
                  checkGrid={scanning || (!!plan && !verified)}
                  checkStickers={scanning || (!!plan && !verified)}
                  previewColors={preview?.colors.map(color => CUBE_COLORS[color]?.hex)}
                  capturing={scanning ? preview?.progress : 0}
                  onCapture={!plan && face && !solving ? captureManual : undefined}
                  onFrame={plan ? (!verified ? readCheck : undefined) : scanning ? readScan : undefined} />
                {!plan && <p className="cube-status" role="status">{
                  scanned === 6 ? '六面采集完成' : face ? '自动采集已暂停' : scanNotice
                }</p>}
              </section>
            )}
          </div>
        )}
        {!plan && <p className="cube-note">采集时只转动整颗魔方，保持色块排列不变。</p>}
      </div>
    </main>
  )
}
