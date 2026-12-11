export interface SelectionAskPayload {
  selectedText: string;
  surroundingText: string;
  sectionHeading?: string;
  chapterLabel?: string;
  pageContext: string;
}

export interface RectBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface PopoverCoords {
  x: number;
  y: number;
  placement: 'above' | 'below';
}

export interface PageContextSection {
  heading?: string;
  text: string;
}

const MAX_SELECTED_CHARS = 480;
const DEFAULT_PAGE_CONTEXT_CHARS = 3200;

/**
 * Normalizes a browser text selection by collapsing whitespace and rejecting empty
 * or single-character/punctuation-only accidental drags.
 */
export function normalizeSelectionText(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (cleaned.length < 2) return '';
  // Reject selections that contain only punctuation/separators (e.g., "·", "—", "...")
  if (!/[\p{L}\p{N}]/u.test(cleaned)) return '';
  return cleaned.slice(0, MAX_SELECTED_CHARS);
}

/**
 * Extracts a bounded excerpt centered around `selectedText` inside a larger block.
 */
export function extractSurroundingExcerpt(
  fullText: string,
  selectedText: string,
  maxChars = 520
): string {
  const normalizedFull = fullText.replace(/\s+/g, ' ').trim();
  if (!normalizedFull) return '';
  if (normalizedFull.length <= maxChars) return normalizedFull;

  const idx = normalizedFull.toLowerCase().indexOf(selectedText.toLowerCase());
  if (idx === -1) {
    return `${normalizedFull.slice(0, maxChars - 1).trimEnd()}…`;
  }

  const half = Math.floor((maxChars - selectedText.length) / 2);
  const start = Math.max(0, idx - Math.max(40, half));
  const end = Math.min(normalizedFull.length, start + maxChars);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < normalizedFull.length ? '…' : '';
  return `${prefix}${normalizedFull.slice(start, end).trim()}${suffix}`;
}

/**
 * Builds a concise, deduplicated snapshot of the entire study module page so Bibi.AI
 * understands where the highlighted passage lives within the module.
 */
export function buildPageContextSnapshot(
  sections: PageContextSection[],
  maxChars = DEFAULT_PAGE_CONTEXT_CHARS
): string {
  const seen = new Set<string>();
  const lines: string[] = [];
  let used = 0;

  for (const sec of sections) {
    const heading = sec.heading?.replace(/\s+/g, ' ').trim();
    const text = sec.text.replace(/\s+/g, ' ').trim();
    if (!text) continue;

    const fingerprint = `${heading ?? ''}|${text.slice(0, 120)}`.toLowerCase();
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);

    const entry = heading ? `[${heading}] ${text}` : text;
    if (used + entry.length + 1 <= maxChars) {
      lines.push(entry);
      used += entry.length + 1;
    } else {
      const remaining = maxChars - used;
      if (remaining > 60) {
        lines.push(`${entry.slice(0, remaining - 1).trimEnd()}…`);
      }
      break;
    }
  }

  return lines.join('\n');
}

/**
 * Computes viewport-safe fixed coordinates for the floating "Preguntar a Bibi.AI" button.
 * Prefers placing it just above the highlighted text, flipping below if too close to the top bar.
 */
export function computeSelectionPopoverPosition(
  rect: RectBox,
  viewport: ViewportSize,
  popoverSize: { width: number; height: number } = { width: 196, height: 42 },
  topSafeMargin = 68
): PopoverCoords {
  const margin = 12;
  const gap = 10;
  const centerX = (rect.left + rect.right) / 2;
  const halfW = popoverSize.width / 2;
  const x = Math.min(
    Math.max(margin + halfW, centerX),
    Math.max(margin + halfW, viewport.width - margin - halfW)
  );

  const aboveY = rect.top - popoverSize.height - gap;
  if (aboveY >= topSafeMargin) {
    return { x: Math.round(x), y: Math.round(aboveY), placement: 'above' };
  }

  const belowY = Math.min(
    viewport.height - popoverSize.height - margin,
    rect.bottom + gap
  );
  return { x: Math.round(x), y: Math.max(topSafeMargin, Math.round(belowY)), placement: 'below' };
}

/**
 * Formats the visible student question sent to Bibi.AI when clicking the floating selection prompt.
 */
export function buildSelectionTutorPrompt(payload: SelectionAskPayload): string {
  const snippet =
    payload.selectedText.length > 200
      ? `${payload.selectedText.slice(0, 199).trimEnd()}…`
      : payload.selectedText;
  return `Explícame en contexto esto que seleccioné en el módulo: «${snippet}»`;
}

