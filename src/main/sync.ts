/*
 * Sync folder: keeps a copy of all data in a folder that a cloud drive (OneDrive, Google Drive,
 * Dropbox) syncs between computers. Each computer writes Paperboard-sync.json after its own
 * changes and reads it when another computer has written a newer one. The last writer wins; when
 * this computer had unsynced changes, they are first saved next to it as a conflict copy.
 */

import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { hostname } from 'node:os'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { SYNC_BOOKS_DIR, SYNC_PDF_PREFIX, syncPdfName } from '@shared/sync-pdf'
import type { BackupData, Book, SyncStatus } from '@shared/types'
import { backup as validateBackup, isObject } from '@shared/validate'
import type { Repos } from './db'

export const SYNC_FILE = 'Paperboard-sync.json'
const STATE_KEY = '__sync'
const POLL_MS = 60_000
const DEBOUNCE_MS = 5_000

interface SyncState {
  folder: string | null
  /** Random id of this computer. */
  device: string
  last_sync: string | null
  last_error: string | null
  last_conflict: string | null
  /** `written_at` of the newest file this computer wrote or read. */
  seen: string | null
  /** Local changes not written to the folder yet. */
  dirty: boolean
}

interface SyncMeta {
  device: string
  device_name: string
  written_at: string
}

type SyncFile = BackupData & { sync: SyncMeta }

export interface FolderSyncDeps {
  repos: Repos
  /** Another computer's data was imported: reload every window. */
  onImported: () => void
  onStatus: (s: SyncStatus) => void
  /** Books' PDF paths changed (their PDFs were copied into the sync folder). */
  onBooksChanged?: () => void
  clock?: () => Date
  deviceName?: string
}

function readMeta(v: unknown): SyncMeta | null {
  if (!isObject(v) || !isObject(v.sync)) return null
  const { device, device_name, written_at } = v.sync
  if (typeof device !== 'string' || typeof written_at !== 'string') return null
  return { device, device_name: typeof device_name === 'string' ? device_name : '', written_at }
}

/** A file name part made of safe characters only. */
function safe(s: string): string {
  return s.replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 40) || 'device'
}

export class FolderSync {
  private state: SyncState
  private poll: ReturnType<typeof setInterval> | null = null
  private debounce: ReturnType<typeof setTimeout> | null = null
  private running: Promise<void> | null = null
  private readonly clock: () => Date
  private readonly deviceName: string

  constructor(private readonly deps: FolderSyncDeps) {
    this.clock = deps.clock ?? (() => new Date())
    this.deviceName = deps.deviceName ?? hostname()
    const saved = deps.repos.settings.getRaw<Partial<SyncState>>(STATE_KEY) ?? {}
    this.state = {
      folder: typeof saved.folder === 'string' ? saved.folder : null,
      device: typeof saved.device === 'string' ? saved.device : randomUUID(),
      last_sync: typeof saved.last_sync === 'string' ? saved.last_sync : null,
      last_error: typeof saved.last_error === 'string' ? saved.last_error : null,
      last_conflict: typeof saved.last_conflict === 'string' ? saved.last_conflict : null,
      seen: typeof saved.seen === 'string' ? saved.seen : null,
      dirty: saved.dirty === true
    }
    this.save()
  }

  status(): SyncStatus {
    const { folder, last_sync, last_error, last_conflict } = this.state
    return { folder, last_sync, last_error, last_conflict }
  }

  /** Starts polling the folder (every minute). */
  start(): void {
    if (this.poll) return
    this.poll = setInterval(() => void this.run(), POLL_MS)
    void this.run()
  }

  dispose(): void {
    if (this.poll) clearInterval(this.poll)
    if (this.debounce) clearTimeout(this.debounce)
    this.poll = null
    this.debounce = null
  }

  /**
   * Starts syncing to a folder. If the folder already holds another computer's data, that data is
   * used (this computer's data is saved first as a conflict copy); otherwise this computer's data
   * is written there.
   */
  async choose(folder: string): Promise<SyncStatus> {
    // PDFs in the old folder: point at them directly, so they are copied into the new one.
    if (this.state.folder && resolve(this.state.folder) !== resolve(folder)) this.releasePdfs(this.state.folder)
    this.update({
      folder,
      seen: null,
      dirty: !this.deps.repos.data.isEmpty(),
      last_error: null,
      last_conflict: null
    })
    await this.run()
    return this.status()
  }

