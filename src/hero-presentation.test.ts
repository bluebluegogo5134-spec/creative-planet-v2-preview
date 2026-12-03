import { afterEach, expect, it, vi } from 'vitest'
import { loadHeroImage } from './hero-presentation'

class TestImage {
  static last: TestImage
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  src = ''
  finishDecode: (() => void) | undefined
  decode() { return new Promise<void>((resolve) => { this.finishDecode = resolve }) }
  constructor() { TestImage.last = this }
}

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

it('waits until decoded before revealing a loaded graphic', async () => {
  vi.stubGlobal('Image', TestImage)
  const ready = vi.fn()
  const p = loadHeroImage('art').then(ready)
  TestImage.last.onload?.()
  await Promise.resolve()
  expect(ready).not.toHaveBeenCalled()
  TestImage.last.finishDecode?.()
  await p
  expect(ready).toHaveBeenCalledWith(true)
})

it('returns fallback when the network reports failure', async () => {
  vi.stubGlobal('Image', TestImage)
  const p = loadHeroImage('art')
  TestImage.last.onerror?.()
  await expect(p).resolves.toBe(false)
})
it('does not wait indefinitely for an unavailable image', async () => {
  vi.stubGlobal('Image', TestImage)
  vi.useFakeTimers()
  const p = loadHeroImage('art', 50)
  await vi.advanceTimersByTimeAsync(50)
  await expect(p).resolves.toBe(false)
})
