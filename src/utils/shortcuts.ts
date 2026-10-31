export function shortcutLabel(key: string): string {
  return /Mac|iPhone|iPad/.test(navigator.platform) ? `⌘${key.toUpperCase()}` : `Ctrl+${key.toUpperCase()}`;
}
export function isAppShortcut(event: KeyboardEvent, key: string): boolean {
  return (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && !event.repeat && !event.isComposing && !event.defaultPrevented && event.key.toLowerCase() === key;
}
export function shortcutTargetAvailable(element: HTMLElement | null): boolean {
  if (!element || element.closest('[aria-hidden="true"], [inert]') || !element.getClientRects().length) return false;
  // Keep shortcuts from moving focus or changing the layout behind an open dialog.
  return !Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"], .sp-modal-scrim, .sp-sheet-scrim, .sp-root-overlay'))
    .some(dialog => dialog.getClientRects().length > 0 && getComputedStyle(dialog).visibility !== "hidden");
}
