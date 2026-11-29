import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const DIST_DIR = path.join(ROOT, 'dist')
const PAGES_DIR = path.join(ROOT, 'src', 'pages')
const BUILT_SITEMAP_PATH = path.join(DIST_DIR, 'sitemap.xml')
const REDIRECTS_PATH = path.join(ROOT, 'public', '_redirects')
const SITE_ORIGIN = 'https://randomkeygen.com'

if (!fs.existsSync(DIST_DIR)) {
  console.error('dist/ does not exist. Run `npm run build` first.')
  process.exit(1)
}

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name)
    return entry.isDirectory() ? walk(absolute) : [absolute]
  })
}

function routeForPage(file) {
  const relative = path.relative(PAGES_DIR, file).replace(/\.astro$/, '')
  if (relative === 'index') return '/'
  if (relative.endsWith(`${path.sep}index`)) {
    return `/${relative.slice(0, -`${path.sep}index`.length).split(path.sep).join('/')}`
  }
  return `/${relative.split(path.sep).join('/')}`
}

function builtHtmlExists(route) {
  if (route === '/') {
    return fs.existsSync(path.join(DIST_DIR, 'index.html'))
  }
  const clean = route.replace(/^\/+|\/+$/g, '')
  return (
    fs.existsSync(path.join(DIST_DIR, `${clean}.html`)) ||
    fs.existsSync(path.join(DIST_DIR, clean, 'index.html'))
  )
}

function readSitemapRoutes() {
  if (!fs.existsSync(BUILT_SITEMAP_PATH)) return []
  const xml = fs.readFileSync(BUILT_SITEMAP_PATH, 'utf8')
  return [...xml.matchAll(/<loc>https:\/\/randomkeygen\.com([^<]*)<\/loc>/g)].map((match) => match[1] || '/')
}

