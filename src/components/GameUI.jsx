import React, { useEffect } from 'react'
import useGameStore from '../store/gameStore'
import { canAccessAdmin, logout } from '../utils/auth'
import { getJumpRopeLeaderboard } from '../utils/gameRecords'
import './GameUI.css'

function modeTitle(playMode, arcadeVersus) {
  if (playMode === 'balloon')
    return arcadeVersus ? '🎈 气球跳跳碰 · 双人' : '🎈 气球跳跳碰 · 单机'
  if (playMode === 'fruit') return '⌨️ Type Words · 单词练习'
  if (playMode === 'rope') return '🪢 虚拟跳绳'
  if (playMode === 'platformer') return '🏃 星光大冒险 · 横版闯关'
  if (playMode === 'gnm') return '◉ GNM Head · 表情挑战'
  if (playMode === 'herb') return '🌿 识别中草药村'
  if (playMode === 'catwarrior') return '🐾 猫武士 · 月影巡林'
  if (playMode === 'cube' || playMode === 'cube-online' || playMode === 'cube-lesson') return '三阶魔方'
  return '星光词汇挑战'
}

function GameUI({ session, onOpenAdmin, onSessionChange }) {
  const gameState = useGameStore((s) => s.gameState)
  const score = useGameStore((s) => s.score)
  const completedWords = useGameStore((s) => s.completedWords)
  const words = useGameStore((s) => s.words)
  const resetGame = useGameStore((s) => s.resetGame)
  const startGame = useGameStore((s) => s.startGame)
  const arcadeResult = useGameStore((s) => s.arcadeResult)
  const playMode = useGameStore((s) => s.playMode)
  const arcadeVersus = useGameStore((s) => s.arcadeVersus)
  const canExit =
    gameState === 'learning' ||
    gameState === 'action_pending' ||
    gameState === 'action_success' ||
    gameState === 'arcade_playing' ||
    gameState === 'completed'

  useEffect(() => {
    if (!canExit) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' || event.key === 'Esc') {
        resetGame()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [canExit, resetGame])

  const handleLogout = () => {
    logout()
    onSessionChange()
  }

  const accountActions = (
    <div className="account-actions">
      <span>{session?.username}</span>
      {canAccessAdmin(session) && (
        <button type="button" onClick={onOpenAdmin}>
          后台
        </button>
      )}
      <button type="button" onClick={handleLogout}>
        退出
      </button>
    </div>
  )

  if (gameState === 'completed' && arcadeResult) {
    const r = arcadeResult
    const versus = !!(r.arcadeVersus ?? r.fruitVersus)
    const learned = r.poppedWords.length
    const rate = r.sessionTotal > 0 ? Math.min(100, Math.round((learned / r.sessionTotal) * 100)) : 0
    const isSpelling = r.playMode === 'fruit'
    const isRope = r.playMode === 'rope'
    const isBalloon = r.playMode === 'balloon'
    const isPlatformer = r.playMode === 'platformer'
    const isGnm = r.playMode === 'gnm'
    const isHerb = r.playMode === 'herb'
    const isCat = r.playMode === 'catwarrior'
    const typingAccuracy = Number(r.typingAccuracy ?? rate)
    const typingWpm = Number(r.typingWpm || 0)
    const ropeLeaderboard = isRope ? getJumpRopeLeaderboard(5) : []
    const balloonScore = Number(r.score || 0)
    const platformerScore = Number(r.score || r.rankScore || 0)
    const platformerStats = r.platformerStats || {}
    const platformerLevels = platformerStats.totalLevels
      ? `${platformerStats.levelsCompleted || 0}/${platformerStats.totalLevels}`
      : r.completed
        ? '3/3'
        : '0/3'

    return (
      <div className="game-ui completion-screen">
        {accountActions}
        <div className="completion-card arcade-complete">
          <h1 className="completion-title">
            {isRope && r.newRecord
              ? '🏆 新纪录！'
              : isHerb
              ? '本草通关！'
              : isCat
              ? '巡林完成！'
              : isGnm
              ? r.completed
                ? '表情同步满分！'
                : '表情挑战完成'
              : isPlatformer && r.completed
                ? '🎯 全部通关！'
                : '🎯 一局结束啦！'}
          </h1>
          <p className="arcade-complete-sub">{modeTitle(r.playMode, versus)}</p>

          <div className="completion-stats arcade-stats-row">
            <div className="stat-item highlight">
              <span className="stat-icon">
                {isBalloon ? '🎈' : isRope ? '🪢' : isPlatformer ? '🏃' : isGnm ? '◉' : isHerb ? '🌿' : isCat ? '🐾' : '✍️'}
              </span>
              <span className="stat-value">
                {isRope
                  ? r.jumpCount || 0
                  : isBalloon
                    ? balloonScore
                    : isPlatformer
                      ? platformerScore
                      : isGnm
                        ? r.score || 0
                        : isSpelling
                          ? r.score || 0
                        : isHerb
                          ? r.score || 0
                        : isCat
                          ? r.score || 0
                        : learned}
              </span>
              <span className="stat-label">
                {isRope
                  ? '跳绳次数'
                  : isBalloon || isPlatformer || isGnm || isHerb || isCat || isSpelling
                    ? '本局得分'
                    : '拼对单词'}
              </span>
            </div>
            <div className="stat-item">
              <span className="stat-icon">
                {isRope ? '⏱️' : isBalloon ? '⚡' : isPlatformer ? '🪙' : isGnm ? '✓' : isHerb ? '📖' : isCat ? '🗺️' : '📦'}
              </span>
              <span className="stat-value">
                {isRope
                  ? r.pace || r.jumpCount || 0
                  : isBalloon
                    ? learned
                    : isPlatformer
                      ? r.coins || 0
                      : isGnm
                        ? r.completedChallenges || 0
                        : isSpelling
                          ? learned
                        : isHerb
                          ? r.completedHerbs || learned
                        : isCat
                          ? r.catMissions || learned
                        : r.sessionTotal}
              </span>
              <span className="stat-label">
                {isRope
                  ? '平均配速 · 次/分'
                    : isBalloon
                      ? '击破单词'
                    : isSpelling
                      ? '完成单词'
                    : isPlatformer
                      ? '金币'
                      : isGnm
                        ? '完成动作'
                        : isHerb
                          ? '认识药材'
                        : isCat
                          ? '巡林任务'
                        : '本局总数'}
              </span>
            </div>
            {isRope ? (
              <div className="stat-item">
                <span className="stat-icon">⚡</span>
                <span className="stat-value">{r.grade || 'C'}</span>
                <span className="stat-label">挑战评级</span>
              </div>
            ) : (
              <div className="stat-item">
              <span className="stat-icon">{isSpelling ? '🎯' : isPlatformer ? '📚' : isGnm ? '○' : '💨'}</span>
              <span className="stat-value">{isSpelling ? `${typingAccuracy}%` : isPlatformer ? learned : r.missed}</span>
              <span className="stat-label">
                {isSpelling ? '准确率' : isPlatformer ? '学到单词' : isGnm ? '跳过动作' : '漏接'}
              </span>
              </div>
            )}
            <div className="stat-item">
              <span className="stat-icon">{isSpelling ? '⌨️' : isPlatformer ? '🏁' : isGnm ? '↯' : isCat ? '⭐' : '🏆'}</span>
              <span className="stat-value">
                {isRope
                  ? r.bestCombo || r.rankScore || r.jumpCount || 0
                  : isSpelling
                    ? typingWpm
                  : isBalloon
                    ? r.bestCombo || 0
                    : isPlatformer
                      ? platformerLevels
                      : isGnm
                        ? r.bestCombo || 0
                      : isCat
                        ? r.bestCombo || 0
                      : `${rate}%`}
              </span>
              <span className="stat-label">
                {isRope
                  ? '最佳连击'
                  : isBalloon
                    ? '最高连击'
                    : isPlatformer
                      ? '关卡'
                      : isGnm
                        ? '动作连击'
                      : isSpelling
                        ? 'WPM'
                      : isCat
                        ? '最高连击'
                        : '完成率'}
              </span>
            </div>
          </div>

          {versus && (
            <div className="versus-final">
              <span>🔵 P1 · {r.player1Score ?? r.player1Hits ?? 0}分</span>
              <span className="vs-dot">⚡</span>
              <span>🔴 P2 · {r.player2Score ?? r.player2Hits ?? 0}分</span>
            </div>
          )}

          {isRope ? (
            <div className="rope-final-board">
              <h3>跳绳排行榜</h3>
              {ropeLeaderboard.length ? (
                ropeLeaderboard.map((entry, index) => (
                  <div key={entry.id} className="rope-final-rank">
                    <span>{index + 1}</span>
                    <strong>{entry.username}</strong>
                    <em>{entry.jumpCount}</em>
                  </div>
                ))
              ) : (
                <p>暂无成绩</p>
              )}
            </div>
          ) : isGnm ? (
            <div className="gnm-final-summary">
              <strong>{r.completedChallenges || 0}/{r.sessionTotal}</strong>
              <span>个表情成功同步到 GNM Head</span>
            </div>
          ) : isHerb ? (
            <div className="gnm-final-summary herb-final-summary">
              <strong>{r.completedHerbs || learned}/{r.sessionTotal}</strong>
              <span>味本草知识已收入药材图鉴</span>
            </div>
          ) : isCat ? (
            <div className="gnm-final-summary herb-final-summary"><strong>{r.catMissions || learned}/{r.sessionTotal}</strong><span>项月影巡林任务完成，族群安全</span></div>
          ) : (
            <div className="completion-words">
              <h3>{isSpelling ? '拼对的单词' : isPlatformer ? '学到的单词' : '击破的单词'}</h3>
              <div className="words-grid">
                {(r.poppedWords || []).map((word, idx) => (
                  <div key={`${word.id}-${idx}`} className="word-badge">
                    <span className="word-en">{word.word}</span>
                    <span className="word-cn">{word.meaning}</span>
                    {(isBalloon || isPlatformer) && (
                      <span className="word-score">
                        {isBalloon ? word.balloonLabel || '气球' : '单词星'} +{word.score || 1}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="completion-actions">
            {isRope && (
              <button
                type="button"
                className="play-again-btn"
                onClick={() => startGame({ mode: 'rope', versus: false })}
              >
                <span>↻</span>
                再跳一局
              </button>
            )}
            <button type="button" className={`play-again-btn ${isRope ? 'secondary' : ''}`} onClick={resetGame}>
              <span>🏠</span>
              返回选模式
            </button>
          </div>

          <p className="encouragement">
            {isSpelling
              ? typingAccuracy >= 90
                ? `输入很稳！${typingWpm} WPM 的节奏很漂亮，下一局继续突破吧！💫`
                : '先保持准确率，再逐步提升输入速度～加油！💪'
              : isRope
                ? (r.jumpCount || 0) >= 80
                  ? '节奏太稳了！下一轮冲更高榜位吧！💫'
                  : '先稳住节奏，再慢慢加速，榜单会往上走的！💪'
                : isPlatformer
                  ? r.completed
                    ? '成功闯关！下一次把单词方块和金币都收满吧！💫'
                    : '先稳住移动和跳跃节奏，下一次一定能冲到终点！💪'
              : isHerb
                ? '观察药材图和习性，先用动作熟悉，再挑战语音识别。'
              : isCat
                ? '巡林节奏很稳！下一次尝试更快完成连击，成为族群精英。'
              : isGnm
                    ? (r.completedChallenges || 0) >= 5
                      ? '面部控制很稳定，继续挑战全动作连击。'
                      : '保持正对镜头，动作幅度再明显一些会更容易识别。'
              : rate >= 80
                ? '反应超快！再玩一局冲击满分吧！💫'
                : '多花一点点时间看准位置就更准啦～加油！💪'}
          </p>
        </div>
      </div>
    )
  }

  // 魔法学单词通关
  if (gameState === 'completed') {
    const totalScore = score
    const wordsLearned = completedWords.length
    const perfectScore = wordsLearned === words.length

    return (
      <div className="game-ui completion-screen">
        {accountActions}
        <div className="completion-card">
          <div className="completion-stars">
            {[...Array(5)].map((_, i) => (
              <span key={i} className="star" style={{ animationDelay: `${i * 0.1}s` }}>
                ⭐
              </span>
            ))}
          </div>

          <h1 className="completion-title">
            {perfectScore ? '🎉 完美通关！' : '✨ 太棒了！'}
          </h1>

          <div className="completion-stats">
            <div className="stat-item">
              <span className="stat-icon">📚</span>
              <span className="stat-value">{wordsLearned}</span>
              <span className="stat-label">学会的单词</span>
            </div>
            <div className="stat-item">
              <span className="stat-icon">⭐</span>
              <span className="stat-value">{totalScore}</span>
              <span className="stat-label">获得积分</span>
            </div>
            <div className="stat-item">
              <span className="stat-icon">🏆</span>
              <span className="stat-value">{Math.round((wordsLearned / words.length) * 100)}%</span>
              <span className="stat-label">完成率</span>
            </div>
          </div>

          <div className="completion-words">
            <h3>今日学会的单词：</h3>
            <div className="words-grid">
              {completedWords.map((word) => (
                <div key={word.id} className="word-badge">
                  <span className="word-en">{word.word}</span>
                  <span className="word-cn">{word.meaning}</span>
                </div>
              ))}
            </div>
          </div>

          <button type="button" className="play-again-btn" onClick={resetGame}>
            <span>🔄</span>
            再来一次
          </button>

          <p className="encouragement">
            {perfectScore
              ? '你是最闪亮的星星！继续保持哦！💫'
              : '每一次练习都让你变得更棒！明天继续加油！💪'}
          </p>
        </div>
      </div>
    )
  }

  const inClassic =
    gameState === 'learning' || gameState === 'action_pending' || gameState === 'action_success'

  if (inClassic || gameState === 'arcade_playing') {
    return (
      <div className={`game-ui in-game${playMode === 'cube' || playMode === 'cube-online' || playMode === 'cube-lesson' ? ' cube-game-topbar' : ''}`}>
        <div className="top-bar">
          <div className="game-title">
            <span className="title-icon">✨</span>
            <span>{gameState === 'arcade_playing' ? modeTitle(playMode, arcadeVersus) : '星光体感学单词'}</span>
          </div>
          <button type="button" className="exit-btn" onClick={resetGame}>
            返回首页
          </button>
          {accountActions}
        </div>
      </div>
    )
  }

  return <div className="game-ui account-only">{accountActions}</div>
}

export default GameUI
