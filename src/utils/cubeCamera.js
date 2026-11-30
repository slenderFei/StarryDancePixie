const SAMPLE_SIZE = 7

export function cubeSampleRegions(frame, preview, guide) {
  const scale = Math.max(preview.width / frame.width, preview.height / frame.height)
  const offsetX = (preview.width - frame.width * scale) / 2
  const offsetY = (preview.height - frame.height * scale) / 2
  const cellWidth = guide.width / 3
  const cellHeight = guide.height / 3
  const radius = Math.min(cellWidth, cellHeight) * 0.15

  // Project the central patch of each guide cell through object-fit: cover.
  return Array.from({ length: 9 }, (_, index) => {
    const x = guide.left - preview.left + (index % 3 + 0.5) * cellWidth
    const y = guide.top - preview.top + (Math.floor(index / 3) + 0.5) * cellHeight
    return [(x - offsetX - radius) / scale, (y - offsetY - radius) / scale, (2 * radius) / scale]
  })
}

export function sampleCubeFace(video, guide, canvas) {
  const frame = { width: video.videoWidth, height: video.videoHeight }
  const preview = video.getBoundingClientRect()
  if (!frame.width || !frame.height || !preview.width || !preview.height) return null

  const stripWidth = SAMPLE_SIZE * 9
  if (canvas.width !== stripWidth) canvas.width = stripWidth
  if (canvas.height !== SAMPLE_SIZE) canvas.height = SAMPLE_SIZE
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  const regions = cubeSampleRegions(frame, preview, guide.getBoundingClientRect())
  regions.forEach(([x, y, size], index) => {
    ctx.drawImage(video, x, y, size, size, index * SAMPLE_SIZE, 0, SAMPLE_SIZE, SAMPLE_SIZE)
  })

  const { data } = ctx.getImageData(0, 0, stripWidth, SAMPLE_SIZE)
  return regions.map((_, index) => {
    const channels = [[], [], []]
    for (let y = 0; y < SAMPLE_SIZE; y += 1) {
      for (let x = 0; x < SAMPLE_SIZE; x += 1) {
        const pixel = (y * stripWidth + index * SAMPLE_SIZE + x) * 4
        channels.forEach((channel, offset) => channel.push(data[pixel + offset]))
      }
    }
    return channels.map((channel) => channel.sort((a, b) => a - b)[Math.floor(channel.length / 2)])
  })
}
