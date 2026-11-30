/**
 * useFieldSearch: the state of a search over two fields, such as where from and where to: which
 * field is searched, what it has been edited to, and whether the search is up. A pick moves on to
 * the other field while that one is still empty, and puts the search away once both have a place.
 * It remembers the fields picked since it opened, so it moves on even when the app does not hand
 * the picked places back in `fields`. The field, the edit and `open` can each be held here or by
 * the app. With `single`, only the first field is searched and a pick puts the search away.
 * Docs: https://airflib.com/docs/lib#use-field-search
 */
"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { useControllable } from "./use-controllable";

interface SearchableField {
  id: string;
  /** The place picked for it, when it has one. */
  value?: string;
}

interface UseFieldSearchOptions<Picked> {
  fields: readonly [SearchableField, SearchableField];
  single: boolean;
  /** Controlled id of the field being searched. */
  field?: string | undefined;
  defaultField?: string | undefined;
  onFieldChange?: ((id: string) => void) | undefined;
  /** Controlled edit of the searched field; `null` while untouched, so it shows its place. */
  query?: string | null | undefined;
  onQueryChange?: ((query: string | null) => void) | undefined;
  /** Controlled: the search is up. */
  open?: boolean | undefined;
  defaultOpen: boolean;
  onOpenChange?: ((open: boolean) => void) | undefined;
  onSelect?: ((field: string, picked: Picked) => void) | undefined;
  /** The place in the searched field was deleted, its text erased. */
  onClear?: ((field: string) => void) | undefined;
}

export interface FieldSearch<Picked> {
  /** The field being searched. */
  active: string;
  onFirst: boolean;
  /** What the searched field was edited to; `null` while untouched. */
  edit: string | null;
  setEdit: (edit: string | null) => void;
  /** The searched field was edited by hand; erased to nothing, its place is cleared. */
  type: (text: string) => void;
  open: boolean;
  close: () => void;
  /** Search another field, starting from its place. */
  switchTo: (id: string) => void;
  /** A pick for the searched field: on to the other field while it is empty, or put away. */
  pick: (picked: Picked) => void;
}

export function useFieldSearch<Picked>({
  fields,
  single,
  field,
  defaultField,
  onFieldChange,
  query,
  onQueryChange,
  open: openProp,
  defaultOpen,
  onOpenChange,
  onSelect,
  onClear,
}: UseFieldSearchOptions<Picked>): FieldSearch<Picked> {
  const [first, second] = fields;
  const [chosen, setChosen] = useControllable({
    value: field,
    defaultValue: defaultField ?? first.id,
    onChange: onFieldChange,
  });
  const [edit, setEdit] = useControllable<string | null>({
    value: query,
    defaultValue: null,
    onChange: onQueryChange,
  });
  const [open, setOpen] = useControllable({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  // The fields picked since it last opened; a new opening starts again.
  const [pickedHere, setPickedHere] = useState<readonly string[]>([]);
  const [openedAs, setOpenedAs] = useState(open);
  if (openedAs !== open) {
    setOpenedAs(open);
    if (open) setPickedHere([]);
  }

  const active = single ? first.id : chosen;
  const onFirst = active === first.id;
  // An edit is typed over the place the field had then. A place handed in from outside since (a
  // reel landing, the pin, the app) replaces it, so the field shows that place, not the old edit.
  const activeValue = (onFirst ? first : second).value;
  const seenRef = useRef({ active, value: activeValue });
  useLayoutEffect(() => {
    const seen = seenRef.current;
    seenRef.current = { active, value: activeValue };
    const replaced = seen.active === active && seen.value !== activeValue;
    if (replaced && edit !== null) setEdit(null);
  }, [active, activeValue, edit, setEdit]);
  const hasPlace = (one: SearchableField) =>
    one.value !== undefined || pickedHere.includes(one.id);
  const close = () => {
    setOpen(false);
  };
  const switchTo = (id: string) => {
    if (id === active) return;
    setEdit(null);
    setChosen(id);
  };

  return {
    active,
    onFirst,
    edit,
    setEdit,
    type: (text) => {
      setEdit(text);
      if (text === "" && activeValue !== undefined) onClear?.(active);
    },
    open,
    close,
    switchTo,
    pick: (picked) => {
      onSelect?.(active, picked);
      setEdit(null);
      setPickedHere([...pickedHere, active]);
      const other = onFirst ? second : first;
      if (!single && !hasPlace(other)) switchTo(other.id);
      else close();
    },
  };
}
