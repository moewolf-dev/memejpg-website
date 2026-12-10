const RELEASE_API = 'https://api.memejpg.com'

/**
 * Legacy download endpoint: resolves an architecture to a concrete package and hands the
 * request to the Worker, which redirects to a presigned R2 URL.
 */
export async function onRequest(context) {
  const { request } = context
  const referer = request.headers.get('Referer')
  if (!referer || (!referer.includes('memejpg.com') && !referer.includes('localhost'))) {
    return Response.redirect('https://memejpg.com/download', 302)
  }

  const url = new URL(request.url)
  const version = url.searchParams.get('version')
  const arch = url.searchParams.get('arch') || 'arm64'
  const platform = url.searchParams.get('platform') || 'macos'

  const target = new URL(`${RELEASE_API}/download`)
  if (version) target.searchParams.set('version', version)
  target.searchParams.set('platform', platform)
  target.searchParams.set('arch', arch)

  return new Response(null, {
    status: 302,
    headers: {
      Location: target.toString(),
      'Cache-Control': 'no-store',
      'X-Release-Source': 'r2',
    },
  })
}
