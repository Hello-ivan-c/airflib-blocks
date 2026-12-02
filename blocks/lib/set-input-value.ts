/**
 * setInputValue: writes a value into an input as if it were typed, so everything listening hears
 * it: React's `onChange`, a form library holding the input by its ref, the browser's own `input`
 * listeners. Writing `input.value` alone changes the text silently, and React, which watches that
 * property, would treat the next render as nothing having happened.
 * Docs: https://airflib.com/docs/lib#set-input-value
 */

/** Sets the value through the native setter, then fires a bubbling `input` event. */
export function setInputValue(input: HTMLInputElement, value: string): void {
  // The prototype's setter, not the element's own: React wraps the element's to track changes, and
  // going around it is what makes the change visible to React.
  Reflect.set(HTMLInputElement.prototype, "value", value, input);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
