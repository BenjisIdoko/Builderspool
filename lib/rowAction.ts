// A table row opens whatever its [data-row-action] link or button opens. That control stays the keyboard and
// screen-reader way in; the row click is a larger target for pointers and fingers.
const OWN_CONTROLS = 'a,button,input,select,textarea,label,summary,form,[role="button"],[role="dialog"]';

export function shouldOpenRow(target: { closest: (selector: string) => unknown }, selectedText: string): boolean {
  // Clicking a control does that control's job, and dragging to copy text is not a click on the row.
  return !target.closest(OWN_CONTROLS) && selectedText.length === 0;
}

export function openRowOnClick(e: { currentTarget: HTMLElement; target: EventTarget }) {
  const target = e.target as HTMLElement;
  // Clicks inside a dialog rendered in a portal bubble here through React, but are not inside the row.
  if (!e.currentTarget.contains(target)) return;
  if (!shouldOpenRow(target, window.getSelection()?.toString() ?? '')) return;
  e.currentTarget.querySelector<HTMLElement>('[data-row-action]')?.click();
}
