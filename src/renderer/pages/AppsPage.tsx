import { useEffect, useMemo, useState } from 'react'
import { diffDays } from '@shared/date'
import type { AppPage, MovablePage } from '@shared/types'
import { LayoutEditor } from '../components/LayoutEditor'
import { PAGE_ICONS } from '../components/pageIcons'
import { useToday } from '../hooks/useNow'
import { useI18n } from '../i18n'
import { api, call } from '../lib/api'
import { useData } from '../store/data'
import { navigate } from '../store/ui'

/**
 * The Apps tab ("More apps"): one tile per page that is not in the tab bar, mini apps with a line
 * about where they stand today. Arrange moves pages between the tab bar and here.
 */
export function AppsPage(): React.JSX.Element {
  const i = useI18n()
  const { t, tn, fmt } = i
  const today = useToday()
  const pageTurn = useData((s) => s.settings.pageTurn)
  const currency = useData((s) => s.settings.currency)
  const habits = useData((s) => s.habits)
  const checks = useData((s) => s.habitChecks)
  const books = useData((s) => s.books)
  const expenses = useData((s) => s.expenses)
  const countdowns = useData((s) => s.countdowns)
  const order = useData((s) => s.settings.layout.more)
  const [arranging, setArranging] = useState(false)
  const [wroteToday, setWroteToday] = useState<boolean | null>(null)

  useEffect(() => {
    let live = true
    void call(() => api.journal.get(today)).then((e) => {
      if (live && e !== undefined) setWroteToday(e !== null)
    })
    return () => {
      live = false
    }
  }, [today])

  const summary = useMemo((): Partial<Record<MovablePage, string>> => {
    const doneToday = checks.filter((c) => c.date === today).length
    const reading = books.filter((b) => b.status === 'reading').length
    const month = today.slice(0, 7)
    const spent = expenses
      .filter((e) => e.kind === 'expense' && e.date.startsWith(month))
      .reduce((sum, e) => sum + e.amount, 0)
    const next = countdowns.find((c) => c.date >= today)
    const lines: Record<AppPage, string> = {
      habits: habits.length ? t('apps.habitsToday', { done: doneToday, total: habits.length }) : t('apps.habitsNone'),
      journal: wroteToday === null ? '' : wroteToday ? t('apps.journalDone') : t('apps.journalTodo'),
      reading: reading ? tn('apps.readingNow', reading) : t('apps.readingNone'),
      expenses: t('apps.spentMonth', { amount: fmt.money(spent, currency) }),
      countdowns: next
        ? next.date === today
          ? t('apps.countdownToday', { title: next.title })
          : tn('apps.countdownNext', diffDays(today, next.date), { title: next.title })
        : t('apps.countdownNone')
    }
    return lines
  }, [habits, checks, books, expenses, countdowns, today, wroteToday, currency, t, tn, fmt])

  return (
    <div className="mx-auto max-w-5xl px-10 py-8" data-testid="apps-page">
      <div className="mb-6 flex items-start justify-between gap-6">
        <p className="max-w-xl text-gray-3">{arranging ? t('apps.arrangeHint') : t('apps.intro')}</p>
        <button
          type="button"
          className="btn btn-sm shrink-0"
          aria-pressed={arranging}
          onClick={() => setArranging((x) => !x)}
          data-testid="apps-arrange"
        >
          {arranging ? t('apps.arrangeDone') : t('apps.arrange')}
        </button>
      </div>
      {arranging ? (
        <LayoutEditor />
      ) : order.length === 0 ? (
        <p className="text-gray-3">{t('layout.moreEmpty')}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {order.map((page) => {
            const Icon = PAGE_ICONS[page]
            return (
              <li key={page}>
                <button
                  type="button"
                  className="group flex h-full min-h-36 w-full cursor-pointer flex-col items-start gap-2 border-2 border-ink bg-paper p-5 text-start hover:bg-ink hover:text-paper"
                  onClick={() => navigate(page, pageTurn)}
                  data-testid={`app-tile-${page}`}
                >
                  <Icon size={30} />
                  <span className="text-xl font-semibold">{t(`page.${page}`)}</span>
                  <span className="text-sm text-gray-3 group-hover:text-gray-1">{t(`apps.${page}Desc`)}</span>
                  <span className="mt-auto font-sans text-sm font-semibold">{summary[page] ?? ''}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