  stop(): SyncStatus {
    if (this.state.folder) this.releasePdfs(this.state.folder)
    if (this.debounce) clearTimeout(this.debounce)
    this.debounce = null
    this.update({ folder: null, seen: null, dirty: false, last_error: null, last_sync: null, last_conflict: null })
    return this.status()
  }

  /** Local data changed: write it to the folder a few seconds later. */
  changed(): void {
    if (!this.state.folder) return
    if (!this.state.dirty) this.update({ dirty: true })
    if (this.debounce) clearTimeout(this.debounce)
    this.debounce = setTimeout(() => {
      this.debounce = null
      void this.run()
    }, DEBOUNCE_MS)
  }

  /** Syncs now: reads a newer file from another computer, or writes local changes. */
  async syncNow(): Promise<SyncStatus> {
    await this.run(true)
    return this.status()
  }

  /** On quit: writes pending local changes right away (synchronously). */
  flushOnQuit(): void {
    if (!this.state.folder || !this.state.dirty) return
    try {
      const { text, meta } = this.serialize()
      mkdirSync(this.state.folder, { recursive: true })
      const file = join(this.state.folder, SYNC_FILE)
      writeFileSync(`${file}.tmp`, text, 'utf8')
      renameSync(`${file}.tmp`, file)
      this.update({ seen: meta.written_at, dirty: false, last_sync: meta.written_at })
    } catch {
      /* keep dirty: it is written at the next start */
    }
  }

  /** The full path of a book's PDF on this computer (a "sync:" name is looked up in the sync folder). */
  resolvePdf(path: string | null): string | null {
    const name = syncPdfName(path)
    if (name === null) return path
    return this.state.folder ? join(this.state.folder, SYNC_BOOKS_DIR, name) : null
  }

  /** While syncing, copies one book's PDF into the sync folder right away. Returns the book as it is now. */
  async adoptBook(id: number): Promise<Book | null> {
    const book = this.deps.repos.books.get(id)
    if (book && this.state.folder) {
      try {
        await this.adopt(this.state.folder, book)
      } catch (err) {
        this.update({ last_error: err instanceof Error ? err.message : String(err) })
      }
    }
    return this.deps.repos.books.get(id)
  }

  /* ---------------- internals ---------------- */

  /**
   * Copies every book's PDF that is on this computer into the sync folder. A PDF that cannot be
   * copied (disk full, file locked) is tried again at the next sync; the rest still sync.
   */
  private async adoptPdfs(folder: string): Promise<{ changed: number; error: string | null }> {
    let changed = 0
    let error: string | null = null
    for (const book of this.deps.repos.books.list()) {
      try {
        if (await this.adopt(folder, book)) changed++
      } catch (err) {
        error ??= err instanceof Error ? err.message : String(err)
      }
    }
    return { changed, error }
  }

  /**
   * Copies a book's PDF into <folder>/Paperboard-books (the original stays where it is) and makes
   * the book point at the copy. A file that is already there with the same size is reused.
   */
  private async adopt(folder: string, book: Book): Promise<boolean> {
    const src = book.file_path
    if (!src || syncPdfName(src) !== null) return false
    const dir = join(folder, SYNC_BOOKS_DIR)
    let size: number
    try {
      const st = await stat(src)
      if (!st.isFile()) return false
      size = st.size
    } catch {
      return false // not on this computer (e.g. a path from another computer)
    }
    let name: string
    if (resolve(dirname(src)) === resolve(dir)) {
      name = basename(src) // chosen from the books folder itself
    } else {
      await mkdir(dir, { recursive: true })
      name = await freeName(dir, basename(src), size)
      const target = join(dir, name)
      if (!existsSync(target)) {
        const tmp = `${target}.${process.pid}.tmp`
        try {
          await copyFile(src, tmp)
          await rename(tmp, target)
        } catch (err) {
          await rm(tmp, { force: true })
          throw err
        }
      }
    }
    this.deps.repos.books.setFile(book.id, SYNC_PDF_PREFIX + name)
    return true
  }

  /** Points books back at full paths in `folder`, for when it stops being the sync folder. */
  private releasePdfs(folder: string): void {
    let changed = false
    for (const book of this.deps.repos.books.list()) {
      const name = syncPdfName(book.file_path)
      if (name === null) continue
      this.deps.repos.books.setFile(book.id, join(folder, SYNC_BOOKS_DIR, name))
      changed = true
    }
    if (changed) this.deps.onBooksChanged?.()
  }

