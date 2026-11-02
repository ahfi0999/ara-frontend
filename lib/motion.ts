/**
 * Page motion from the approved design, applied app-wide in one place:
 *  - cards, metric tiles and table rows rise in one after another as they
 *    scroll into view;
 *  - large numbers inside them (e.g. "12", "₹24,000", "85%") count up from zero.
 * Elements that already have their own entrance animation are left alone.
 * Nothing runs when the visitor prefers reduced motion.
 * The CSS lives in styles/fiona-system.css under `.ui-motion`.
 */
const ROOT = '[data-shell-scroll]';
const TARGETS =
  '.mantine-Paper-root, .mantine-Card-root, .ui-panel, .ui-metric, [data-pointer-light], tbody > tr';
const SKIP =
  '[role="dialog"], [role="menu"], [role="listbox"], .mantine-Popover-dropdown, .mantine-Menu-dropdown, [data-no-reveal]';
const NUMBER = /^([₹$]?)(\d{1,3}(?:,\d{2,3})*|\d+)(\.\d+)?(%?)$/;
const MAX_STAGGER = 8;
const STEP_MS = 70;

/** Large numbers (24px and up) inside the shell, e.g. "12", "₹24,000", "85%". */
function bigNumbers(root: Node): Text[] {
  const nodes: Text[] = [];
  const check = (node: Node) => {
    const text = node.nodeValue?.trim() ?? '';
    const parent = node.parentElement;
    if (!parent || !NUMBER.test(text) || !parent.closest(ROOT) || parent.closest(SKIP)) return;
    if (parseFloat(getComputedStyle(parent).fontSize) >= 24) nodes.push(node as Text);
  };
  if (root.nodeType === Node.TEXT_NODE) check(root);
  else {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) check(node);
  }
  return nodes;
}

/** The white card around a number: nearest ancestor (up to 5 levels up) with rounded corners and a solid fill. */
function cardAround(el: HTMLElement): HTMLElement | null {
  let node: HTMLElement | null = el;
  for (let depth = 0; node && depth < 5; depth += 1, node = node.parentElement) {
    const style = getComputedStyle(node);
    if (parseFloat(style.borderTopLeftRadius) >= 12 && style.backgroundColor !== 'rgba(0, 0, 0, 0)') {
      return node;
    }
  }
  return null;
}

function countUp(nodes: Text[]) {
  nodes.forEach((node) => {
    const original = node.nodeValue ?? '';
    const match = original.trim().match(NUMBER);
    if (!match) return;
    const [, prefix, whole, fraction = '', suffix] = match;
    const target = parseFloat(whole.replace(/,/g, '') + fraction);
    if (!target) return;
    const decimals = fraction ? fraction.length - 1 : 0;
    const indian = /^\d{1,2}(,\d{2})+,\d{3}$/.test(whole);
    const grouped = whole.includes(',');
    const format = (value: number) => {
      const fixed = value.toFixed(decimals);
      if (!grouped) return fixed;
      return Number(fixed).toLocaleString(indian ? 'en-IN' : 'en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
    };
    let written = `${prefix}${format(0)}${suffix}`;
    node.nodeValue = written;
    const start = performance.now();
    const run = (now: number) => {
      // React re-rendered this number meanwhile: keep React's value.
      if (node.nodeValue !== written) return;
      const t = Math.min(1, Math.max(0, now - start) / 1100);
      const eased = 1 - (1 - t) ** 3;
      written = t < 1 ? `${prefix}${format(target * eased)}${suffix}` : original;
      node.nodeValue = written;
      if (t < 1) requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  });
}

export function trackMotion() {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return () => undefined;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => undefined;
  const html = document.documentElement;
  html.classList.add('ui-motion');

  const reveal = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target as HTMLElement;
        reveal.unobserve(el);
        el.setAttribute('data-reveal', 'in');
        // Once settled, drop the marker so hover effects work as usual.
        window.setTimeout(() => {
          el.removeAttribute('data-reveal');
          el.style.removeProperty('--reveal-delay');
        }, 900 + MAX_STAGGER * STEP_MS);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
  );

  const groups = new WeakMap<Element, number>();
  const tag = (el: HTMLElement) => {
    if (el.hasAttribute('data-reveal') || el.dataset.revealed) return;
    if (!el.closest(ROOT) || el.closest(SKIP)) return;
    if (el.parentElement?.closest('[data-reveal], [data-revealed]')) return;
    if (getComputedStyle(el).animationName !== 'none') return;
    const parent = el.parentElement as Element;
    const index = groups.get(parent) ?? 0;
    groups.set(parent, index + 1);
    el.dataset.revealed = '1';
    el.style.setProperty('--reveal-delay', `${Math.min(index, MAX_STAGGER) * STEP_MS}ms`);
    el.setAttribute('data-reveal', '');
    reveal.observe(el);
  };
  // Numbers count up when they first come into view.
  const counted = new WeakSet<Text>();
  const waiting = new Map<Element, Text[]>();
  const numbers = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        numbers.unobserve(entry.target);
        const nodes = waiting.get(entry.target) ?? [];
        waiting.delete(entry.target);
        // Start with the card's rise so both read as one movement.
        window.setTimeout(() => countUp(nodes.filter((n) => n.isConnected)), 120);
      });
    },
    { threshold: 0.5 }
  );
  const scan = (node: Node) => {
    if (node instanceof HTMLElement) {
      if (node.matches(TARGETS)) tag(node);
      node.querySelectorAll<HTMLElement>(TARGETS).forEach(tag);
    }
    if (!(node instanceof HTMLElement) && node.nodeType !== Node.TEXT_NODE) return;
    bigNumbers(node).forEach((text) => {
      if (counted.has(text)) return;
      counted.add(text);
      const holder = text.parentElement as HTMLElement;
      const card = cardAround(holder);
      if (card) tag(card);
      waiting.set(holder, [...(waiting.get(holder) ?? []), text]);
      numbers.observe(holder);
    });
  };

  // Mutation callbacks run before the browser paints, so new cards never flash.
  const mutations = new MutationObserver((records) => {
    records.forEach((record) => record.addedNodes.forEach(scan));
  });
  mutations.observe(document.body, { childList: true, subtree: true });
  document.querySelectorAll(ROOT).forEach(scan);

  return () => {
    mutations.disconnect();
    reveal.disconnect();
    numbers.disconnect();
    html.classList.remove('ui-motion');
  };
}
