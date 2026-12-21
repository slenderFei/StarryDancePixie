import { spawn, execFile } from 'node:child_process'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const require = createRequire(import.meta.url)
const run = promisify(execFile)
const root = join(import.meta.dirname, '..')
const assetPath = name => join(root, 'public', 'assets', name)
const url = process.env.CUBE_LESSON_VITE_URL || 'http://127.0.0.1:5173'
const preview = process.argv.includes('--preview')
const silent = process.argv.includes('--silent')
const fps = 20

// Also supports the bundled Playwright installation in the local workspace runtime.
const playwright = process.env.PLAYWRIGHT_MODULE || join(
  homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'node', 'node_modules', 'playwright',
)
const { chromium } = require(playwright)
const chrome = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const narrationLines = [
  '黄心朝上。把四条白色棱块送到黄心旁边，拼成小花。',
  '侧色对准同色中心，再转半圈，送白边到底部。',
  '白十字朝下。把白角摆到对应槽位上方，再跟做勾、上、回、下。',
  '第二层选不带黄色的棱块。侧色对中心，看顶色去左还是右，跟着做两组手法。',
  '黄面朝上。先拼十字。有一字就横放。是拐角就放左上。只有一点，先做一次再看。',
  '十字拼好后看四角。按小鱼图摆正，再用对应公式。看不出鱼形，就先转出鱼形。',
  '黄面完成。最后对齐侧面的角块和棱块。',
]

async function makeNarration(directory, timings) {
  const files = await Promise.all(timings.map(async ({ duration, narration }, index) => {
    const raw = join(directory, `voice-${index}.aiff`)
    const wav = join(directory, `voice-${index}.wav`)
    await run('say', ['-v', 'Tingting', '-r', '245', '-o', raw, narration || narrationLines[index]])
    const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', raw])
    const rate = Math.max(1, Number(stdout) / (duration - 0.22))
    await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', raw,
      '-af', `atempo=${rate.toFixed(4)},adelay=100,apad,atrim=duration=${duration}`, '-ar', '48000', '-ac', '1', wav])
    return wav
  }))
  const narration = join(directory, 'narration.wav')
  const inputs = files.flatMap(file => ['-i', file])
  await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...inputs,
    '-filter_complex', `concat=n=${files.length}:v=0:a=1`, narration])
  return narration
}

const browser = await chromium.launch({ executablePath: chrome, args: ['--enable-unsafe-swiftshader'] })
const directory = await mkdtemp(join(tmpdir(), 'cube-lesson-render-'))
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  page.on('pageerror', error => console.error(error))
  page.on('console', message => {
    if (message.type() === 'error') console.error(message.text())
  })
  await page.route('**/cube-lesson-render.html', route => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><style>body{margin:0;background:#071123}</style><canvas></canvas><script type="module" src="/scripts/cube-lesson-renderer.js"></script></html>',
  }))
  await page.goto(`${url}/cube-lesson-render.html`)
  await page.waitForFunction(() => typeof window.renderCubeLessonFrame === 'function')
  const { duration, timings } = await page.evaluate(() => ({
    duration: window.cubeLessonDuration, timings: window.cubeLessonTimings,
  }))
  if (duration !== 60) throw new Error(`Expected 60 seconds, received ${duration}`)
  const drawFrame = async time => Buffer.from(await page.evaluate(time => window.renderCubeLessonFrame(time), time), 'base64')
  await writeFile(assetPath('cube-beginner-poster.jpg'), await drawFrame(0.95))
  if (preview) {
    for (const [index, { startTime, duration }] of timings.entries()) {
      const file = join(process.env.TMPDIR || tmpdir(), `cube-lesson-preview-${index}.jpg`)
      await writeFile(file, await drawFrame(startTime + duration * 0.51))
      console.log(file)
    }
  } else {
    const narration = silent ? null : await makeNarration(directory, timings)
    const movie = spawn('ffmpeg', [
      '-hide_banner', '-loglevel', 'warning', '-y',
      '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0',
      ...(narration ? ['-i', narration, '-c:a', 'aac', '-b:a', '80k'] : []),
      '-c:v', 'libx264', '-crf', '20', '-preset', 'fast', '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart', '-t', String(duration), assetPath('cube-beginner-60s.mp4'),
    ], { stdio: ['pipe', 'inherit', 'inherit'] })
    const complete = once(movie, 'close')
    try {
      for (let frame = 0; frame < duration * fps; frame += 10) {
        const frames = await page.evaluate(({ frame, fps }) => Array.from({ length: 10 }, (_, index) =>
          window.renderCubeLessonFrame((frame + index) / fps)), { frame, fps })
        for (const data of frames) {
          if (!movie.stdin.write(Buffer.from(data, 'base64'))) await once(movie.stdin, 'drain')
        }
        if (frame % (fps * 5) === 0) console.log(`${frame / fps}/${duration}s rendered`)
      }
      movie.stdin.end()
      const [code] = await complete
      if (code !== 0) throw new Error(`ffmpeg exited with status ${code}`)
      console.log(assetPath('cube-beginner-60s.mp4'))
    } finally {
      if (movie.exitCode === null) movie.kill()
    }
  }
} finally {
  await browser.close()
  await rm(directory, { recursive: true, force: true })
}
