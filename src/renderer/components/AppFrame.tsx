import type { ReactNode } from 'react'
import { inMore } from '@shared/layout'
import { useI18n } from '../i18n'
import { useData } from '../store/data'
import { navigate, useUi } from '../store/ui'
import { ArrowBackIcon } from './Icons'

/** Layout of a mini app page: a way back to the Apps page, then the content. */
export function AppFrame({
  children,
  testId,
  wide = false,
  aside
}: {
  children: ReactNode
  testId: string
  wide?: boolean
  aside?: ReactNode
}): React.JSX.Element {
  const pageTurn = useData((s) => s.settings.pageTurn)
  // A mini app that has its own tab in the tab bar needs no way back to the Apps tab.
  const page = useUi((s) => s.page)
  const fromApps = useData((s) => inMore(s.settings.layout, page))
  const { t } = useI18n()
  return (
    <div className={`mx-auto flex ${wide ? 'max-w-6xl' : 'max-w-4xl'} flex-col gap-6 px-10 py-6`} data-testid={testId}>
      <div className="flex min-h-11 flex-wrap items-center gap-3">
        {fromApps && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => navigate('apps', pageTurn)}
            title={`${t('apps.back')} (Esc)`}
          >
            <ArrowBackIcon size={18} className="rtl:-scale-x-100" />
            {t('apps.back')}
          </button>
        )}
        {aside}
      </div>
      {children}
    </div>
  )
}
