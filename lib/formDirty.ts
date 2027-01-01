/** True when any field that gets submitted differs from what the page loaded with. */
export function isFormDirty(form: HTMLFormElement): boolean {
  return Array.from(form.elements).some((element) => {
    const el = element as HTMLInputElement;
    if (!el.name) return false;
    if (el.type === 'checkbox' || el.type === 'radio') return el.checked !== el.defaultChecked;
    return typeof el.defaultValue === 'string' && el.value !== el.defaultValue;
  });
}
