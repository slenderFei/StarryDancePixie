import React, { useCallback, useEffect, useRef, useState } from 'react'
import { sampleCubeFace } from '../../utils/cubeCamera'
import './CubeCamera.css'

function cameraError(error) {
  if (error.name === 'NotAllowedError') return '摄像头权限未开启。请在浏览器中允许访问，或手动录入。'
  if (error.name === 'NotFoundError') return '未检测到摄像头，可手动录入。'
  return '摄像头无法启动，可重试或手动录入。'
}

export default function CubeCamera({
  onCapture, onFrame, faceLabel, checkGrid = false, checkStickers = false, previewColors, capturing = 0,
}) {
  const videoRef = useRef(null)
  const guideRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const requestRef = useRef(0)
  const onFrameRef = useRef(onFrame)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const shouldSample = !!onFrame && status === 'ready'

  const releaseCamera = useCallback(() => {
    requestRef.current += 1
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  useEffect(() => releaseCamera, [releaseCamera])

  const readFace = (options) => {
    try {
      return sampleCubeFace(videoRef.current, guideRef.current, canvasRef.current, options)
    } catch {
      // A stream can stop between the capture click and reading the frame.
      return null
    }
  }

  useEffect(() => { onFrameRef.current = onFrame }, [onFrame])

  useEffect(() => {
    if (!shouldSample) return undefined
    let lastFrameTime
    const timer = window.setInterval(() => {
      const video = videoRef.current
      if (document.hidden || !streamRef.current || video.readyState < 2 || video.currentTime === lastFrameTime) return
      lastFrameTime = video.currentTime
      const frame = readFace({ checkGrid, checkStickers })
      if (!frame) return
      if (checkGrid || checkStickers) {
        const { samples, ...quality } = frame
        onFrameRef.current?.(samples, quality)
      } else {
        onFrameRef.current?.(frame)
      }
    }, 180)
    return () => window.clearInterval(timer)
  }, [shouldSample, checkGrid, checkStickers])

  const openCamera = async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('摄像头需要在 HTTPS 或本地页面使用，也可手动录入。')
      return
    }
    setStatus('starting')
    const request = ++requestRef.current
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
      })
      if (request !== requestRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      streamRef.current = stream
      stream.getVideoTracks().forEach((track) => track.addEventListener('ended', () => {
        if (streamRef.current !== stream) return
        releaseCamera()
        setStatus('idle')
        setError('摄像头连接已断开，可重试或手动录入。')
      }, { once: true }))

      const video = videoRef.current
      video.srcObject = stream
      await video.play()
      if (request === requestRef.current) setStatus('ready')
    } catch (err) {
      if (request !== requestRef.current) return
      releaseCamera()
      setStatus('idle')
      setError(cameraError(err))
    }
  }

  const closeCamera = () => {
    releaseCamera()
    setStatus('idle')
    setError('')
  }

  const capture = () => {
    setError('')
    const samples = readFace()
    if (samples) onCapture(samples)
    else setError('摄像头画面还未就绪，请稍后重试。')
  }

  return (
    <section className="cube-camera" aria-label={faceLabel ? `魔方摄像头 · ${faceLabel}` : '魔方摄像头采集'}>
      <div className={`cube-camera-preview ${status === 'ready' ? 'is-live' : ''}`}>
        <video ref={videoRef} muted playsInline aria-label="实时摄像头画面" />
        <div className="cube-camera-guide" ref={guideRef} aria-hidden="true">
          {Array.from({ length: 9 }, (_, index) => (
            <span key={index}>
              {status === 'ready' && previewColors?.[index] && (
                <i style={{ backgroundColor: previewColors[index] }} />
              )}
            </span>
          ))}
          {status === 'ready' && capturing > 0 && (
            <div className="cube-camera-progress" style={{ '--cube-capture-progress': Math.min(1, capturing) }} />
          )}
        </div>
        {status !== 'ready' && (
          <div className="cube-camera-idle">
            {status === 'starting' ? (
              <span role="status">正在连接摄像头…</span>
            ) : (
              <button className="cube-camera-primary" type="button" onClick={openCamera}>开启摄像头</button>
            )}
          </div>
        )}
      </div>
      <canvas ref={canvasRef} hidden />
      {status !== 'idle' && (
        <div className="cube-camera-actions">
          {status === 'ready' && onCapture && (
            <button className="cube-camera-primary" type="button" onClick={capture}>采集{faceLabel ? ` ${faceLabel}` : '当前面'}</button>
          )}
          <button className="cube-camera-close" type="button" onClick={closeCamera}>
            {status === 'starting' ? '取消连接' : '关闭摄像头'}
          </button>
        </div>
      )}
      {error && <p className="cube-camera-error" role="alert">{error}</p>}
    </section>
  )
}
