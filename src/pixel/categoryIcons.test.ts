import { describe, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES } from '@/domain/defaults'
import { CATEGORY_ICONS } from './categoryIcons'

describe('category icons', () => {
  it('are all 12 × 12', () => {
    for (const [key, rows] of Object.entries(CATEGORY_ICONS)) {
      expect(rows, key).toHaveLength(12)
      for (const row of rows) expect(row, key).toMatch(/^[.x]{12}$/)
    }
  })

  it('cover every default category', () => {
    for (const c of DEFAULT_CATEGORIES) expect(CATEGORY_ICONS[c.icon], c.name).toBeDefined()
  })
})
