/**
 * In-memory hand-off of File objects between pages during the same browser session.
 *
 * Files can't travel through URLs, and sessionStorage can't hold File objects, so we keep them in a
 * module-level Map. This survives client-side (soft) navigation but is intentionally lost on a full
 * page reload - the user simply re-selects the file in that case.
 *
 *   // homepage
 *   setTransferFiles("compress-pdf", files);
 *   router.push("/compress-pdf");
 *
 *   // tool page (FileUploader does this automatically)
 *   const files = takeTransferFiles("compress-pdf");
 */

const store = new Map<string, File[]>();

/** Key used when the destination does not care which tool the files were meant for. */
export const ANY_TOOL = "*";

export function setTransferFiles(toolSlug: string, files: readonly File[]): void {
  if (files.length === 0) {
    store.delete(toolSlug);
    return;
  }
  store.set(toolSlug, Array.from(files));
}

/** Returns the pending files for a tool (falling back to files stored for ANY_TOOL) and clears them. */
export function takeTransferFiles(toolSlug: string): File[] {
  const specific = store.get(toolSlug);
  const generic = store.get(ANY_TOOL);
  store.delete(toolSlug);
  store.delete(ANY_TOOL);
  return specific ?? generic ?? [];
}

export function hasTransferFiles(toolSlug: string): boolean {
  return store.has(toolSlug) || store.has(ANY_TOOL);
}

export function clearTransferFiles(): void {
  store.clear();
}