function findNearestHeading(node: Node | null, root: HTMLElement): {
  sectionHeading?: string;
  chapterLabel?: string;
} {
  let el: HTMLElement | null =
    node instanceof HTMLElement ? node : node?.parentElement ?? null;
  let sectionHeading: string | undefined;
  let chapterLabel: string | undefined;

  while (el && el !== root) {
    if (!sectionHeading) {
      const ownHeading = el.querySelector(':scope > h1, :scope > h2, :scope > h3, :scope > header h1, :scope > header h2');
      if (ownHeading?.textContent?.trim()) {
        sectionHeading = ownHeading.textContent.replace(/\s+/g, ' ').trim();
      }
    }
    if (!chapterLabel && el.dataset?.scrollChapter) {
      const chHeading = el.querySelector('h2, h1');
      if (chHeading?.textContent?.trim()) {
        chapterLabel = chHeading.textContent.replace(/\s+/g, ' ').trim();
      }
    }
    el = el.parentElement;
  }

  return { sectionHeading, chapterLabel };
}

function findSurroundingBlockText(node: Node | null, root: HTMLElement): string {
  let el: HTMLElement | null =
    node instanceof HTMLElement ? node : node?.parentElement ?? null;
  while (el && el !== root) {
    const tag = el.tagName.toLowerCase();
    if (
      tag === 'p' ||
      tag === 'li' ||
      tag === 'article' ||
      tag === 'blockquote' ||
      tag === 'pre' ||
      tag === 'header' ||
      tag === 'section'
    ) {
      const txt = el.innerText || el.textContent || '';
      if (txt.trim().length > 0) return txt;
    }
    el = el.parentElement;
  }
  return '';
}

function collectPageSections(root: HTMLElement): PageContextSection[] {
  const sections: PageContextSection[] = [];
  const headerEl = root.querySelector('header');
  if (headerEl) {
    const h1 = headerEl.querySelector('h1')?.textContent?.trim();
    const headerText = (headerEl.innerText || headerEl.textContent || '').trim();
    if (headerText) {
      sections.push({ heading: h1 || 'Encabezado del módulo', text: headerText.slice(0, 650) });
    }
  }

  const chapterEls = root.querySelectorAll<HTMLElement>('[data-scroll-chapter]');
  chapterEls.forEach((sec) => {
    const heading =
      sec.querySelector('h2, h3')?.textContent?.replace(/\s+/g, ' ').trim() ||
      sec.dataset.scrollChapter;
    const rawText = (sec.innerText || sec.textContent || '').replace(/\s+/g, ' ').trim();
    if (rawText) {
      sections.push({
        heading,
        text: rawText.slice(0, 950),
      });
    }
  });

  if (sections.length === 0) {
    const fallback = (root.innerText || root.textContent || '').trim();
    if (fallback) sections.push({ text: fallback.slice(0, DEFAULT_PAGE_CONTEXT_CHARS) });
  }

  return sections;
}

/**
 * Inspects the active browser selection inside `container` and returns both its visual
 * bounding rect and a full-page + local-passage context payload for Bibi.AI.
 */
export function captureSelectionFromContainer(
  container: HTMLElement | null
): { payload: SelectionAskPayload; rect: RectBox } | null {
  if (!container || typeof window === 'undefined') return null;
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;

  const anchorNode = sel.anchorNode;
  const focusNode = sel.focusNode;
  if (!anchorNode || !focusNode) return null;
  if (!container.contains(anchorNode) || !container.contains(focusNode)) return null;

  // Never trigger on editable form inputs or inside dialogs/drawers
  const anchorEl = anchorNode instanceof HTMLElement ? anchorNode : anchorNode.parentElement;
  if (
    anchorEl?.closest('input, textarea, [contenteditable="true"], [data-testid="tutor-drawer"], [role="dialog"]')
  ) {
    return null;
  }

  const selectedText = normalizeSelectionText(sel.toString());
  if (!selectedText) return null;

  const range = sel.getRangeAt(0);
  const domRect = range.getBoundingClientRect();
  if (!domRect || (domRect.width < 2 && domRect.height < 2)) return null;

  const { sectionHeading, chapterLabel } = findNearestHeading(anchorNode, container);
  const blockText = findSurroundingBlockText(anchorNode, container);
  const surroundingText = extractSurroundingExcerpt(blockText, selectedText, 520);
  const pageContext = buildPageContextSnapshot(collectPageSections(container), DEFAULT_PAGE_CONTEXT_CHARS);

  return {
    rect: {
      left: domRect.left,
      right: domRect.right,
      top: domRect.top,
      bottom: domRect.bottom,
    },
    payload: {
      selectedText,
      surroundingText,
      sectionHeading,
      chapterLabel,
      pageContext,
    },
  };
}
