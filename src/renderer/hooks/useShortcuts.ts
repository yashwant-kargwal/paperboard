import { useEffect } from 'react'
import { inMore } from '@shared/layout'
import { api } from '../lib/api'
import { timer, useData } from '../store/data'
import { closeSettings, navigate, requestFocus, useUi } from '../store/ui'

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

function isInteractive(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return !!target.closest('button, a, [role="button"], [role="checkbox"], summary')
}

/** Global keyboard shortcuts. Ignored while typing in inputs (except Ctrl/Cmd+F). */
export function useShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.isComposing) return
      const mod = e.ctrlKey || e.metaKey
      const pageTurn = useData.getState().settings.pageTurn
      const page = useUi.getState().page

      // Ctrl/Cmd+F: search tasks, works from anywhere.
      if (mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        navigate('tasks', pageTurn)
        requestFocus('task-search')
        return
      }

      if (mod || e.altKey) return
      if (isTyping(e.target)) return
      // A modal dialog (event editor, repeat options) handles its own keys.
      if (document.querySelector('dialog[open]')) return

      // Keys 1–9 open the tabs in the order they are shown.
      const layout = useData.getState().settings.layout
      const tab = /^[1-9]$/.test(e.key) ? layout.tabs[Number(e.key) - 1] : undefined
      if (tab) {
        e.preventDefault()
        navigate(tab, pageTurn)
        return
      }
      switch (e.key) {
        case ',':
          e.preventDefault()
          navigate('settings', pageTurn)
          return
        case 'Escape':
          if (page === 'settings') {
            e.preventDefault()
            closeSettings(pageTurn)
          } else if (page === 'reader') {
            // Esc in the PDF reader goes back to the reading list.
            e.preventDefault()
            navigate('reading', pageTurn)
          } else if (inMore(layout, page)) {
            // Esc in a page that opens from the Apps tab goes back to it.
            e.preventDefault()
            navigate('apps', pageTurn)
          }
          return
        case 'n':
        case 'N':
          e.preventDefault()
          navigate('tasks', pageTurn)
          requestFocus('task-input')
          return
        case 'm':
        case 'M':
          e.preventDefault()
          void api.mini.toggle()
          return
        case ' ':
          // Space on a focused button presses that button; don't also toggle the timer.
          if (page === 'focus' && !isInteractive(e.target)) {
            e.preventDefault()
            void timer.toggle()
          }
          return
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
