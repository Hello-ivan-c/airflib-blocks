/**
 * placeFieldText: what a place field says. Searched, it shows what it was edited to; otherwise the
 * place picked for it. Its signature says that coarsely, for whoever rolls a change in.
 * Docs: https://airflib.com/docs/lib#place-field-text
 */

interface FilledField {
  /** The place picked so far. */
  value?: string;
}

/** What a field shows: what it was edited to while searched, else its place. */
export function textOf(
  field: FilledField,
  isActive: boolean,
  query: string | null,
): string {
  return (isActive ? query : null) ?? field.value ?? "";
}

/** What a field's text is, coarsely: its place, and whether something is typed over it (not what). */
export function shownSignature(
  field: FilledField,
  isActive: boolean,
  query: string | null,
): string {
  return isActive && query !== null ? "typing" : `place:${field.value ?? ""}`;
}
