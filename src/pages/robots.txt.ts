import type { APIRoute } from 'astro'

export const GET: APIRoute = () => {
  const body = [
    'User-Agent: *',
    'Allow: /',
    '',
    'Sitemap: https://randomkeygen.com/sitemap.xml',
    '',
  ].join('\n')

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  })
}
