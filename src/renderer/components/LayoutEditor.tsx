import { movePage } from '@shared/layout'
import { moveItem } from '@shared/order'
import { DEFAULT_LAYOUT, MAX_TABS, type Layout, type MovablePage } from '@shared/types'
import { useI18n } from '../i18n'
import { updateSettings, useData } from '../store/data'
import { ChevronIcon } from './Icons'
import { PAGE_ICONS } from './pageIcons'

const ICON_BTN =
  'icon-btn disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-current'

const save = (layout: Layout): void => void updateSettings({ layout })

/**
 * Two lists: the tab bar and the Apps tab ("More apps"). Pages move up and down in a list, and
 * across between the two. The Apps tab always stays in the tab bar. Changes are saved right away.
 */
export function LayoutEditor(): React.JSX.Element {
  const { t } = useI18n()
  const layout = useData((s) => s.settings.layout)
  const full = layout.tabs.length >= MAX_TABS
  const isDefault =
    layout.tabs.join() === DEFAULT_LAYOUT.tabs.join() && layout.more.join() === DEFAULT_LAYOUT.more.join()
  const name = (p: string): string => t(`page.${p}` as 'page.clock')

  return (
    <div className="flex flex-col gap-4" data-testid="layout-editor">
      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="layout-tabs">
          <h3 id="layout-tabs" className="font-semibold">
            {t('layout.tabs')}
          </h3>
          <p className="mb-2 text-sm text-gray-3">{t('layout.tabsDesc', { count: MAX_TABS })}</p>
          <ol aria-labelledby="layout-tabs" className="border-2 border-ink" data-testid="layout-tabs">
            {layout.tabs.map((p, i) => {
              const Icon = PAGE_ICONS[p]
              return (
                <li
                  key={p}
                  className={`flex min-h-11 items-center gap-2 ps-3 ${i > 0 ? 'border-t border-gray-1' : ''}`}
                  data-page-item={p}
                >
                  <span className="tnum w-4 shrink-0 font-sans text-sm text-gray-3">{i + 1}</span>
                  <Icon size={18} />
                  <span className="min-w-0 flex-1 truncate">{name(p)}</span>
                  <button
                    type="button"
                    className={ICON_BTN}
                    disabled={i === 0}
                    aria-label={t('order.earlier', { name: name(p) })}
                    title={t('order.earlier', { name: name(p) })}
                    onClick={() => save({ ...layout, tabs: moveItem(layout.tabs, i, -1) })}
                  >
                    <ChevronIcon dir="up" size={18} />
                  </button>
                  <button
                    type="button"
                    className={ICON_BTN}
                    disabled={i === layout.tabs.length - 1}
                    aria-label={t('order.later', { name: name(p) })}
                    title={t('order.later', { name: name(p) })}
                    onClick={() => save({ ...layout, tabs: moveItem(layout.tabs, i, 1) })}
                  >
                    <ChevronIcon dir="down" size={18} />
                  </button>
                  {p === 'apps' ? (
                    <span className="inline-block min-w-11" aria-hidden="true" />
                  ) : (
                    <button
                      type="button"
                      className={ICON_BTN}
                      disabled={layout.tabs.length <= 2}
                      aria-label={t('layout.toMore', { name: name(p) })}
                      title={t('layout.toMore', { name: name(p) })}
                      onClick={() => save(movePage(layout, p))}
                    >
                      <ChevronIcon dir="right" size={18} className="rtl:-scale-x-100" />
                    </button>
                  )}
                </li>
              )
            })}
          </ol>
        </section>

        <section aria-labelledby="layout-more">
          <h3 id="layout-more" className="font-semibold">
            {t('layout.more')}
          </h3>
          <p className="mb-2 text-sm text-gray-3">{full ? t('layout.full') : t('layout.moreDesc')}</p>
          <ol aria-labelledby="layout-more" className="border-2 border-ink" data-testid="layout-more">
            {layout.more.length === 0 && <li className="p-3 text-sm text-gray-3">{t('layout.moreEmpty')}</li>}
            {layout.more.map((p: MovablePage, i) => {
              const Icon = PAGE_ICONS[p]
              return (
                <li
                  key={p}
                  className={`flex min-h-11 items-center gap-2 pe-3 ${i > 0 ? 'border-t border-gray-1' : ''}`}
                  data-page-item={p}
                >
                  <button
                    type="button"
                    className={ICON_BTN}
                    disabled={full}
                    aria-label={t('layout.toTabs', { name: name(p) })}
                    title={t('layout.toTabs', { name: name(p) })}
                    onClick={() => save(movePage(layout, p))}
                  >
                    <ChevronIcon dir="left" size={18} className="rtl:-scale-x-100" />
                  </button>
                  <Icon size={18} />
                  <span className="min-w-0 flex-1 truncate">{name(p)}</span>
                  <button
                    type="button"
                    className={ICON_BTN}
                    disabled={i === 0}
                    aria-label={t('order.earlier', { name: name(p) })}
                    title={t('order.earlier', { name: name(p) })}
                    onClick={() => save({ ...layout, more: moveItem(layout.more, i, -1) })}
                  >
                    <ChevronIcon dir="up" size={18} />
                  </button>
                  <button
                    type="button"
                    className={ICON_BTN}
                    disabled={i === layout.more.length - 1}
                    aria-label={t('order.later', { name: name(p) })}
                    title={t('order.later', { name: name(p) })}
                    onClick={() => save({ ...layout, more: moveItem(layout.more, i, 1) })}
                  >
                    <ChevronIcon dir="down" size={18} />
                  </button>
                </li>
              )
            })}
          </ol>
        </section>
      </div>
      <button
        type="button"
        className="btn btn-sm w-fit"
        disabled={isDefault}
        title={t('order.resetDesc')}
        onClick={() => save({ tabs: [...DEFAULT_LAYOUT.tabs], more: [...DEFAULT_LAYOUT.more] })}
      >
        {t('order.reset')}
      </button>
    </div>
  )
}
