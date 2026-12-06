import { execFileSync } from 'node:child_process'
import type { APIRoute } from 'astro'

// Automatically discover every static Astro page at build time.
// Adding a new `.astro` page under `src/pages/` automatically includes it in `sitemap.xml`.
const pageModules = import.meta.glob('./**/*.astro')

const EXCLUDED_ROUTES = new Set(['/404'])

// Explicit priority overrides; all other tools default to 0.8 and guides to 0.75.
const PRIORITY_OVERRIDES: Record<string, number> = {
  '/': 1.0,
  '/password': 0.9,
  '/passphrase': 0.9,
  '/pronounceable-password': 0.9,
  '/memorable-password': 0.9,
  '/master-password': 0.9,
  '/bulk-password-generator': 0.9,
  '/password-strength': 0.9,
  '/password-entropy-calculator': 0.9,
  '/ai-key-generator': 0.9,
  '/api-key': 0.9,
  '/jwt-secret': 0.9,
  '/env-generator': 0.9,
  '/uuid': 0.9,
  '/uuid-v7': 0.9,
  '/random-string': 0.9,
  '/hash-generator': 0.9,
  '/encryption-key': 0.9,
  '/ml-kem-key': 0.9,
  '/ml-dsa-key': 0.9,
  '/slh-dsa-key': 0.9,
  '/xwing-key': 0.9,
  '/psk-generator': 0.9,
  '/random-hex': 0.9,
  '/openssl-rand-base64': 0.9,
  '/random-token': 0.9,
  '/ed25519-key': 0.85,
  '/pin/4-digit': 0.85,
  '/pin/6-digit': 0.85,
  '/diceware-password-generator': 0.85,
  '/password-crack-time-calculator': 0.85,
  '/guides/post-quantum-cryptography': 0.85,
  '/guides/cnsa-2-migration-guide': 0.85,
  '/guides/ml-kem-vs-ml-dsa-vs-slh-dsa': 0.85,
  '/guides/apple-id-password-requirements': 0.85,
  '/guides/1password-vs-bitwarden': 0.85,
  '/guides/apple-passwords-vs-1password': 0.85,
  '/guides/bitwarden-vs-keepassxc': 0.85,
  '/guides/proton-pass-vs-bitwarden': 0.85,
  '/guides/password-manager-cryptography': 0.85,
  '/guides/passkeys-vs-passwords': 0.85,
  '/guides/nist-password-guidelines': 0.85,
  '/guides/choosing-a-password-manager': 0.85,
  '/guides/how-randomkeygen-works': 0.8,
  '/guides/password-manager-vs-browser': 0.8,
  '/guides/migrate-chrome-passwords-safely': 0.8,
  '/guides/password-manager-emergency-kit': 0.8,
  '/guides/1password-vs-proton-pass': 0.8,
  '/guides/1password-vs-dashlane': 0.8,
  '/credit-card-generator': 0.7,
  '/pgp-key': 0.7,
  '/wireguard-key': 0.7,
  '/vapid-key': 0.7,
  '/privacy': 0.3,
}

function fileToRoute(filePath: string): string {
  const withoutPrefix = filePath.replace(/^\.\//, '').replace(/\.astro$/, '')
  if (withoutPrefix === 'index') return '/'
  if (withoutPrefix.endsWith('/index')) {
    return `/${withoutPrefix.slice(0, -'/index'.length)}`
  }
  return `/${withoutPrefix}`
}

function priorityFor(route: string): number {
  if (route in PRIORITY_OVERRIDES) return PRIORITY_OVERRIDES[route]
  if (route.startsWith('/guides/')) return 0.7
  return 0.8
}

function formatPriority(priority: number): string {
  return Math.abs(priority * 10 - Math.round(priority * 10)) < 1e-9
    ? priority.toFixed(1)
    : priority.toFixed(2)
}

function git(args: string[]): string | null {
  try {
    return execFileSync('git', args, {
      cwd: process.cwd(),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return null
  }
}

// Per-file commit dates are only meaningful with full history. In a shallow clone
// (or without git at all) every file would report the same date, so omit lastmod.
function hasFullGitHistory(): boolean {
  return git(['rev-parse', '--is-shallow-repository']) === 'false'
}

// Date (YYYY-MM-DD) of the last commit that touched the page's own source file.
function lastmodFor(filePath: string): string | null {
  const sourcePath = `src/pages/${filePath.replace(/^\.\//, '')}`
  const committed = git(['log', '-1', '--format=%cI', '--', sourcePath])
  if (!committed || !/^\d{4}-\d{2}-\d{2}/.test(committed)) return null
  return committed.slice(0, 10)
}

export const GET: APIRoute = () => {
  const baseUrl = 'https://randomkeygen.com'
  const useGitDates = hasFullGitHistory()

  const pages = Object.keys(pageModules)
    .map((filePath) => ({ filePath, route: fileToRoute(filePath) }))
    .filter(({ route }) => !EXCLUDED_ROUTES.has(route))
    .sort((a, b) => {
      if (a.route === '/') return -1
      if (b.route === '/') return 1
      return a.route.localeCompare(b.route)
    })

  const urls = pages
    .map(({ filePath, route }) => {
      const locPath = route === '/' ? '' : route
      const lastmod = useGitDates ? lastmodFor(filePath) : null
      return [
        '  <url>',
        `    <loc>${baseUrl}${locPath}</loc>`,
        ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
        '    <changefreq>monthly</changefreq>',
        `    <priority>${formatPriority(priorityFor(route))}</priority>`,
        '  </url>',
      ].join('\n')
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  })
}
