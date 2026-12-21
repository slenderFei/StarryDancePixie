import React, { useMemo, useState, useEffect } from 'react'
import useGameStore from '../store/gameStore'
import './LoadingScreen.css'

function LoadingScreen() {
  const { startGame, cameraReady } = useGameStore()
  const [showContent, setShowContent] = useState(false)
  const [typedText, setTypedText] = useState('')

  const welcomeText = '欢迎来到星光词汇挑战！'
  const decorations = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        id: i,
        left: `${Math.random() * 100}%`,
        top: `${Math.random() * 100}%`,
        animationDelay: `${Math.random() * 5}s`,
        fontSize: `${Math.random() * 16 + 9}px`,
        glyph: ['✦', '✧', '✺', '✹'][Math.floor(Math.random() * 4)],
      })),
    [],
  )

  useEffect(() => {
    const timer = setTimeout(() => setShowContent(true), 500)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!showContent) return undefined
    let index = 0
    const typeTimer = setInterval(() => {
      if (index <= welcomeText.length) {
        setTypedText(welcomeText.slice(0, index))
        index += 1
      } else {
        clearInterval(typeTimer)
      }
    }, 100)
    return () => clearInterval(typeTimer)
  }, [showContent])

  return (
    <div className={`loading-screen ${showContent ? 'show' : ''}`}>
      <div className="loading-content loading-content-wide">
        <div className="logo-section">
          <div className="logo-stars">
            <span className="star star-1">⭐</span>
            <span className="star star-2">✨</span>
            <span className="star star-3">🌟</span>
            <span className="star star-4">✨</span>
            <span className="star star-5">⭐</span>
          </div>
          <div className="logo-sprite">
            <div className="sprite-body"></div>
            <div className="sprite-face">
              <div className="sprite-eyes">
                <span className="eye left"></span>
                <span className="eye right"></span>
              </div>
              <div className="sprite-blush left"></div>
              <div className="sprite-blush right"></div>
              <div className="sprite-smile"></div>
            </div>
            <div className="sprite-wings">
              <div className="wing left"></div>
              <div className="wing right"></div>
            </div>
          </div>
        </div>

        <h1 className="main-title">
          <span className="title-icon">✨</span>
          星光词汇挑战
          <span className="title-icon">✨</span>
        </h1>

        <p className="welcome-text">
          {typedText}
          <span className="cursor">|</span>
        </p>

        <div className="camera-notice">
          <span className="camera-icon">{cameraReady ? '📷' : '⏳'}</span>
          <span className="camera-text">
            {cameraReady ? '摄像头已就绪！' : '正在准备摄像头...'}
          </span>
        </div>

        <div className="mode-section">
          <h2 className="mode-heading">选一个游戏模式</h2>
          <div className="mode-cards">
            <div className="mode-card arcade-versus-slot ready">
              <span className="mode-icon" aria-hidden="true">🧩</span>
              <span className="mode-title">三阶魔方</span>
              <span className="mode-desc">在线挑战三阶魔方，或用摄像头扫描实体魔方，跟随 3D 动画复原。</span>
              <div className="versus-actions">
                <button type="button" className="mode-sub-btn accent" onClick={() => startGame({ mode: 'cube-online' })}>在线玩</button>
                <button type="button" className="mode-sub-btn" onClick={() => startGame({ mode: 'cube' })}>实体教学</button>
                <button type="button" className="mode-sub-btn" onClick={() => startGame({ mode: 'cube-lesson' })}>1 分钟动画</button>
              </div>
            </div>

            <button
              type="button"
              className={`mode-card ${cameraReady ? 'ready' : ''}`}
              onClick={() => startGame({ mode: 'classic' })}
              disabled={!cameraReady}
              aria-disabled={!cameraReady}
            >
              <span className="mode-icon">📚</span>
              <span className="mode-title">体感学单词（经典）</span>
              <span className="mode-desc">跟随动作提示，在 3D 场景里学完词表。</span>
            </button>

            <div
              className={`mode-card arcade-versus-slot ${cameraReady ? 'ready' : ''}`}
              aria-disabled={!cameraReady}
            >
              <span className="mode-icon">🎈</span>
              <span className="mode-title">气球跳跳碰（全屏摄像头）</span>
              <span className="mode-desc">
                单词气球带不同分值，稀有高分球更快更小。连击冲高分，双人时左右两侧分别代表 P1 / P2。
              </span>
              <div className="versus-actions">
                <button
                  type="button"
                  className="mode-sub-btn"
                  onClick={() => startGame({ mode: 'balloon', versus: false })}
                  disabled={!cameraReady}
                >
                  单机
                </button>
                <button
                  type="button"
                  className="mode-sub-btn accent"
                  onClick={() => startGame({ mode: 'balloon', versus: true })}
                  disabled={!cameraReady}
                >
                  双人竞赛
                </button>
              </div>
            </div>

            <div className="mode-card arcade-versus-slot ready">
              <span className="mode-icon">✍️</span>
              <span className="mode-title">Type Words · 单词练习</span>
              <span className="mode-desc">直接打开 Type Words 的单词练习页面，在项目内完成键盘跟打训练。</span>
              <div className="versus-actions">
                <button
                  type="button"
                  className="mode-sub-btn spelling-start"
                  onClick={() => startGame({ mode: 'fruit', versus: false })}
                >
                  进入 Type Words
                </button>
              </div>
            </div>

            <div
              className={`mode-card arcade-versus-slot ${cameraReady ? 'ready' : ''}`}
              aria-disabled={!cameraReady}
            >
              <span className="mode-icon">🪢</span>
              <span className="mode-title">虚拟跳绳</span>
              <span className="mode-desc">
                摄像头里画出跳绳，双脚每跳过一次计数一次，60 秒结束后进入排行榜。
              </span>
              <div className="versus-actions">
                <button
                  type="button"
                  className="mode-sub-btn rope-start"
                  onClick={() => startGame({ mode: 'rope', versus: false })}
                  disabled={!cameraReady}
                >
                  开始挑战
                </button>
              </div>
            </div>

            <div className="mode-card arcade-versus-slot ready">
              <span className="mode-icon">🏃</span>
              <span className="mode-title">星光大冒险 · 横版闯关</span>
              <span className="mode-desc">
                三段原创横版关卡，支持体感、键盘和触控操作，收集单词方块冲向终点。
              </span>
              <div className="versus-actions">
                <button
                  type="button"
                  className="mode-sub-btn platformer-start"
                  onClick={() => startGame({ mode: 'platformer', versus: false })}
                >
                  开始冒险
                </button>
              </div>
            </div>

            <div className="mode-card arcade-versus-slot herb-mode-card ready">
              <span className="mode-icon">🌿</span>
              <span className="mode-title">识别中草药村</span>
              <span className="mode-desc">认识人参、枸杞、菊花等 6 味药材，观察产地习性，用动作或语音完成本草挑战。</span>
              <div className="versus-actions">
                <button type="button" className="mode-sub-btn herb-start" onClick={() => startGame({ mode: 'herb' })}>
                  进入药材村
                </button>
              </div>
            </div>

            <div className="mode-card arcade-versus-slot cat-mode-card ready">
              <span className="mode-icon">🐾</span>
              <span className="mode-title">猫武士 · 月影巡林</span>
              <span className="mode-desc">化身猫武士完成六项巡林任务：潜行、警戒、挥爪、追踪、跃溪与族群集结。</span>
              <div className="versus-actions">
                <button type="button" className="mode-sub-btn cat-start" onClick={() => startGame({ mode: 'catwarrior' })}>开始巡林</button>
              </div>
            </div>

            <div
              className={`mode-card arcade-versus-slot gnm-mode-card ${cameraReady ? 'ready' : ''}`}
              aria-disabled={!cameraReady}
            >
              <span className="mode-icon">◉</span>
              <span className="mode-title">GNM Head · 表情挑战</span>
              <span className="mode-desc">
                用微笑、眨眼和转头驱动 GNM 3D 头像，在限时表情挑战中冲击连击高分。
              </span>
              <div className="versus-actions">
                <button
                  type="button"
                  className="mode-sub-btn gnm-start"
                  onClick={() => startGame({ mode: 'gnm', versus: false })}
                  disabled={!cameraReady}
                >
                  开始同步
                </button>
              </div>
            </div>
          </div>
        </div>

        {!cameraReady && (
          <p className="mode-wait-muted">请先允许摄像头并开始检测，按钮即可亮起。</p>
        )}

        <div className="menu-footer">
          <span>上半身入镜</span>
          <span>保持光线充足</span>
          <span>挥动手臂开始挑战</span>
        </div>
      </div>

      <div className="bg-decorations">
        {decorations.map((star) => (
          <div
            key={star.id}
            className="floating-star"
            style={{
              left: star.left,
              top: star.top,
              animationDelay: star.animationDelay,
              fontSize: star.fontSize,
            }}
          >
            {star.glyph}
          </div>
        ))}
      </div>
    </div>
  )
}

export default LoadingScreen
