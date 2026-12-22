import { useEffect, useState } from 'react'
import { LATEST_RELEASE, RELEASE_API, resolveDownloads, type DownloadLink } from './release-links'

/** Copy this example into a React + TypeScript landing page. No Electron changes needed. */
export function PaperboardDownloads() {
  const [links, setLinks] = useState<DownloadLink[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new globalThis.AbortController()
    void (async () => {
      try {
        const response = await globalThis.fetch(RELEASE_API, {
          headers: { Accept: 'application/vnd.github+json' },
          signal: controller.signal
        })
        if (!response.ok) return
        const payload: unknown = await response.json()
        if (!controller.signal.aborted) setLinks(resolveDownloads(payload))
      } catch {
        // Keep the stable GitHub fallback available during an outage or rate limit.
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    })()
    return () => controller.abort()
  }, [])

  return (
    <section aria-label="Paperboard downloads">
      <h2>Download Paperboard</h2>
      {loading && <p role="status">Checking the latest release…</p>}
      {links.length > 0 && (
        <ul>
          {links.map(({ label, url }) => (
            <li key={label}>
              <a href={url}>Download for {label}</a>
            </li>
          ))}
        </ul>
      )}
      {!loading && links.length === 0 && <p>Direct links are unavailable right now.</p>}
      <a href={LATEST_RELEASE}>View all installers on GitHub</a>
    </section>
  )
}
