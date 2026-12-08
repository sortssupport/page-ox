/**
 * "Preview ad placements" mode: outlines every ad placement in the admin's own browser so the layout
 * can be checked before AdSense serves ads. Stored in a plain cookie on this browser only; it changes
 * nothing for visitors.
 */

const COOKIE = "pagexo_ad_preview";
const listeners = new Set<() => void>();

export function isAdPreviewEnabled(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((part) => part.trim() === `${COOKIE}=1`);
}

export function setAdPreviewEnabled(on: boolean): void {
  document.cookie = on
    ? `${COOKIE}=1; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax`
    : `${COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  for (const listener of Array.from(listeners)) listener();
}

export function subscribeAdPreview(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
