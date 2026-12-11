const RELEASE_API = 'https://api.memejpg.com'

function json(body, maxAge = 60, source = 'r2') {
  return new Response(JSON.stringify(body), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${maxAge}`,
      'X-Release-Source': source,
    },
  })
}

function toAsset(file) {
  const url = file.url.startsWith('http') ? file.url : `${RELEASE_API}${file.url}`
  const name = decodeURIComponent(url.split('/').pop() ?? '')
  return { key: name, size: file.size, url, platform: file.platform, arch: file.arch, format: file.format }
}

/**
 * Release list for the download page.
 *
 * R2 through the Worker is the source of truth. GitHub Releases remain a read-only
 * fallback for the transition window, so a Worker incident cannot empty the page.
 */
export async function onRequest(context) {
  try {
    const response = await fetch(`${RELEASE_API}/releases/latest?channel=stable`, {
      headers: { Accept: 'application/json' },
    })
    if (response.ok) {
      const data = await response.json()
      const files = (data.files ?? []).map(toAsset)
      if (files.length > 0) {
        return json({
          latest: {
            version: data.version,
            releasedAt: data.releasedAt,
            notes: data.notes ?? '',
            files,
          },
          versions: [{ version: data.version }],
        })
      }
    }
  } catch (error) {
    console.warn('release api unavailable, falling back to github', error)
  }

  return githubFallback(context)
}

async function githubFallback(context) {
  const repository = 'moewolf-dev/memejpg-app'
  const token = context?.env?.GITHUB_TOKEN
  try {
    const response = await fetch(`https://api.github.com/repos/${repository}/releases?per_page=20`, {
      headers: {
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'MemeJPG-Website',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
    if (!response.ok) {
      return json({ latest: null, versions: [] }, 30, 'github')
    }
    const releases = await response.json()
    const versions = releases.map((release) => ({
      version: release.tag_name.replace(/^v/, ''),
      date: release.published_at,
    }))
    const latest = releases[0]
    const files = (latest?.assets ?? [])
      .filter((asset) => !/\.(ya?ml|sig|txt)$/i.test(asset.name))
      .map((asset) => ({ key: asset.name, size: asset.size, url: asset.browser_download_url }))

    return json({ latest: latest ? { version: latest.tag_name.replace(/^v/, ''), files } : null, versions }, 60, 'github')
  } catch {
    return json({ latest: null, versions: [] }, 30, 'github')
  }
}
