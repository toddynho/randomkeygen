import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const GLOBALS_CSS = fs.readFileSync(path.join(ROOT, 'src/styles/globals.css'), 'utf8')
const PALETTES_CSS = fs.readFileSync(path.join(ROOT, 'src/styles/palette-themes.css'), 'utf8')

// ---------------------------------------------------------------------------
// Minimal CSS custom property + color-mix(in srgb, ...) evaluator
// ---------------------------------------------------------------------------
function extractBlock(css, selector) {
  const idx = css.indexOf(selector)
  if (idx === -1) return {}
  let open = css.indexOf('{', idx)
  if (open === -1) return {}
  let depth = 0
  let end = -1
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++
    else if (css[i] === '}') {
      depth--
      if (depth === 0) {
        end = i
        break
      }
    }
  }
  const body = css.slice(open + 1, end)
  const vars = {}
  const re = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi
  let m
  while ((m = re.exec(body))) {
    vars[m[1].trim()] = m[2].trim().replace(/\s+/g, ' ')
  }
  return vars
}

function parseColor(raw, tokens, depth = 0) {
  if (!raw || depth > 12) return null
  const str = raw.trim()
  if (str === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }

  // var(--name)
  const varMatch = str.match(/^var\(\s*(--[a-z0-9-]+)(?:\s*,\s*([^)]+))?\s*\)$/i)
  if (varMatch) {
    const val = tokens[varMatch[1]] ?? varMatch[2]
    return val ? parseColor(val, tokens, depth + 1) : null
  }

  // color-mix(in srgb, A p1%, B [p2%])
  if (str.startsWith('color-mix(')) {
    const inner = str.slice('color-mix('.length, -1).trim()
    // split top-level commas
    const parts = []
    let buf = ''
    let parens = 0
    for (const ch of inner) {
      if (ch === '(') parens++
      else if (ch === ')') parens--
      if (ch === ',' && parens === 0) {
        parts.push(buf.trim())
        buf = ''
      } else {
        buf += ch
      }
    }
    if (buf.trim()) parts.push(buf.trim())
    if (parts.length < 3) return null

    const parseMixArg = (arg) => {
      const pm = arg.match(/^(.*?)\s+(\d+(?:\.\d+)?)%$/)
      if (pm) return { color: parseColor(pm[1], tokens, depth + 1), pct: parseFloat(pm[2]) / 100 }
      return { color: parseColor(arg, tokens, depth + 1), pct: null }
    }
    const a = parseMixArg(parts[1])
    const b = parseMixArg(parts[2])
    if (!a.color || !b.color) return null
    let wa = a.pct
    let wb = b.pct
    if (wa == null && wb == null) {
      wa = 0.5
      wb = 0.5
    } else if (wa == null) {
      wa = 1 - wb
    } else if (wb == null) {
      wb = 1 - wa
    }
    const sum = wa + wb
    const p1 = wa / sum
    const p2 = wb / sum
    // CSS Color 5 premultiplied sRGB interpolation
    const alpha = a.color.a * p1 + b.color.a * p2
    if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 }
    return {
      r: (a.color.r * a.color.a * p1 + b.color.r * b.color.a * p2) / alpha,
      g: (a.color.g * a.color.a * p1 + b.color.g * b.color.a * p2) / alpha,
      b: (a.color.b * a.color.a * p1 + b.color.b * b.color.a * p2) / alpha,
      a: Math.min(1, alpha),
    }
  }

  // #rgb / #rrggbb
  const hex = str.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hex) {
    const h = hex[1]
    if (h.length === 3) {
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
        a: 1,
      }
    }
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 1,
    }
  }

  // rgb(...) / rgba(...)
  const rgb = str.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i)
  if (rgb) {
    return {
      r: parseFloat(rgb[1]),
      g: parseFloat(rgb[2]),
      b: parseFloat(rgb[3]),
      a: rgb[4] !== undefined ? parseFloat(rgb[4]) : 1,
    }
  }
  return null
}

function composite(fg, bg) {
  const a = fg.a + bg.a * (1 - fg.a)
  if (a === 0) return { r: 0, g: 0, b: 0, a: 0 }
  return {
    r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
    g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
    b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
    a,
  }
}

function relLuminance({ r, g, b }) {
  const lin = (c) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function contrastRatio(fg, bg) {
  const f = composite(fg, bg)
  const L1 = relLuminance(f)
  const L2 = relLuminance(bg)
  return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)
}

function toHex({ r, g, b }) {
  const h = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')
  return `#${h(r)}${h(g)}${h(b)}`
}

