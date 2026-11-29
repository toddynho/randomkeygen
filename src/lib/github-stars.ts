const REPO = 'toddynho/randomkeygen'
const FALLBACK_STARS = 48

let cachedPromise: Promise<number> | null = null

async function fetchStarCount(): Promise<number> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'randomkeygen-astro-build',
  }

  const token = process.env.GITHUB_TOKEN
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  try {
    const response = await fetch(`https://api.github.com/repos/${REPO}`, {
      headers,
      signal: AbortSignal.timeout(2500),
    })
    if (!response.ok) return FALLBACK_STARS
    const data = (await response.json()) as { stargazers_count?: unknown }
    if (typeof data.stargazers_count === 'number' && Number.isFinite(data.stargazers_count) && data.stargazers_count >= 0) {
      return Math.floor(data.stargazers_count)
    }
    return FALLBACK_STARS
  } catch {
    return FALLBACK_STARS
  }
}

/**
 * Fetch the live GitHub star count once per build, falling back cleanly to the
 * last known count when building offline or rate-limited. Runs strictly at
 * build time so visitors' browsers never make third-party requests.
 */
export function getGitHubStarCount(): Promise<number> {
  if (!cachedPromise) {
    cachedPromise = fetchStarCount()
  }
  return cachedPromise
}

export function formatStarCount(count: number): string {
  if (count >= 10_000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k`
  }
  return count.toLocaleString('en-US')
}
