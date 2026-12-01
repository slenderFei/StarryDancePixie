import React, { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import './CubeTurn.css'

const FACE_ORDER = 'URFDLB'
const DEFAULT_PALETTE = {
  U: '#f8fafc',
  R: '#ef4444',
  F: '#22c55e',
  D: '#facc15',
  L: '#fb923c',
  B: '#3b82f6',
}

// All grids are read left-to-right from outside their face.
const FACE_VECTORS = {
  U: { normal: [0, 1, 0], right: [1, 0, 0], up: [0, 0, -1] },
  R: { normal: [1, 0, 0], right: [0, 0, -1], up: [0, 1, 0] },
  F: { normal: [0, 0, 1], right: [1, 0, 0], up: [0, 1, 0] },
  D: { normal: [0, -1, 0], right: [1, 0, 0], up: [0, 0, 1] },
  L: { normal: [-1, 0, 0], right: [0, 0, 1], up: [0, 1, 0] },
  B: { normal: [0, 0, -1], right: [-1, 0, 0], up: [0, 1, 0] },
}
const TURN_DURATION = 800
const TURN_LEAD_IN = 420
const ORBIT_KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

function makeScene() {
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xe9f5ff, 0x59617a, 2.2))
  const light = new THREE.DirectionalLight(0xffffff, 2.1)
  light.position.set(3, 5, 6)
  scene.add(light)
  return scene
}

function makeCube(facelets, palette, activeFace, scene, highlightLayer) {
  const axis = new THREE.Vector3(...FACE_VECTORS[activeFace].normal)
  const body = new RoundedBoxGeometry(0.97, 0.97, 0.97, 2, 0.085)
  const sticker = new RoundedBoxGeometry(0.84, 0.84, 0.034, 2, 0.016)
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: '#151a24', roughness: 0.55 })
  const layerMaterial = new THREE.MeshStandardMaterial({ color: '#324452', roughness: 0.52 })
  const materials = Object.fromEntries([...FACE_ORDER].map((face) => [
    face,
    new THREE.MeshBasicMaterial({ color: palette[face] }),
  ]))
  const cube = new THREE.Group()
  const layer = new THREE.Group()
  cube.add(layer)
  scene.add(cube)
  const pieces = new Map()
  for (let x = -1; x <= 1; x += 1) {
    for (let y = -1; y <= 1; y += 1) {
      for (let z = -1; z <= 1; z += 1) {
        if (x === 0 && y === 0 && z === 0) continue
        const position = new THREE.Vector3(x, y, z)
        const inLayer = position.dot(axis) === 1
        const piece = new THREE.Mesh(body, inLayer && highlightLayer ? layerMaterial : bodyMaterial)
        piece.position.copy(position)
        pieces.set(position.toArray().join(','), piece)
        if (inLayer) layer.add(piece)
        else cube.add(piece)
      }
    }
  }

  const stickerNormal = new THREE.Vector3(0, 0, 1)
  for (const face of FACE_ORDER) {
    const { normal, right, up } = FACE_VECTORS[face]
    const offset = FACE_ORDER.indexOf(face) * 9
    const outward = new THREE.Vector3(...normal)
    const horizontal = new THREE.Vector3(...right)
    const vertical = new THREE.Vector3(...up)
    for (let index = 0; index < 9; index += 1) {
      const row = Math.floor(index / 3)
      const column = index % 3
      const position = outward.clone().addScaledVector(horizontal, column - 1)
        .addScaledVector(vertical, 1 - row)
      const facelet = facelets?.[offset + index] || face
      const square = new THREE.Mesh(sticker, materials[facelet] || materials[face])
      square.position.copy(outward).multiplyScalar(0.49)
      square.quaternion.setFromUnitVectors(stickerNormal, outward)
      pieces.get(position.toArray().join(',')).add(square)
    }
  }

  return {
    layer,
    axis,
    dispose() {
      scene.remove(cube)
      body.dispose()
      sticker.dispose()
      bodyMaterial.dispose()
      layerMaterial.dispose()
      Object.values(materials).forEach((material) => material.dispose())
    },
  }
}

