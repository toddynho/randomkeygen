interface Env {
  ASSETS: {
    fetch(input: Request | string): Promise<Response>
  }
}

interface CfExecutionContext {
  waitUntil(promise: Promise<unknown>): void
}

const GITHUB_REPO_URL = 'https://api.github.com/repos/toddynho/randomkeygen'
const CACHE_KEY_URL = 'https://randomkeygen.com/api/github-stars'
const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8' }

async function handleGitHubStars(ctx: CfExecutionContext): Promise<Response> {
  const edgeCache = (caches as unknown as { default?: Cache }).default
  const cacheKey = new Request(CACHE_KEY_URL)

  if (edgeCache) {
    const cached = await edgeCache.match(cacheKey)
    if (cached) return cached
  }

  let stars: number | null = null

  try {
    const upstream = await fetch(GITHUB_REPO_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'randomkeygen-edge',
      },
    })

    if (upstream.ok) {
      const payload = (await upstream.json()) as { stargazers_count?: unknown }
      const raw = payload.stargazers_count
      if (typeof raw === 'number' && Number.isFinite(raw) && Number.isInteger(raw) && raw > 0) {
        stars = raw
      }
    }
  } catch {
    // Fall through to graceful backoff response so the client keeps SSR count.
  }

  if (stars !== null) {
    const res = new Response(
      JSON.stringify({ stars, cachedAt: new Date().toISOString() }),
      {
        status: 200,
        headers: {
          ...JSON_HEADERS,
          'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
        },
      }
    )
    if (edgeCache) {
      ctx.waitUntil(edgeCache.put(cacheKey, res.clone()).catch(() => {}))
    }
    return res
  }

  const fallback = new Response(JSON.stringify({ stars: null }), {
    status: 200,
    headers: {
      ...JSON_HEADERS,
      'Cache-Control': 'public, max-age=300',
    },
  })
  if (edgeCache) {
    ctx.waitUntil(edgeCache.put(cacheKey, fallback.clone()).catch(() => {}))
  }
  return fallback
}

export default {
  async fetch(request: Request, env: Env, ctx: CfExecutionContext): Promise<Response> {
    const url = new URL(request.url)

    if (request.method === 'GET' && url.pathname === '/api/github-stars') {
      return handleGitHubStars(ctx)
    }

    const res = await env.ASSETS.fetch(request)

    // Safeguard: never allow preview *.workers.dev hostnames to be indexed by search engines.
    if (url.hostname.endsWith('.workers.dev')) {
      const headers = new Headers(res.headers)
      headers.set('X-Robots-Tag', 'noindex, nofollow')
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers,
      })
    }

    return res
  },
}
