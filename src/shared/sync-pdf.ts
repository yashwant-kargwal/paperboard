/*
 * PDFs in the sync folder. While a sync folder is set, each book's PDF is copied into its
 * Paperboard-books folder, and the book stores "sync:<file name>" instead of a full path. Every
 * computer finds that file in its own copy of the sync folder, wherever the cloud drive keeps it.
 */

export const SYNC_PDF_PREFIX = 'sync:'
export const SYNC_BOOKS_DIR = 'Paperboard-books'

/** The file name in the sync folder's books folder, if `path` points there; otherwise null. */
export function syncPdfName(path: string | null): string | null {
  if (!path || !path.startsWith(SYNC_PDF_PREFIX)) return null
  const name = path.slice(SYNC_PDF_PREFIX.length)
  // Only a plain file name: never a way out of the books folder.
  if (!name || /[\\/]/.test(name) || name === '.' || name === '..') return null
  return name
}

export function isSyncPdf(path: string | null): boolean {
  return syncPdfName(path) !== null
}

/** The file name to show for a stored PDF path. */
export function pdfFileName(path: string): string {
  return syncPdfName(path) ?? path.split(/[\\/]/).pop() ?? path
}
