import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const SRC_DIR = path.join(ROOT, 'src')
const PAGES_DIR = path.join(SRC_DIR, 'pages')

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

const sourceFiles = walk(SRC_DIR).filter((file) => /\.(?:astro|ts|tsx)$/.test(file))
const pageFiles = walk(PAGES_DIR)
  .filter((file) => file.endsWith('.astro'))
  .filter((file) => path.basename(file) !== '404.astro')
const pageRoutes = new Set(pageFiles.map(routeForPage))
const failures = []

const redirectsPath = path.join(ROOT, 'public', '_redirects')
const redirectSources = new Set(
  fs.existsSync(redirectsPath)
    ? fs
        .readFileSync(redirectsPath, 'utf8')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#'))
        .map((line) => line.split(/\s+/)[0])
    : []
)

// Static internal route references. Asset paths and fragments are intentionally ignored.
const internalReferencePattern = /(?:href|path|prefetch)\s*[:=]\s*["'`](\/[^"'`?#\s]*)/g
const brokenReferences = []

for (const file of sourceFiles) {
  const source = fs.readFileSync(file, 'utf8')
  let match
  while ((match = internalReferencePattern.exec(source))) {
    const route = match[1]
    if (
      route === '/' ||
      route.includes('${') ||
      /\.[a-z0-9]+$/i.test(route) ||
      route.startsWith('/_astro/')
    ) {
      continue
    }
    if (!pageRoutes.has(route)) {
      brokenReferences.push(`${route} (${path.relative(ROOT, file)})`)
    }
  }
}

if (brokenReferences.length) {
  failures.push(`Broken static internal routes:\n  ${[...new Set(brokenReferences)].sort().join('\n  ')}`)
}

const sitemapFile = path.join(PAGES_DIR, 'sitemap.xml.ts')
const sitemapSource = fs.readFileSync(sitemapFile, 'utf8')
const autoDiscoveredSitemap = sitemapSource.includes('import.meta.glob')
let sitemapCount = 0

if (autoDiscoveredSitemap) {
  sitemapCount = [...pageRoutes].filter((route) => !redirectSources.has(route)).length
} else {
  const sitemapRoutes = [...sitemapSource.matchAll(/path:\s*["']([^"']*)["']/g)].map((match) => match[1] || '/')
  const sitemapSet = new Set(sitemapRoutes)
  const sitemapDuplicates = [...new Set(sitemapRoutes.filter((route, index) => sitemapRoutes.indexOf(route) !== index))]
  const sitemapMissing = [...pageRoutes]
    .filter((route) => !redirectSources.has(route) && !sitemapSet.has(route))
    .sort()
  const sitemapInvalid = sitemapRoutes.filter((route) => !pageRoutes.has(route)).sort()

  if (sitemapDuplicates.length) failures.push(`Duplicate sitemap routes: ${sitemapDuplicates.join(', ')}`)
  if (sitemapMissing.length) failures.push(`Live routes missing from sitemap: ${sitemapMissing.join(', ')}`)
  if (sitemapInvalid.length) failures.push(`Sitemap routes without pages: ${sitemapInvalid.join(', ')}`)
  sitemapCount = sitemapRoutes.length
}

const pagesWithoutCanonical = pageFiles
  .filter((file) => !/\bcanonical\s*[=:]/.test(fs.readFileSync(file, 'utf8')))
  .map((file) => path.relative(ROOT, file))
  .sort()

if (pagesWithoutCanonical.length) {
  failures.push(`Pages without an explicit canonical:\n  ${pagesWithoutCanonical.join('\n  ')}`)
}

const hydrationGates = sourceFiles
  .filter((file) => /if\s*\(\s*!mounted\s*\)[\s\S]{0,240}Loading\.\.\./.test(fs.readFileSync(file, 'utf8')))
  .map((file) => path.relative(ROOT, file))
  .sort()

if (hydrationGates.length) {
  failures.push(`Full-page mounted/loading hydration gates:\n  ${hydrationGates.join('\n  ')}`)
}

if (failures.length) {
  console.error(`SEO audit failed (${failures.length} categories)\n`)
  console.error(failures.join('\n\n'))
  process.exit(1)
}

console.log(`SEO audit passed: ${pageRoutes.size} routes, ${sitemapCount} sitemap entries (${autoDiscoveredSitemap ? 'auto-discovered' : 'static'}), no broken static routes.`)