  private run(force = false): Promise<void> {
    if (this.running) return this.running
    this.running = this.step(force).finally(() => {
      this.running = null
    })
    return this.running
  }

  private async step(force: boolean): Promise<void> {
    const folder = this.state.folder
    if (!folder) return
    try {
      const file = join(folder, SYNC_FILE)
      const remote = await this.readRemote(file)
      let imported = false
      if (remote && remote.meta.device !== this.state.device && remote.meta.written_at !== this.state.seen) {
        this.importRemote(folder, remote.data, remote.meta)
        imported = true
      }
      // PDFs that are only on this computer go into the folder too, so other computers can open them.
      const pdfs = existsSync(folder) ? await this.adoptPdfs(folder) : { changed: 0, error: null }
      if (pdfs.changed > 0) {
        this.update({ dirty: true })
        this.deps.onBooksChanged?.()
      }
      if (imported ? this.state.dirty : this.state.dirty || !remote || force) {
        if (!existsSync(folder)) throw new Error(`Folder not found: ${folder}`)
        const { text, meta } = this.serialize()
        await writeFile(`${file}.tmp`, text, 'utf8')
        await rename(`${file}.tmp`, file)
        this.update({ seen: meta.written_at, dirty: false })
      }
      this.update({ last_sync: this.clock().toISOString(), last_error: pdfs.error })
    } catch (err) {
      this.update({ last_error: err instanceof Error ? err.message : String(err) })
    }
  }

  private async readRemote(file: string): Promise<{ data: BackupData; meta: SyncMeta } | null> {
    try {
      await stat(file)
    } catch {
      return null
    }
    const raw: unknown = JSON.parse(await readFile(file, 'utf8'))
    const meta = readMeta(raw)
    if (!meta) throw new Error(`${SYNC_FILE} is not a Paperboard sync file`)
    return { data: validateBackup(raw), meta }
  }

  private importRemote(folder: string, data: BackupData, meta: SyncMeta): void {
    const { repos } = this.deps
    let conflict: string | null = null
    if (this.state.dirty) {
      // Local changes that never reached the folder: keep them in a file instead of losing them.
      const stamp = this.clock().toISOString().replace(/[:.]/g, '-')
      conflict = join(folder, `Paperboard-conflict-${safe(this.deviceName)}-${stamp}.json`)
      writeFileSync(conflict, JSON.stringify(repos.data.exportAll(), null, 2), 'utf8')
    }
    repos.data.importAll(data)
    this.update({ seen: meta.written_at, dirty: false, ...(conflict ? { last_conflict: conflict } : {}) })
    this.deps.onImported()
  }

  private serialize(): { text: string; meta: SyncMeta } {
    let at = this.clock().toISOString()
    // Two writes in the same millisecond must still look different to the other computer.
    if (at === this.state.seen) at = new Date(this.clock().getTime() + 1).toISOString()
    const meta: SyncMeta = { device: this.state.device, device_name: this.deviceName, written_at: at }
    const body: SyncFile = { ...this.deps.repos.data.exportAll(), sync: meta }
    return { text: JSON.stringify(body), meta }
  }

  private update(patch: Partial<SyncState>): void {
    const before = JSON.stringify(this.status())
    this.state = { ...this.state, ...patch }
    this.save()
    if (JSON.stringify(this.status()) !== before) this.deps.onStatus(this.status())
  }

  private save(): void {
    this.deps.repos.settings.setRaw(STATE_KEY, this.state)
  }
}

/**
 * A file name in `dir` for a PDF of `size` bytes: `name` itself if it is free or already holds a file
 * of that size (the same PDF, copied before), otherwise "name (2).pdf", "name (3).pdf", ...
 */
async function freeName(dir: string, name: string, size: number): Promise<string> {
  const ext = extname(name)
  const stem = name.slice(0, name.length - ext.length)
  for (let n = 1; n < 1000; n++) {
    const candidate = n === 1 ? name : `${stem} (${n})${ext}`
    try {
      const st = await stat(join(dir, candidate))
      if (st.isFile() && st.size === size) return candidate
    } catch {
      return candidate
    }
  }
  throw new Error(`Too many files named ${name} in ${dir}`)
}

/** True if `folder` exists and is a directory. */
export function isFolder(folder: string): boolean {
  try {
    return statSync(folder).isDirectory()
  } catch {
    return false
  }
}
