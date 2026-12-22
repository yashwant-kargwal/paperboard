export const REPO = 'yashwant-kargwal/paperboard'
export const LATEST_RELEASE = `https://github.com/${REPO}/releases/latest`
export const RELEASE_API = `https://api.github.com/repos/${REPO}/releases/latest`

export type DownloadLink = { label: string; url: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** Select only the four public installers for the current stable release. */
export function resolveDownloads(payload: unknown): DownloadLink[] {
  if (!isRecord(payload) || typeof payload.tag_name !== 'string' || !Array.isArray(payload.assets)) return []
  if (payload.draft === true || payload.prerelease === true) return []

  const tag = payload.tag_name
  const version = /^v?(\d+\.\d+\.\d+)$/.exec(tag)?.[1]
  if (!version) return []

  const assets: unknown[] = payload.assets
  const targets = [
    { label: 'Windows (64-bit)', filename: `Paperboard-Setup-${version}.exe` },
    { label: 'macOS (Apple silicon)', filename: `Paperboard-${version}-arm64.dmg` },
    { label: 'macOS (Intel)', filename: `Paperboard-${version}-x64.dmg` },
    { label: 'Linux (AppImage)', filename: `Paperboard-${version}.AppImage` }
  ]

  return targets.flatMap(({ label, filename }) => {
    const url = `https://github.com/${REPO}/releases/download/${tag}/${filename}`
    const asset = assets.find(
      (entry) =>
        isRecord(entry) && entry.name === filename && entry.state === 'uploaded' && entry.browser_download_url === url
    )
    return asset ? [{ label, url }] : []
  })
}