function extractOgImage(html) {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? []
  for (const tag of metaTags) {
    if (!/\bproperty=["']og:image["']/i.test(tag)) continue
    const contentMatch = tag.match(/\bcontent=["']([^"']+)["']/i)
    if (contentMatch) return contentMatch[1].trim()
  }
  return null
}

const failures = []

// 1. Dynamically read canonical routes from src/pages/sitemap.xml.ts and verify parity with src/pages + dist/
const sitemapRoutes = readSitemapRoutes()
const sitemapSet = new Set(sitemapRoutes)
const sitemapDuplicates = [...new Set(sitemapRoutes.filter((route, index) => sitemapRoutes.indexOf(route) !== index))]

if (sitemapRoutes.length === 0) {
  failures.push('No canonical routes found in src/pages/sitemap.xml.ts')
}
if (sitemapDuplicates.length) {
  failures.push(`Duplicate routes in src/pages/sitemap.xml.ts:\n  ${sitemapDuplicates.join('\n  ')}`)
}

const canonicalRoutes = walk(PAGES_DIR)
  .filter((file) => file.endsWith('.astro') && path.basename(file) !== '404.astro')
  .map(routeForPage)
  .sort()
const canonicalSet = new Set(canonicalRoutes)

if (canonicalRoutes.length !== sitemapSet.size) {
  const missingFromSitemap = canonicalRoutes.filter((route) => !sitemapSet.has(route))
  const missingFromPages = [...sitemapSet].filter((route) => !canonicalSet.has(route)).sort()
  const details = []
  if (missingFromSitemap.length) details.push(`Missing from sitemap: ${missingFromSitemap.join(', ')}`)
  if (missingFromPages.length) details.push(`Missing page files: ${missingFromPages.join(', ')}`)
  failures.push(
    `Expected ${sitemapSet.size} canonical routes from src/pages/sitemap.xml.ts, found ${canonicalRoutes.length} in src/pages` +
      (details.length ? `\n  ${details.join('\n  ')}` : '')
  )
}

const missingRoutes = [...sitemapSet].sort().filter((route) => !builtHtmlExists(route))
if (missingRoutes.length) {
  failures.push(`Missing built HTML for canonical routes:\n  ${missingRoutes.join('\n  ')}`)
}

const requiredRootFiles = [
  '404.html',
  'robots.txt',
  'sitemap.xml',
  'manifest.webmanifest',
  'llms.txt',
  'sw.js',
  '_redirects',
  '_headers',
]

const missingRootFiles = requiredRootFiles.filter(
  (file) => !fs.existsSync(path.join(DIST_DIR, file))
)
if (missingRootFiles.length) {
  failures.push(`Missing required root files in dist/:\n  ${missingRootFiles.join('\n  ')}`)
}

// 2. Verify every built HTML file: count, JSON-LD validity, /_astro/ assets, and og:image -> dist/og/
const htmlFiles = walk(DIST_DIR)
  .filter((file) => file.endsWith('.html'))
  .sort()

const expectedHtmlCount = sitemapSet.size + 1
if (htmlFiles.length !== expectedHtmlCount) {
  failures.push(
    `Expected ${expectedHtmlCount} HTML files in dist/ (${sitemapSet.size} canonical + 404.html), found ${htmlFiles.length}`
  )
}

const jsonLdPattern = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
const astroAssetPattern = /\b(?:href|src|component-url|renderer-url)=["'](\/_astro\/[^"'?#]+)["']/gi

let jsonLdCount = 0
const invalidJsonLd = []
const checkedAssets = new Set()
const missingAssets = []
const checkedOgImages = new Set()
const missingOgTag = []
const brokenOgImages = []

for (const file of htmlFiles) {
  const relative = path.relative(ROOT, file)
  const html = fs.readFileSync(file, 'utf8')

  let ldMatch
  let ldIndex = 0
  while ((ldMatch = jsonLdPattern.exec(html))) {
    ldIndex += 1
    jsonLdCount += 1
    try {
      JSON.parse(ldMatch[1].trim())
    } catch (error) {
      invalidJsonLd.push(`${relative} (script #${ldIndex}): ${error.message}`)
    }
  }

  // 3. Verify every /_astro/... href/src/component-url/renderer-url exists in dist/
  let assetMatch
  while ((assetMatch = astroAssetPattern.exec(html))) {
    const assetUrl = assetMatch[1]
    checkedAssets.add(assetUrl)
    const assetPath = path.join(DIST_DIR, decodeURIComponent(assetUrl.slice(1)))
    if (!fs.existsSync(assetPath)) {
      missingAssets.push(`${assetUrl} (referenced by ${relative})`)
    }
  }

  // 4. Verify every HTML page's og:image points to a real file in dist/og/
  const ogImage = extractOgImage(html)
  if (!ogImage) {
    missingOgTag.push(relative)
  } else {
    let ogPath = ogImage
    if (ogPath.startsWith(SITE_ORIGIN)) {
      ogPath = ogPath.slice(SITE_ORIGIN.length)
    }
    ogPath = ogPath.split(/[?#]/)[0]
    if (!ogPath.startsWith('/og/')) {
      brokenOgImages.push(`${ogImage} (referenced by ${relative} — expected /og/... path)`)
    } else {
      const distOgFile = path.join(DIST_DIR, decodeURIComponent(ogPath.slice(1)))
      checkedOgImages.add(ogPath)
      if (!fs.existsSync(distOgFile) || fs.statSync(distOgFile).size === 0) {
        brokenOgImages.push(`${ogImage} (missing ${path.relative(ROOT, distOgFile)}, referenced by ${relative})`)
      }
    }
  }
}

if (jsonLdCount === 0) {
  failures.push('No <script type="application/ld+json"> tags found in dist/ HTML files.')
}
if (invalidJsonLd.length) {
  failures.push(`Invalid JSON-LD blocks:\n  ${invalidJsonLd.join('\n  ')}`)
}
if (missingAssets.length) {
  failures.push(`Missing /_astro/ assets:\n  ${[...new Set(missingAssets)].sort().join('\n  ')}`)
}
if (missingOgTag.length) {
  failures.push(`HTML pages missing <meta property="og:image">:\n  ${missingOgTag.join('\n  ')}`)
}
if (brokenOgImages.length) {
  failures.push(`Invalid or missing og:image files in dist/og/:\n  ${[...new Set(brokenOgImages)].sort().join('\n  ')}`)
}

// 5. Verify every destination in public/_redirects maps to an existing built .html file in dist/
const redirectLines = fs.existsSync(REDIRECTS_PATH)
  ? fs
      .readFileSync(REDIRECTS_PATH, 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
  : []

const brokenRedirectTargets = []
for (const line of redirectLines) {
  const [source, destination] = line.split(/\s+/)
  if (!destination || !destination.startsWith('/')) continue
  if (!builtHtmlExists(destination)) {
    brokenRedirectTargets.push(`${source} -> ${destination}`)
  }
}

if (brokenRedirectTargets.length) {
  failures.push(`Redirect destinations missing from dist/:\n  ${brokenRedirectTargets.join('\n  ')}`)
}

if (failures.length) {
  console.error(`dist verification failed (${failures.length} categories)\n`)
  console.error(failures.join('\n\n'))
  process.exit(1)
}

console.log(
  `dist verification passed: ${htmlFiles.length} HTML files (${sitemapSet.size} canonical + 404), ${jsonLdCount} valid JSON-LD blocks, ${checkedAssets.size} /_astro/ assets, ${checkedOgImages.size} og:image files in dist/og/, ${redirectLines.length} redirect targets.`
)
