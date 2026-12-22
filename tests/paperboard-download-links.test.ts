import { describe, expect, it } from 'vitest'
import { REPO, resolveDownloads } from '../examples/paperboard-downloads/release-links'

function asset(version: string, name: string) {
  return {
    name,
    state: 'uploaded',
    browser_download_url: `https://github.com/${REPO}/releases/download/v${version}/${name}`
  }
}

function release(version: string) {
  return {
    tag_name: `v${version}`,
    assets: [
      asset(version, `Paperboard-Setup-${version}.exe`),
      asset(version, `Paperboard-${version}-arm64.dmg`),
      asset(version, `Paperboard-${version}-x64.dmg`),
      asset(version, `Paperboard-${version}.AppImage`),
      asset(version, 'latest.yml'),
      asset(version, `Paperboard-Setup-${version}.exe.blockmap`),
      asset(version, `Paperboard-${version}-mac.zip`)
    ]
  }
}

describe('Paperboard download links', () => {
  it('finds all four public installers and excludes updater files', () => {
    const links = resolveDownloads(release('1.2.0'))
    expect(links.map((link) => link.label)).toEqual([
      'Windows (64-bit)',
      'macOS (Apple silicon)',
      'macOS (Intel)',
      'Linux (AppImage)'
    ])
    expect(links.every((link) => link.url.includes('/v1.2.0/'))).toBe(true)
  })

  it('uses the latest release version without hardcoding', () => {
    expect(resolveDownloads(release('2.3.4'))).toHaveLength(4)
    expect(resolveDownloads(release('2.3.4')).every((link) => link.url.includes('/v2.3.4/'))).toBe(true)
  })

  it('omits absent, incomplete, or untrusted assets', () => {
    const data = release('1.2.0')
    data.assets[0].state = 'new'
    data.assets[1].browser_download_url = 'https://example.com/unsafe.dmg'
    data.assets.splice(2, 1)
    expect(resolveDownloads(data).map((link) => link.label)).toEqual(['Linux (AppImage)'])
  })

  it('handles invalid and non-stable releases', () => {
    expect(resolveDownloads(null)).toEqual([])
    expect(resolveDownloads({ tag_name: 'nightly', assets: [] })).toEqual([])
    expect(resolveDownloads({ ...release('1.2.0'), draft: true })).toEqual([])
    expect(resolveDownloads({ ...release('1.2.0'), prerelease: true })).toEqual([])
  })
})
