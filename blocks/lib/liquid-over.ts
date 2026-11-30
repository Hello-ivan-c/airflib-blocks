/**
 * paintsOver: whether an element is stacked over the glass (a cursor, a toast, a popover by its
 * `z-index`). What is over it cannot be seen through it: a picture of the page (lib/liquid-picture)
 * leaves it out, and its changes never have that picture taken again. Told by `z-index` alone: what
 * only comes later in the page counts as under.
 * Docs: https://airflib.com/docs/lib#liquid-over
 */

export function paintsOver(element: Element, glass: Element): boolean {
  if (element.contains(glass) || glass.contains(element)) return false;
  // The two part under their nearest common ancestor: a child of it on each side decides the order.
  let branch = element;
  while (branch.parentElement && !branch.parentElement.contains(glass)) {
    branch = branch.parentElement;
  }
  const common = branch.parentElement;
  const over = layerOf(branch);
  if (!common || over === undefined || over <= 0) return false;
  let under = 0;
  for (
    let node: Element | null = glass;
    node && node !== common;
    node = node.parentElement
  ) {
    // The outermost layer on the glass's side is the one compared with.
    under = layerOf(node) ?? under;
  }
  return over > under;
}

/** The layer a positioned element stacks on; none for what keeps to the page's own order. */
function layerOf(element: Element): number | undefined {
  const { position, zIndex } = getComputedStyle(element);
  const layer = Number.parseInt(zIndex, 10);
  return position === "static" || Number.isNaN(layer) ? undefined : layer;
}
