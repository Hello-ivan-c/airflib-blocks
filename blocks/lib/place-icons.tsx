/**
 * placeIcons: the glyphs of a place search, drawn in the block's stroke (`<prefix>__icon`): back,
 * close and search for its fields. Each block passes its own class prefix. The inspire row's die
 * moves, so it has a module of its own (dice-glyph).
 * Docs: https://airflib.com/docs/lib#place-icons
 */

export function BackIcon({ prefix }: { prefix: string }) {
  return (
    <svg className={`${prefix}__icon`} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15 5 8 12l7 7" />
    </svg>
  );
}

export function CloseIcon({ prefix }: { prefix: string }) {
  return (
    <svg className={`${prefix}__icon`} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 7l10 10M17 7 7 17" />
    </svg>
  );
}

/** The one search glyph of every place field: Mobile search and Search screen draw the same. */
export function SearchIcon({
  prefix,
  className = `${prefix}__icon`,
}: {
  prefix: string;
  className?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
