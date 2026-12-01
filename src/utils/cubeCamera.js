const SAMPLE_SIZE = 7
const GRID_SAMPLE_SIZE = 90
const EDGE_THRESHOLD = 26
const STICKER_CHANNEL_TOLERANCE = 42
const MIN_STICKER_INLIERS = Math.ceil(SAMPLE_SIZE ** 2 * 0.8)

function projectGuide(frame, preview, guide) {
  const scale = Math.max(preview.width / frame.width, preview.height / frame.height)
  const offsetX = (preview.width - frame.width * scale) / 2
  const offsetY = (preview.height - frame.height * scale) / 2
  return {
    left: (guide.left - preview.left - offsetX) / scale,
    top: (guide.top - preview.top - offsetY) / scale,
    width: guide.width / scale,
    height: guide.height / scale,
  }
}

export function cubeSampleRegions(frame, preview, guide) {
  const projected = projectGuide(frame, preview, guide)
  return getCellRegions(projected)
}

function getCellRegions(guide) {
  const cellWidth = guide.width / 3
  const cellHeight = guide.height / 3
  const radius = Math.min(cellWidth, cellHeight) * 0.15

  // Project the central patch of each guide cell through object-fit: cover.
  return Array.from({ length: 9 }, (_, index) => {
    const x = guide.left + (index % 3 + 0.5) * cellWidth
    const y = guide.top + (Math.floor(index / 3) + 0.5) * cellHeight
    return [x - radius, y - radius, 2 * radius]
  })
}

export function hasCubeGrid(data, size) {
  const cell = size / 3
  const drift = Math.round(cell * 0.24)
  for (const vertical of [true, false]) {
    for (const line of [1, 2]) {
      const expected = Math.round(line * cell)
      let adjoiningEdges = 0
      // Sample across each of the three cells while avoiding grid intersections.
      for (let third = 0; third < 3; third += 1) {
        for (const fraction of [0.26, 0.5, 0.74]) {
          const across = Math.round((third + fraction) * cell)
          const index = vertical ? (position) => (across * size + position) * 4
            : (position) => (position * size + across) * 4
          for (let position = expected - drift; position <= expected + drift; position += 1) {
            const a = index(position - 2)
            const b = index(position + 2)
            const distance = Math.max(
              Math.abs(data[a] - data[b]), Math.abs(data[a + 1] - data[b + 1]), Math.abs(data[a + 2] - data[b + 2]),
            )
            if (distance < EDGE_THRESHOLD) continue
            adjoiningEdges += 1
            break
          }
        }
      }
      if (adjoiningEdges < 2) return false
    }
  }
  return true
}

function isConsistentSticker(data, stripWidth, cellIndex, median) {
  let inliers = 0
  for (let y = 0; y < SAMPLE_SIZE; y += 1) {
    for (let x = 0; x < SAMPLE_SIZE; x += 1) {
      const pixel = (y * stripWidth + cellIndex * SAMPLE_SIZE + x) * 4
      if (median.every((channel, offset) => Math.abs(data[pixel + offset] - channel) <= STICKER_CHANNEL_TOLERANCE)) {
        inliers += 1
      }
    }
  }
  return inliers >= MIN_STICKER_INLIERS
}

export function sampleCubeFace(video, guide, canvas, { checkGrid = false, checkStickers = false } = {}) {
  const frame = { width: video.videoWidth, height: video.videoHeight }
  const preview = video.getBoundingClientRect()
  if (!frame.width || !frame.height || !preview.width || !preview.height) return null

  const stripWidth = SAMPLE_SIZE * 9
  const canvasWidth = stripWidth + (checkGrid ? GRID_SAMPLE_SIZE : 0)
  const canvasHeight = checkGrid ? GRID_SAMPLE_SIZE : SAMPLE_SIZE
  if (canvas.width !== canvasWidth) canvas.width = canvasWidth
  if (canvas.height !== canvasHeight) canvas.height = canvasHeight
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  const projected = projectGuide(frame, preview, guide.getBoundingClientRect())
  if (checkGrid && (!projected.width || !projected.height)) return null
  const regions = getCellRegions(projected)
  regions.forEach(([x, y, size], index) => {
    ctx.drawImage(video, x, y, size, size, index * SAMPLE_SIZE, 0, SAMPLE_SIZE, SAMPLE_SIZE)
  })

  const { data } = ctx.getImageData(0, 0, stripWidth, SAMPLE_SIZE)
  const samples = regions.map((_, index) => {
    const channels = [[], [], []]
    for (let y = 0; y < SAMPLE_SIZE; y += 1) {
      for (let x = 0; x < SAMPLE_SIZE; x += 1) {
        const pixel = (y * stripWidth + index * SAMPLE_SIZE + x) * 4
        channels.forEach((channel, offset) => channel.push(data[pixel + offset]))
      }
    }
    return channels.map((channel) => channel.sort((a, b) => a - b)[Math.floor(channel.length / 2)])
  })
  if (!checkGrid && !checkStickers) return samples

  const scan = { samples }
  // Most pixels should agree with the median. A few specular pixels can be ignored.
  if (checkStickers) scan.trusted = samples.map((median, index) => isConsistentSticker(data, stripWidth, index, median))
  if (checkGrid) {
    const { left, top, width, height } = projected
    ctx.drawImage(video, left, top, width, height, stripWidth, 0, GRID_SAMPLE_SIZE, GRID_SAMPLE_SIZE)
    const grid = ctx.getImageData(stripWidth, 0, GRID_SAMPLE_SIZE, GRID_SAMPLE_SIZE)
    scan.hasGrid = hasCubeGrid(grid.data, GRID_SAMPLE_SIZE)
  }
  return scan
}
