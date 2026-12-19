/*
 * The tab bar and the Apps tab ("More apps"). The user chooses which pages are tabs and which open
 * from the Apps tab, and their order. A saved layout must keep working when a new version adds or
 * removes pages, so it is always read through normalizeLayout().
 */

import { DEFAULT_LAYOUT, MAX_TABS, MOVABLE_PAGES, type Layout, type MovablePage, type Page } from './types'

type TabItem = Layout['tabs'][number]

const isMovable = (x: unknown): x is MovablePage => (MOVABLE_PAGES as readonly unknown[]).includes(x)

/**
 * Makes any stored value a valid layout, keeping as much of the user's choice as possible:
 * - unknown pages (from a newer or older version) and repeats are dropped;
 * - the Apps tab is always in the tab bar (at the end if it was missing);
 * - a page found in neither list (a page this version added) goes where it is by default, at the
 *   end: a new mini app at the end of the Apps tab, a new tab just before the Apps tab;
 * - the tab bar never holds more than MAX_TABS; extra tabs move to the start of the Apps tab.
 */
export function normalizeLayout(v: unknown): Layout {
  const o = (typeof v === 'object' && v !== null ? v : {}) as { tabs?: unknown; more?: unknown }
  const seen = new Set<string>()
  const tabs: TabItem[] = []
  for (const x of Array.isArray(o.tabs) ? o.tabs : []) {
    if ((x === 'apps' || isMovable(x)) && !seen.has(x)) {
      seen.add(x)
      tabs.push(x)
    }
  }
  const more: MovablePage[] = []
  for (const x of Array.isArray(o.more) ? o.more : []) {
    if (isMovable(x) && !seen.has(x)) {
      seen.add(x)
      more.push(x)
    }
  }
  if (!seen.has('apps')) tabs.push('apps')

  // Pages this layout has never seen: their default place.
  for (const p of MOVABLE_PAGES) {
    if (seen.has(p)) continue
    if ((DEFAULT_LAYOUT.tabs as readonly TabItem[]).includes(p)) tabs.splice(tabs.indexOf('apps'), 0, p)
    else more.push(p)
  }

  // Too many tabs: the last ones (never the Apps tab) open from the Apps tab instead.
  const overflow: MovablePage[] = []
  while (tabs.length > MAX_TABS) {
    const i = tabs.length - 1 - [...tabs].reverse().findIndex((x) => x !== 'apps')
    overflow.unshift(tabs.splice(i, 1)[0] as MovablePage)
  }
  return { tabs, more: [...overflow, ...more] }
}

/** True if `page` opens from the Apps tab (the PDF reader belongs with Reading). */
export function inMore(layout: Layout, page: Page): boolean {
  const p = page === 'reader' ? 'reading' : page
  return (layout.more as readonly Page[]).includes(p)
}

/** The tab that is marked while `page` is shown: its own tab, or the Apps tab. */
export function activeTab(layout: Layout, page: Page): TabItem | null {
  const p = page === 'reader' ? 'reading' : page
  if ((layout.tabs as readonly Page[]).includes(p)) return p as TabItem
  return inMore(layout, page) ? 'apps' : null
}

/** Moves a page between the tab bar (before the Apps tab) and the end of the Apps tab. */
export function movePage(layout: Layout, page: MovablePage): Layout {
  if (layout.more.includes(page)) {
    if (layout.tabs.length >= MAX_TABS) return layout
    const tabs = [...layout.tabs]
    tabs.splice(tabs.indexOf('apps'), 0, page)
    return { tabs, more: layout.more.filter((x) => x !== page) }
  }
  if (!layout.tabs.includes(page)) return layout
  return { tabs: layout.tabs.filter((x) => x !== page), more: [...layout.more, page] }
}
