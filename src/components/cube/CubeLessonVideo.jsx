import React, { useRef, useState } from 'react'
import { CUBE_LESSON_SHOTS } from '../../utils/cubeLesson'
import './CubeLessonVideo.css'

const ASSETS = import.meta.env.BASE_URL + 'assets/'
const CHAPTERS = [
  { title: '小花与白十字', tip: '白棱围黄心，侧色对齐后翻到底面。', color: '#f5d65c' },
  { title: '拼白色底层', tip: '白角对准两个侧面中心，勾、上、回、下。', color: '#eef4f1' },
  { title: '拼第二层', tip: '选不带黄色的棱块，对齐后换握姿做第二组。', color: '#88e2b6' },
  { title: '拼黄色顶层', tip: '点、拐角或一字变十字，再按小鱼朝向翻角。', color: '#ffa774' },
].map((chapter, index) => ({
  ...chapter,
  time: CUBE_LESSON_SHOTS.filter(shot => Number(shot.chapter) < index + 1)
    .reduce((total, shot) => total + shot.duration, 0),
}))

function chapterTime(seconds) {
  return `0:${String(seconds).padStart(2, '0')}`
}

function CaseGuide() {
  return (
    <details className="cube-lesson-references cube-case-guide">
      <summary>公式与顶层摆法速查</summary>
      <p>白底黄顶，字母 R / L / U / F 表示右 / 左 / 上 / 前面。正对该面判断顺逆，′ 表示逆时针，2 表示半圈。</p>
      <div className="cube-lesson-formulas">
        <div><strong>右手：勾、上、回、下</strong><code>U R U′ R′</code></div>
        <div><strong>左手镜像</strong><code>U′ L′ U L</code></div>
        <div><strong>第二层向右插入</strong><code>U R U′ R′　U′ F′ U F</code></div>
        <div><strong>第二层向左插入</strong><code>U′ L′ U L　U F U′ F′</code></div>
      </div>
      {CUBE_LESSON_SHOTS.filter(shot => shot.cases?.length).map(shot => (
        <section key={shot.id} className="cube-case-section">
          <h3>{shot.title}</h3>
          <div className="cube-case-cards">
            {shot.cases.map(item => (
              <div key={item.label} className="cube-case-card">
                <div className="cube-case-pattern" role="img" aria-label={item.label + '顶面黄块分布'}>
                  {item.colors.map((color, index) => (
                    <i key={index} className={color === 'yellow' && (shot.id !== 'yellow-cross' || [1, 3, 4, 5, 7].includes(index)) ? 'yellow' : ''} />
                  ))}
                </div>
                <div>
                  <strong>{item.label}</strong>
                  <p>{item.note}</p>
                  <code>{item.formula}</code>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </details>
  )
}

export default function CubeLessonVideo({ onPractice, onScan }) {
  const videoRef = useRef(null)
  const seekRef = useRef(null)
  const [currentChapter, setCurrentChapter] = useState(0)

  const jumpToChapter = (chapter, index) => {
    const video = videoRef.current
    setCurrentChapter(index)
    if (video.readyState >= 1) video.currentTime = chapter.time
    else seekRef.current = chapter.time
    video.play().catch(() => {})
  }

  return (
    <section className="cube-lesson-video" aria-labelledby="cube-lesson-title">
      <header className="cube-intro">
        <div>
          <p className="cube-caption">三阶魔方 · 层先法</p>
          <h1 id="cube-lesson-title">1 分钟动画教学</h1>
        </div>
        <div className="cube-intro-actions">
          <button type="button" className="cube-primary" onClick={onPractice}>在线练习</button>
          <button type="button" className="cube-secondary" onClick={onScan}>实体教学</button>
        </div>
      </header>
      <div className="cube-lesson-screen">
        <video
          ref={videoRef}
          aria-label="三阶魔方 60 秒入门视频，含普通话旁白和画面字幕"
          controls
          playsInline
          preload="metadata"
          poster={ASSETS + 'cube-beginner-poster.jpg'}
          onLoadedMetadata={() => {
            if (seekRef.current == null) return
            videoRef.current.currentTime = seekRef.current
            seekRef.current = null
          }}
          onTimeUpdate={() => {
            const time = videoRef.current.currentTime
            setCurrentChapter(CHAPTERS.findLastIndex(chapter => chapter.time <= time))
          }}
        >
          <source src={ASSETS + 'cube-beginner-60s.mp4'} type="video/mp4" />
        </video>
      </div>
      <nav className="cube-lesson-chapters" aria-label="视频章节">
        {CHAPTERS.map((chapter, index) => (
          <button type="button" key={chapter.time} style={{ '--chapter-color': chapter.color }}
            aria-current={currentChapter === index ? 'step' : undefined}
            onClick={() => jumpToChapter(chapter, index)}>
            <span><b>{chapter.title}</b><time dateTime={`PT${chapter.time}S`}>{chapterTime(chapter.time)}</time></span>
            <small>{chapter.tip}</small>
          </button>
        ))}
      </nav>
      <p className="cube-note">黄色顶面翻好后，完整复原还要把顶层角块和棱块的侧色归位。</p>
      <CaseGuide />
      <details className="cube-lesson-references">
        <summary>参考教程</summary>
        <ul>
          <li><a href="https://www.bilibili.com/video/BV1Ks411c7XL/" target="_blank" rel="noreferrer">鸟杰魔方 · 三阶层先法完整教程</a></li>
          <li><a href="https://www.douyin.com/video/7201348546149338400" target="_blank" rel="noreferrer">魔方校长 · 勾上回下与小鱼公式</a></li>
          <li><a href="https://www.bilibili.com/video/BV174411w7xB/" target="_blank" rel="noreferrer">魔方有姿势 · 顶层小鱼教学</a></li>
        </ul>
      </details>
    </section>
  )
}
