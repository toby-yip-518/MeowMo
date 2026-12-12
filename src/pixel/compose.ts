import { CAT_COLORS, MARKS, SPRITES, type CatColorKey, type SpriteName } from './sprites'

export interface SpriteLayer {
  key: string
  /** SVG path：每段連續同色嘅格仔一個長方形 */
  d: string
  fill: string
}

export interface ComposedSprite {
  width: number
  height: number
  layers: SpriteLayer[]
}

export interface ComposeOptions {
  cat?: CatColorKey
  /** 星星、Zzz（黑貓時亦係描邊） */
  accent?: string
  /** 食物碗 */
  accent2?: string
  /** icon 顏色，預設跟文字色 */
  ink?: string
}

export function isIcon(name: SpriteName): boolean {
  return name.startsWith('icon-')
}

/** 將一組行（只有 . 同 x）變成單色 SVG path */
export function composeRows(rows: readonly string[], ink = 'currentColor'): ComposedSprite {
  let d = ''
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      if (row[x] !== 'x') {
        x += 1
        continue
      }
      let end = x
      while (end < row.length && row[end] === 'x') end += 1
      d += `M${x} ${y}h${end - x}v1h${x - end}z`
      x = end
    }
  })
  return { width: rows[0]?.length ?? 0, height: rows.length, layers: d ? [{ key: 'x', d, fill: ink }] : [] }
}

/** 將像素圖變成幾條 SVG path（每隻顏色一條） */
export function composeSprite(name: SpriteName, opts: ComposeOptions = {}): ComposedSprite {
  const rows = SPRITES[name]
  const cat = opts.cat ?? 'tabby'
  const grid = rows.map((row) => row.split(''))

  if (!isIcon(name)) {
    const marks = MARKS[cat]
    if (marks) {
      const list = name === 'sleep' ? marks.sleep : marks.sit
      for (const [r, cols] of list) {
        const row = grid[r]
        if (!row) continue
        for (const c of cols) if (row[c] === 'f') row[c] = marks.key
      }
    }
  }

  const accent = opts.accent ?? '#B88CFF'
  const colors: Record<string, string> = {
    ...CAT_COLORS[cat],
    b: opts.accent2 ?? '#FF9A4D',
    d: '#EDEFFF',
    k: '#C98B4E',
    z: accent,
    x: opts.ink ?? 'currentColor',
  }
  if (cat === 'black') colors.o = accent

  const paths = new Map<string, string>()
  grid.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x] ?? '.'
      if (ch === '.') {
        x += 1
        continue
      }
      let end = x
      while (end < row.length && row[end] === ch) end += 1
      paths.set(ch, `${paths.get(ch) ?? ''}M${x} ${y}h${end - x}v1h${x - end}z`)
      x = end
    }
  })

  return {
    width: rows[0]?.length ?? 0,
    height: rows.length,
    layers: [...paths.entries()].map(([key, d]) => ({ key, d, fill: colors[key] ?? 'none' })),
  }
}