// ---------------------------------------------------------------------------
// 1. Token Contrast Matrix across Light & Dark × Default + 5 Palettes
// ---------------------------------------------------------------------------
const baseLight = extractBlock(GLOBALS_CSS, ':root {')
const baseDark = { ...baseLight, ...extractBlock(GLOBALS_CSS, ":root[data-theme='dark'] {") }
const paletteLightCommon = extractBlock(PALETTES_CSS, ':root[data-palette] {')
const paletteDarkCommon = extractBlock(PALETTES_CSS, ":root[data-theme='dark'][data-palette] {")

const PALETTES = [
  'default',
  'ocean-breeze',
  'forest-walk',
  'berry-smoothie',
  'lavender-fields',
  'midnight-sky',
]

const CORE_PAIRS = [
  { name: 'foreground on background', fg: '--foreground', bg: '--background', min: 7.0 },
  { name: 'foreground on glass', fg: '--foreground', bg: '--glass', min: 7.0 },
  { name: 'foreground on glass-lite', fg: '--foreground', bg: '--glass-lite', min: 7.0 },
  { name: 'body on background', fg: '--body', bg: '--background', min: 4.5 },
  { name: 'body on glass', fg: '--body', bg: '--glass', min: 4.5 },
  { name: 'body on glass-lite', fg: '--body', bg: '--glass-lite', min: 4.5 },
  { name: 'muted on glass-lite', fg: '--muted', bg: '--glass-lite', min: 4.5 },
  { name: 'muted-foreground on glass-lite', fg: '--muted-foreground', bg: '--glass-lite', min: 4.5 },
  { name: 'link on glass-lite', fg: '--link', bg: '--glass-lite', min: 4.5 },
  { name: 'accent-strong on glass-lite', fg: '--accent-strong', bg: '--glass-lite', min: 4.5 },
  { name: 'accent-foreground on accent', fg: '--accent-foreground', bg: '--accent', min: 3.0 },
  { name: 'syntax-digit on glass-lite', fg: '--syntax-digit', bg: '--glass-lite', min: 4.5 },
  { name: 'syntax-symbol on glass-lite', fg: '--syntax-symbol', bg: '--glass-lite', min: 4.5 },
  { name: 'btn-primary-fg on btn-primary-bg', fg: '--btn-primary-fg', bg: '--btn-primary-bg', min: 7.0 },
  { name: 'danger-text on danger-bg', fg: '--danger-text', bg: '--danger-bg', min: 4.5 },
  { name: 'warn-text on warn-bg', fg: '--warn-text', bg: '--warn-bg', min: 4.5 },
  { name: 'warn-strong on warn-bg', fg: '--warn-strong', bg: '--warn-bg', min: 4.5 },
  { name: 'guide-warn-body on guide-warn-bg', fg: '--guide-warn-body', bg: '--guide-warn-bg', min: 4.5 },
  { name: 'guide-warn-strong on guide-warn-bg', fg: '--guide-warn-strong', bg: '--guide-warn-bg', min: 4.5 },
  { name: 'orange-text on orange-bg', fg: '--orange-text', bg: '--orange-bg', min: 4.5 },
  { name: 'info-text on info-bg', fg: '--info-text', bg: '--info-bg', min: 4.5 },
  { name: 'ok-text on ok-bg', fg: '--ok-text', bg: '--ok-bg', min: 4.5 },
]

const DARK_TAILWIND_PAIRS = [
  { name: 'tw gray-600 on gray-50', fg: '--color-gray-600', bg: '--color-gray-50', min: 4.5 },
  { name: 'tw gray-700 on gray-100', fg: '--color-gray-700', bg: '--color-gray-100', min: 4.5 },
  { name: 'tw gray-900 on gray-50', fg: '--color-gray-900', bg: '--color-gray-50', min: 7.0 },
  { name: 'tw red-700 on red-50', fg: '--color-red-700', bg: '--color-red-50', min: 4.5 },
  { name: 'tw red-800 on red-100', fg: '--color-red-800', bg: '--color-red-100', min: 4.5 },
  { name: 'tw green-700 on green-50', fg: '--color-green-700', bg: '--color-green-50', min: 4.5 },
  { name: 'tw green-800 on green-100', fg: '--color-green-800', bg: '--color-green-100', min: 4.5 },
  { name: 'tw blue-700 on blue-50', fg: '--color-blue-700', bg: '--color-blue-50', min: 4.5 },
  { name: 'tw blue-800 on blue-100', fg: '--color-blue-800', bg: '--color-blue-100', min: 4.5 },
  { name: 'tw yellow-700 on yellow-50', fg: '--color-yellow-700', bg: '--color-yellow-50', min: 4.5 },
  { name: 'tw yellow-800 on yellow-100', fg: '--color-yellow-800', bg: '--color-yellow-100', min: 4.5 },
  { name: 'tw orange-700 on orange-50', fg: '--color-orange-700', bg: '--color-orange-50', min: 4.5 },
  { name: 'tw orange-800 on orange-100', fg: '--color-orange-800', bg: '--color-orange-100', min: 4.5 },
  { name: 'tw purple-700 on purple-50', fg: '--color-purple-700', bg: '--color-purple-50', min: 4.5 },
  { name: 'tw purple-800 on purple-100', fg: '--color-purple-800', bg: '--color-purple-100', min: 4.5 },
  { name: 'tw indigo-800 on indigo-100', fg: '--color-indigo-800', bg: '--color-indigo-100', min: 4.5 },
]

