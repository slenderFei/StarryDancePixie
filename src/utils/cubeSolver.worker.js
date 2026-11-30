import Cube from 'cubejs'
import 'cubejs/lib/solve.js'

self.onmessage = ({ data: facelets }) => {
  try {
    Cube.initSolver()
    const solution = Cube.fromString(facelets).solve(30)
    const moves = solution.trim().split(/\s+/).filter(Boolean)
    self.postMessage({ moves })
  } catch {
    self.postMessage({ error: '求解失败，请确认各面的颜色和方向后重试。' })
  }
}
