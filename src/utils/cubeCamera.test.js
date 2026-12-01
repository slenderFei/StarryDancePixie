import assert from 'node:assert/strict'
import test from 'node:test'
import { cubeSampleRegions, hasCubeGrid, sampleCubeFace } from './cubeCamera.js'

test('landscape preview samples the source in unmirrored row order after vertical cropping', () => {
  const regions = cubeSampleRegions(
    { width: 640, height: 480 },
    { left: 20, top: 30, width: 320, height: 180 },
    { left: 150, top: 90, width: 60, height: 60 },
  )
  assert.deepEqual(regions[0], [274, 194, 12])
  assert.deepEqual(regions[4], [314, 234, 12])
  assert.deepEqual(regions[8], [354, 274, 12])
})

test('portrait preview accounts for horizontal cropping', () => {
  const regions = cubeSampleRegions(
    { width: 640, height: 480 },
    { left: 10, top: 20, width: 180, height: 240 },
    { left: 55, top: 95, width: 90, height: 90 },
  )
  assert.deepEqual(regions[0], [251, 171, 18])
  assert.deepEqual(regions[4], [311, 231, 18])
  assert.deepEqual(regions[8], [371, 291, 18])
})

test('face capture returns the nine patch medians and rejects outliers', () => {
  const width = 63
  const data = new Uint8ClampedArray(width * 7 * 4)
  const calls = []
  const video = {
    videoWidth: 600,
    videoHeight: 600,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 300 }),
  }
  const guide = { getBoundingClientRect: () => ({ left: 60, top: 60, width: 180, height: 180 }) }
  const canvas = {
    getContext: () => ({
      drawImage: (...args) => calls.push(args),
      getImageData: () => ({ data }),
    }),
  }
  for (let y = 0; y < 7; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const cell = Math.floor(x / 7)
      const color = y < 2 ? [255, 255, 255] : [cell * 10, 40, 120]
      data.set(color, (y * width + x) * 4)
    }
  }

  assert.deepEqual(sampleCubeFace(video, guide, canvas), Array.from({ length: 9 }, (_, index) => [index * 10, 40, 120]))
  assert.deepEqual(calls[0], [video, 162, 162, 36, 36, 0, 0, 7, 7])
  assert.deepEqual(calls[8], [video, 402, 402, 36, 36, 56, 0, 7, 7])
})

test('live sticker sampling flags a mixed patch and tolerates isolated glare', () => {
  const width = 63
  const data = new Uint8ClampedArray(width * 7 * 4)
  const sticker = [241, 126, 38]
  const flatFrame = { left: 0, top: 0, width: 300, height: 300 }
  const video = { videoWidth: 600, videoHeight: 600, getBoundingClientRect: () => flatFrame }
  const guide = { getBoundingClientRect: () => flatFrame }
  const blankGrid = new Uint8ClampedArray(90 * 90 * 4)
  const canvas = {
    getContext: () => ({
      drawImage() {},
      getImageData: (left) => ({ data: left === 0 ? data : blankGrid }),
    }),
  }
  for (let y = 0; y < 7; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const glare = x === 7 && y < 3
      const finger = x >= 14 && x < 21 && y < 3
      const color = glare ? [255, 255, 255] : finger ? [184, 144, 121] : sticker
      data.set([...color, 255], (y * width + x) * 4)
    }
  }

  const result = sampleCubeFace(video, guide, canvas, { checkStickers: true, checkGrid: true })
  assert.deepEqual(result.samples, Array.from({ length: 9 }, () => sticker))
  assert.deepEqual(result.trusted, [true, true, false, true, true, true, true, true, true])
  assert.equal(result.hasGrid, false)
})

test('grid evidence accepts a nine-cell face and rejects a uniform background', () => {
  const size = 90
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const seam = x === 30 || x === 60 || y === 30 || y === 60
      const value = seam ? 20 : 180
      const offset = (y * size + x) * 4
      data.set([value, value, value, 255], offset)
    }
  }
  assert.equal(hasCubeGrid(data, size), true)
  assert.equal(hasCubeGrid(new Uint8ClampedArray(size * size * 4).fill(180), size), false)
})