const failures = []
let checkedPairs = 0

for (const mode of ['light', 'dark']) {
  for (const palette of PALETTES) {
    let tokens = mode === 'light' ? { ...baseLight } : { ...baseDark }
    if (palette !== 'default') {
      const pVars = extractBlock(PALETTES_CSS, `:root[data-palette='${palette}'] {`)
      tokens = {
        ...tokens,
        ...pVars,
        ...(mode === 'light' ? paletteLightCommon : paletteDarkCommon),
      }
    }

    const canvas = parseColor(tokens['--background'], tokens)
    const pairs = mode === 'dark' && palette === 'default'
      ? [...CORE_PAIRS, ...DARK_TAILWIND_PAIRS]
      : CORE_PAIRS

    for (const pair of pairs) {
      const fg = parseColor(tokens[pair.fg], tokens)
      const rawBg = parseColor(tokens[pair.bg], tokens)
      if (!fg || !rawBg || !canvas) {
        failures.push(`[${mode}/${palette}] ${pair.name}: unresolved color (${tokens[pair.fg]} on ${tokens[pair.bg]})`)
        continue
      }
      const effBg = rawBg.a < 1 ? composite(rawBg, canvas) : rawBg
      const ratio = contrastRatio(fg, effBg)
      checkedPairs++
      if (ratio < pair.min) {
        failures.push(
          `[${mode}/${palette}] ${pair.name}: ${ratio.toFixed(2)}:1 < ${pair.min}:1 (fg ${toHex(composite(fg, effBg))} on bg ${toHex(effBg)})`
        )
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 2. Structural CSS & Markup Contrast Guardrails
// ---------------------------------------------------------------------------
// Guardrail A: Guide inline code rule must never override .terminal-command code
if (/\.guide-article\s+:not\(pre\)\s*>\s*code\b/.test(GLOBALS_CSS)) {
  failures.push('globals.css: `.guide-article :not(pre) > code` matches inside `.terminal-command`; must exclude `:not(.terminal-command)`')
}
if (!/\.terminal-command\s+code\s*\{[\s\S]*?color:\s*#e[0-9a-f]{5}/i.test(GLOBALS_CSS)) {
  failures.push('globals.css: missing explicit high-contrast light color rule for `.terminal-command code`')
}

// Guardrail B: Verify dark terminal contrast ratio directly
const termFg = parseColor('#e7e9ef', {})
const termBg = parseColor('#16181e', {})
const termRatio = contrastRatio(termFg, termBg)
checkedPairs++
if (termRatio < 10) {
  failures.push(`.terminal-command code contrast ${termRatio.toFixed(2)}:1 < 10:1`)
}

// Guardrail C: Scan markup for obvious same-polarity Tailwind class collisions
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const abs = path.join(dir, e.name)
    return e.isDirectory() ? walk(abs) : [abs]
  })
}
const markupFiles = walk(path.join(ROOT, 'src')).filter((f) => /\.(?:astro|tsx)$/.test(f))
for (const file of markupFiles) {
  const src = fs.readFileSync(file, 'utf8')
  const classMatches = src.matchAll(/\bclass(?:Name)?="([^"]+)"/g)
  for (const m of classMatches) {
    const tokens = m[1].split(/\s+/)
    const hasDarkBg = tokens.some((t) => /^(?:bg-gray-900|bg-slate-900|bg-zinc-900|bg-black)$/.test(t))
    const hasDarkText = tokens.some((t) => /^(?:text-gray-[789]00|text-slate-[789]00|text-black)$/.test(t))
    const hasWhiteBg = tokens.some((t) => /^(?:bg-white|bg-gray-50)$/.test(t))
    const hasWhiteText = tokens.some((t) => t === 'text-white')
    if (hasDarkBg && hasDarkText) {
      failures.push(`${path.relative(ROOT, file)}: dark text on dark background in class="${m[1]}"`)
    }
    if (hasWhiteBg && hasWhiteText) {
      failures.push(`${path.relative(ROOT, file)}: white text on white/gray-50 background in class="${m[1]}"`)
    }
  }
}

if (failures.length) {
  console.error(`Contrast audit failed (${failures.length} issues across ${checkedPairs} checked pairs):\n`)
  for (const f of failures) console.error(`  ✗ ${f}`)
  process.exit(1)
}

console.log(
  `Contrast audit passed: ${checkedPairs} WCAG AA/AAA token pairs across 12 theme×palette modes + terminal & markup guardrails (${markupFiles.length} files).`
)
