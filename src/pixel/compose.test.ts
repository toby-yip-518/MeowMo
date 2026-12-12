import { describe, expect, it } from 'vitest'
import { composeSprite } from './compose'
import { SPRITES, type SpriteName } from './sprites'

describe('sprites', () => {
  it('keeps every row the same width', () => {
    for (const [name, rows] of Object.entries(SPRITES)) {
      const widths = new Set(rows.map((r) => r.length))
      expect(widths.size, name).toBe(1)
    }
  })

  it('uses 26 × 22 cats and 12 × 12 icons', () => {
    for (const name of Object.keys(SPRITES) as SpriteName[]) {
      const s = composeSprite(name)
      if (name.startsWith('icon-')) expect([s.width, s.height], name).toEqual([12, 12])
      else expect([s.width, s.height], name).toEqual([26, 22])
    }
  })

  it('adds tabby stripes and cow patches only on fur', () => {
    const tabby = composeSprite('happy', { cat: 'tabby' })
    const cow = composeSprite('happy', { cat: 'cow' })
    expect(tabby.layers.some((l) => l.key === 's')).toBe(true)
    expect(tabby.layers.some((l) => l.key === 't')).toBe(false)
    expect(cow.layers.some((l) => l.key === 't')).toBe(true)
    // 眼仍然喺度
    expect(cow.layers.find((l) => l.key === 'e')?.d).toBe(composeSprite('happy').layers.find((l) => l.key === 'e')?.d)
  })

  it('colours icons with the ink colour', () => {
    const icon = composeSprite('icon-plus', { ink: '#123456' })
    expect(icon.layers).toHaveLength(1)
    expect(icon.layers[0]?.fill).toBe('#123456')
  })
})
