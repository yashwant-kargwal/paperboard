# Paperboard download buttons

A standalone React + TypeScript example for a landing page. It reads the latest public GitHub release, matches the four installer filenames (Windows x64, macOS Apple silicon, macOS Intel, Linux AppImage), and uses the actual download URLs. No token, backend, Electron configuration, or release workflow change is required.

## Use in your website

Copy `PaperboardDownloads.tsx` and `release-links.ts` into your website's components directory. Render it where you want the download buttons:

```tsx
import { PaperboardDownloads } from './components/PaperboardDownloads'

export default function DownloadPage() {
  return <PaperboardDownloads />
}
```

For Next.js App Router, add `'use client'` at the top of the copied `PaperboardDownloads.tsx` file because it uses React hooks.

The component fetches the latest release on mount; it does not guess filenames from a hardcoded version. If an installer is missing, that button is hidden. The permanent [all installers link](https://github.com/yashwant-kargwal/paperboard/releases/latest) remains available if the API fails or is rate limited. On a high-traffic site, cache the API response server-side.

The example does not modify or replace the desktop app or the auto-updater's manifests, ZIPs or blockmaps. No existing code is changed, and no website is deployed by this example.

## Verify

From the Paperboard repo, run `npm test -- tests/paperboard-download-links.test.ts` to check installer matching, version changes, invalid responses, and unsafe or missing assets. Then copy the component into a React site and verify all four buttons with the current release.
