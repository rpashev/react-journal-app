import createDOMPurify from "dompurify";

const entryPurifier = createDOMPurify();
const alignments = ["left", "center", "right", "justify"];
const allowedStyles = ["color", "background-color", "text-align"];
const quillClass = /^ql-(?:align-(?:left|center|right|justify)|indent-[1-8])$/;
const linkProtocols = ["http:", "https:", "mailto:", "tel:"];

function isSafeLink(href: string) {
  try {
    return linkProtocols.includes(new URL(href, document.baseURI).protocol);
  } catch {
    return false;
  }
}

entryPurifier.addHook("beforeSanitizeAttributes", (node) => {
  if (!(node instanceof HTMLElement)) return;

  if (node.hasAttribute("style")) {
    // Let the browser parse the CSS, then retain only Quill's formatting properties.
    const declarations = allowedStyles.flatMap((property) => {
      const value = node.style.getPropertyValue(property);
      return value ? [`${property}: ${value};`] : [];
    });
    if (declarations.length) {
      node.setAttribute("style", declarations.join(" "));
    } else {
      node.removeAttribute("style");
    }
  }

  if (node.hasAttribute("class")) {
    const classes = Array.from(node.classList).filter((name) => quillClass.test(name));
    if (classes.length) {
      node.setAttribute("class", classes.join(" "));
    } else {
      node.removeAttribute("class");
    }
  }

  const align = node.getAttribute("align");
  if (align !== null && !alignments.includes(align)) {
    node.removeAttribute("align");
  }

  const checked = node.getAttribute("data-checked");
  if (node.tagName !== "UL" || (checked !== "true" && checked !== "false")) {
    node.removeAttribute("data-checked");
  }

  if (node instanceof HTMLAnchorElement) {
    const href = node.getAttribute("href");
    if (href === null || !isSafeLink(href)) {
      node.removeAttribute("href");
      node.removeAttribute("target");
    } else if (node.target.toLowerCase() === "_blank") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
      return;
    } else if (node.target.toLowerCase() !== "_self") {
      node.removeAttribute("target");
    }
    node.removeAttribute("rel");
  }
});

export function sanitizeEntryHtml(body: string | null | undefined): string {
  if (typeof body !== "string" || !entryPurifier.isSupported) return "";

  return entryPurifier.sanitize(body, {
    ALLOWED_TAGS: [
      "p", "div", "br", "span", "h1", "h2", "h3", "h4", "h5", "h6",
      "strong", "b", "em", "i", "u", "s", "strike", "ol", "ul", "li", "a",
    ],
    ALLOWED_ATTR: ["style", "class", "align", "href", "target", "rel", "data-checked"],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}
