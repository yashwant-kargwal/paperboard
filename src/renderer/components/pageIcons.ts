import type { Layout } from '@shared/types'
import {
  AppsIcon,
  BookIcon,
  CalendarIcon,
  ClockIcon,
  FocusIcon,
  HabitIcon,
  HourglassIcon,
  JournalIcon,
  NotesIcon,
  ProgressIcon,
  TasksIcon,
  WalletIcon
} from './Icons'

type IconComp = (p: { size?: number }) => React.JSX.Element

/** The icon of every page that can be a tab or a tile on the Apps tab. */
export const PAGE_ICONS: Record<Layout['tabs'][number], IconComp> = {
  clock: ClockIcon,
  tasks: TasksIcon,
  calendar: CalendarIcon,
  notes: NotesIcon,
  focus: FocusIcon,
  progress: ProgressIcon,
  apps: AppsIcon,
  habits: HabitIcon,
  journal: JournalIcon,
  reading: BookIcon,
  expenses: WalletIcon,
  countdowns: HourglassIcon
}