function turnRadians(move) {
  if (!move) return 0
  if (move.endsWith('2')) return -Math.PI
  return move.endsWith("'") ? Math.PI / 2 : -Math.PI / 2
}

function faceSnapshot(facelets, face, turns) {
  const offset = FACE_ORDER.indexOf(face) * 9
  let squares = Array.from({ length: 9 }, (_, index) => facelets?.[offset + index] || face)
  for (let turn = 0; turn < turns; turn += 1) {
    squares = [6, 3, 0, 7, 4, 1, 8, 5, 2].map((index) => squares[index])
  }
  return squares
}

export default function CubeTurn({ facelets, move, palette = DEFAULT_PALETTE, interactive = false, onTurnEnd }) {
  const hostRef = useRef(null)
  const graphicsRef = useRef(null)
  const onTurnEndRef = useRef(onTurnEnd)
  const [unavailable, setUnavailable] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [replay, setReplay] = useState(0)
  const [playbackSpeed, setPlaybackSpeed] = useState(1)
  const [snapshot, setSnapshot] = useState(null)
  const paletteKey = FACE_ORDER.split('').map((face) => palette[face] || DEFAULT_PALETTE[face]).join('|')
  const colors = useMemo(() => Object.fromEntries(paletteKey.split('|').map((color, index) => [
    FACE_ORDER[index], color,
  ])), [paletteKey])
  const activeFace = FACE_VECTORS[move?.[0]] ? move[0] : 'F'
  const viewingAfter = snapshot?.facelets === facelets && snapshot?.move === move && snapshot?.after
  const angle = turnRadians(move)

  useEffect(() => {
    onTurnEndRef.current = onTurnEnd
  }, [onTurnEnd])

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const host = hostRef.current
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
    } catch {
      setUnavailable(true)
      return undefined
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    renderer.domElement.setAttribute('aria-hidden', 'true')
    host.appendChild(renderer.domElement)
    const scene = makeScene()
    const camera = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.1, 30)
    const draw = () => renderer.render(scene, camera)
    let orbit
    if (interactive) {
      camera.position.set(3.2, 2.85, 7.5)
      orbit = new OrbitControls(camera, renderer.domElement)
      orbit.enablePan = false
      orbit.enableZoom = false
      orbit.minPolarAngle = 0.12
      orbit.maxPolarAngle = Math.PI - 0.12
      orbit.addEventListener('change', draw)
      orbit.update()
    }
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = host
      if (!width || !height) return
      const aspect = width / height
      const halfHeight = Math.max(2.72, 2.72 / aspect)
      camera.left = -halfHeight * aspect
      camera.right = halfHeight * aspect
      camera.top = halfHeight
      camera.bottom = -halfHeight
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      draw()
    }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(host)
    const onContextLost = () => setUnavailable(true)
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)
    graphicsRef.current = { scene, camera, draw, orbit }
    setUnavailable(false)
    resize()
    return () => {
      graphicsRef.current = null
      resizeObserver.disconnect()
      orbit?.dispose()
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost)
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [interactive])

  useEffect(() => {
    const graphics = graphicsRef.current
    const finishTurn = () => {
      if (interactive && angle) onTurnEndRef.current?.()
    }
    if (!graphics || unavailable) {
      if (!interactive || !angle) return undefined
      const frame = requestAnimationFrame(finishTurn)
      return () => cancelAnimationFrame(frame)
    }
    const { scene, camera, draw } = graphics
    if (!interactive) {
      const { normal, right, up } = FACE_VECTORS[activeFace]
      camera.position.set(...normal).multiplyScalar(7.5)
        .addScaledVector(new THREE.Vector3(...right), 3.2)
        .addScaledVector(new THREE.Vector3(...up), 2.85)
      camera.up.set(...up)
      camera.lookAt(0, 0, 0)
    }

    const { layer, axis, dispose } = makeCube(facelets, colors, activeFace, scene, !interactive)
    let frame
    if (!angle || reducedMotion) {
      layer.setRotationFromAxisAngle(axis, viewingAfter || interactive ? angle : 0)
      draw()
      if (interactive && angle) frame = requestAnimationFrame(finishTurn)
    } else {
      const start = performance.now() + (interactive ? 0 : TURN_LEAD_IN)
      const duration = interactive ? (Math.abs(angle) === Math.PI ? 400 : 300) : TURN_DURATION / playbackSpeed
      const advance = (now) => {
        const progress = Math.min(1, Math.max(0, (now - start) / duration))
        const eased = progress * progress * (3 - 2 * progress)
        layer.setRotationFromAxisAngle(axis, angle * eased)
        draw()
        if (progress < 1) frame = requestAnimationFrame(advance)
        else finishTurn()
      }
      draw()
      frame = requestAnimationFrame(advance)
    }
    return () => {
      cancelAnimationFrame(frame)
      dispose()
    }
  }, [activeFace, angle, colors, facelets, interactive, playbackSpeed, reducedMotion, replay, unavailable, viewingAfter])

  const staticPreview = reducedMotion || unavailable
  const turns = viewingAfter ? (angle === Math.PI / 2 ? 3 : Math.round(-angle / (Math.PI / 2))) : 0
  const play = () => {
    if (staticPreview) setSnapshot({ facelets, move, after: !viewingAfter })
    else setReplay((value) => value + 1)
  }
  const orbitWithKeys = (event) => {
    const { orbit, camera } = graphicsRef.current || {}
    const direction = ORBIT_KEYS[event.key]
    if (!orbit || !direction) return
    event.preventDefault()
    const spherical = new THREE.Spherical().setFromVector3(camera.position)
    spherical.theta += direction[0] * 0.22
    spherical.phi += direction[1] * 0.22
    camera.position.setFromSpherical(spherical)
    orbit.update()
  }

  return (
    <div className="cube-turn">
      <div
        className="cube-turn-stage"
        role={interactive ? undefined : 'img'}
        aria-label={!interactive ? (move ? `魔方 ${move} 转动演示` : '三阶魔方') : undefined}
      >
        <div className={`cube-turn-canvas${interactive ? ' is-orbitable' : ''}`} ref={hostRef} hidden={unavailable}
          tabIndex={interactive && !unavailable ? 0 : undefined}
          role={interactive ? 'group' : undefined}
          aria-label={interactive ? '魔方视角，使用方向键旋转' : undefined}
          onKeyDown={interactive ? orbitWithKeys : undefined} />
        {unavailable && interactive ? (
          <div className="cube-turn-net">
            {[...'ULFRBD'].map((face) => (
              <div className="cube-turn-flat" key={face} aria-label={`${face} 面`}>
                {faceSnapshot(facelets, face, 0).map((color, index) => (
                  <i key={index} style={{ backgroundColor: colors[color] }} />
                ))}
                <span>{face}</span>
              </div>
            ))}
          </div>
        ) : unavailable && (
          <div className="cube-turn-flat" aria-hidden="true">
            {faceSnapshot(facelets, activeFace, turns).map((color, index) => (
              <i key={index} style={{ backgroundColor: colors[color] }} />
            ))}
          </div>
        )}
      </div>
      {move && !interactive && (
        <div className="cube-turn-controls">
          {!staticPreview && (
            <div className="cube-turn-speeds" role="group" aria-label="演示速度">
              {[0.5, 1].map((speed) => (
                <button key={speed} type="button" aria-pressed={playbackSpeed === speed}
                  onClick={() => setPlaybackSpeed(speed)}>{speed}×</button>
              ))}
            </div>
          )}
          {staticPreview ? (
            <button type="button" className="cube-turn-replay" onClick={play}>
              {viewingAfter ? '查看转动前' : '查看转动后'}
            </button>
          ) : (
            <button type="button" className="cube-turn-replay cube-turn-replay-icon"
              aria-label="重播转动" title="重播转动" onClick={play}>
              <span aria-hidden="true">↻</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
