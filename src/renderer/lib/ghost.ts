import type { Ghosting } from '@shared/types'

/*
 * E-paper ghosting. Real e-ink screens keep a faint trace of the previous image after a refresh.
 * Before the page changes, a copy of the page area is laid over the screen (above the page, below
 * the refresh flash) and fades away. It is only a picture: it takes no clicks, is hidden from
 * screen readers, and holds no ids or test ids.
 */

const LOOK: Record<Exclude<Ghosting, 'off'>, { opacity: number; ms: number }> = {
  light: { opacity: 0.13, ms: 900 },
  strong: { opacity: 0.26, ms: 1800 }
}

let level: Ghosting = 'off'
let current: HTMLElement | null = null

export function setGhostLevel(next: Ghosting): void {
  level = next
  if (next === 'off') clearGhost()
}

export function clearGhost(): void {
  current?.remove()
  current = null
}

/** Copies what the page area shows now and lets it fade out, starting after `delayMs`. */
export function leaveGhost(delayMs: number): void {
  if (level === 'off') return
  const source = document.getElementById('page')
  if (!source) return
  const rect = source.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return
  clearGhost()

  const layer = document.createElement('div')
  layer.className = 'ghost-layer'
  layer.setAttribute('aria-hidden', 'true')
  layer.inert = true
  layer.dataset.ghost = level
  Object.assign(layer.style, {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`
  })

  for (const child of Array.from(source.childNodes)) layer.appendChild(child.cloneNode(true))
  copyCanvases(source, layer)
  for (const el of Array.from(layer.querySelectorAll('[id], [data-testid], [name]'))) {
    el.removeAttribute('id')
    el.removeAttribute('data-testid')
    el.removeAttribute('name')
  }
  document.body.appendChild(layer)
  current = layer
  // Scroll positions only apply once the copy is laid out.
  layer.scrollTop = source.scrollTop
  copyScroll(source, layer)

  const { opacity, ms } = LOOK[level]
  const anim = layer.animate([{ opacity }, { opacity: opacity * 0.6, offset: 0.3 }, { opacity: 0 }], {
    duration: ms,
    delay: delayMs,
    easing: 'ease-out',
    fill: 'both'
  })
  anim.onfinish = () => {
    if (current === layer) clearGhost()
    else layer.remove()
  }
}

/** cloneNode copies a canvas element but not its picture (the PDF pages): draw them in. */
function copyCanvases(from: HTMLElement, to: HTMLElement): void {
  const src = from.querySelectorAll('canvas')
  const dst = to.querySelectorAll('canvas')
  src.forEach((c, i) => {
    const d = dst[i]
    if (!d || c.width === 0 || c.height === 0) return
    d.width = c.width
    d.height = c.height
    try {
      d.getContext('2d')?.drawImage(c, 0, 0)
    } catch {
      /* a canvas that cannot be read stays blank */
    }
  })
}

/** Nested scroll areas (the reader) keep their scroll position in the copy. */
function copyScroll(from: HTMLElement, to: HTMLElement): void {
  const src = from.querySelectorAll<HTMLElement>('*')
  const dst = to.querySelectorAll<HTMLElement>('*')
  src.forEach((el, i) => {
    if (el.scrollTop === 0 && el.scrollLeft === 0) return
    const d = dst[i]
    if (d) {
      d.scrollTop = el.scrollTop
      d.scrollLeft = el.scrollLeft
    }
  })
}
