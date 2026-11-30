/**
 * given: only the props that were given. A block passes its optional props on to a part with
 * `{...given({ search, recent })}`: an option left unset stays unset, so the part keeps its own
 * default instead of receiving `undefined`.
 * Docs: https://airflib.com/docs/lib#given
 */

/** Every kind of value but `undefined`. */
type Defined = object | string | number | bigint | boolean | symbol | null;

/** Each value, never `undefined`. */
export type Given<Values> = { [Key in keyof Values]?: Values[Key] & Defined };

export function given<Values extends object>(values: Values): Given<Values> {
  const result: Given<Values> = {};
  for (const key in values) {
    const value = values[key];
    if (value !== undefined) result[key] = value;
  }
  return result;
}
