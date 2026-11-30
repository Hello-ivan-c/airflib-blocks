/**
 * styleDefaults: the browser's own computed style for each HTML tag, so a copy of the page
 * (lib/liquid-picture) need not spell out what a fresh element of that tag would have anyway. Read
 * once, in a shadow root on the page, which the page's styles do not reach. Not in a blank frame:
 * that is a document in quirks mode, where a first `p` or `h1` has no top margin, while the copy is
 * drawn in standards mode. The host is on the page only while tags are new (`close`).
 * Docs: https://airflib.com/docs/lib#liquid-style-defaults
 */

/** No styles of the page's, none inherited, no room taken. */
const HOST_STYLE =
  "all:initial;display:block;position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;pointer-events:none";
/** A custom element has no styles of the browser's, as a span; made, it would run the page's code. */
const PLAIN_TAG = "span";

export const styleDefaults = (() => {
  const known = new Map<string, Map<string, string>>();
  let host: HTMLDivElement | undefined;
  let room: ShadowRoot | undefined;
  return {
    of(tag: string): Map<string, string> {
      const plain = tag.includes("-") ? PLAIN_TAG : tag;
      const cached = known.get(plain);
      if (cached) return cached;
      if (!host || !room) {
        host = document.createElement("div");
        host.setAttribute("aria-hidden", "true");
        host.inert = true;
        host.style.cssText = HOST_STYLE;
        room = host.attachShadow({ mode: "open" });
        document.documentElement.append(host);
      }
      const element = document.createElement(plain);
      room.append(element);
      const style = getComputedStyle(element);
      const values = new Map<string, string>();
      for (const name of style) values.set(name, style.getPropertyValue(name));
      element.remove();
      known.set(plain, values);
      return values;
    },
    close() {
      host?.remove();
      host = undefined;
      room = undefined;
    },
  };
})();
