import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { ThemeMode } from '../core/types';
import {
  captureSelectionFromContainer,
  computeSelectionPopoverPosition,
  type PopoverCoords,
  type SelectionAskPayload,
} from '../ai/selectionContext';
import { CrayonLightbulb } from './CrayonIcons';
import { RoughUnderline } from './RoughElements';

interface SelectionAskBibiProps {
  containerRef: RefObject<HTMLElement | null>;
  theme: ThemeMode;
  disabled?: boolean;
  onAsk: (payload: SelectionAskPayload) => void;
}

interface ActiveSelectionState {
  coords: PopoverCoords;
  payload: SelectionAskPayload;
}

/**
 * Hand-crafted floating action slip ("Preguntar a Bibi.AI") that appears cleanly
 * above (or below) any text selected inside a study module.
 * Portaled to document.body so fixed coordinates match getBoundingClientRect() 1:1
 * without zoom drift while inheriting :root / html.dark theme tokens.
 */
export function SelectionAskBibi({
  containerRef,
  theme,
  disabled = false,
  onAsk,
}: SelectionAskBibiProps) {
  const [active, setActive] = useState<ActiveSelectionState | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearScheduled = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const syncSelection = useCallback(() => {
    if (disabled) {
      setActive(null);
      return;
    }
    const captured = captureSelectionFromContainer(containerRef.current);
    if (!captured) {
      setActive(null);
      return;
    }
    const coords = computeSelectionPopoverPosition(
      captured.rect,
      { width: window.innerWidth, height: window.innerHeight },
      { width: 204, height: 42 }
    );
    setActive({ coords, payload: captured.payload });
  }, [containerRef, disabled]);

  const scheduleSync = useCallback(
    (delayMs: number) => {
      clearScheduled();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        syncSelection();
      }, delayMs);
    },
    [clearScheduled, syncSelection]
  );

  useEffect(() => {
    if (disabled) {
      setActive(null);
      return;
    }

    const onPointerRelease = () => scheduleSync(24);
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActive(null);
        return;
      }
      if (e.shiftKey || e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'a' || e.key === 'A') {
        scheduleSync(40);
      }
    };
    const onSelectionChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        clearScheduled();
        setActive(null);
      } else {
        scheduleSync(120);
      }
    };
    const onScrollOrResize = () => {
      clearScheduled();
      setActive(null);
    };

    const scrollEl = containerRef.current;
    document.addEventListener('mouseup', onPointerRelease);
    document.addEventListener('touchend', onPointerRelease, { passive: true });
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('selectionchange', onSelectionChange);
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    scrollEl?.addEventListener('scroll', onScrollOrResize, { passive: true });

    return () => {
      clearScheduled();
      document.removeEventListener('mouseup', onPointerRelease);
      document.removeEventListener('touchend', onPointerRelease);
      document.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('selectionchange', onSelectionChange);
      window.removeEventListener('resize', onScrollOrResize);
      scrollEl?.removeEventListener('scroll', onScrollOrResize);
    };
  }, [containerRef, disabled, clearScheduled, scheduleSync]);

  if (!active || typeof document === 'undefined') return null;

  const handleClick = () => {
    const payload = active.payload;
    setActive(null);
    try {
      window.getSelection()?.removeAllRanges();
    } catch {
      // Ignore selection clear errors
    }
    onAsk(payload);
  };

  const buttonNode = (
    <div
      data-testid="selection-ask-bibi"
      data-placement={active.coords.placement}
      style={{
        position: 'fixed',
        left: `${active.coords.x}px`,
        top: `${active.coords.y}px`,
        transform: 'translateX(-50%)',
        zIndex: 60,
      }}
      className="pointer-events-auto select-none"
    >
      <button
        type="button"
        data-testid="selection-ask-bibi-btn"
        onMouseDown={(e) => {
          // Preserve highlight until click fires
          e.preventDefault();
        }}
        onClick={handleClick}
        aria-label={`Preguntar a Bibi.AI sobre: ${active.payload.selectedText}`}
        className="group relative inline-flex items-center gap-2 px-3.5 py-1.5 crayon-surface border border-dashed border-[var(--hairline-strong)] hover:border-[var(--ui-accent)] text-[var(--text-primary)] shadow-[0_6px_18px_rgba(24,22,18,0.16)] cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap"
      >
        <CrayonLightbulb size={15} className="text-[var(--ui-accent)] shrink-0" />
        <span className="font-hand text-[14.5px] leading-none text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]">
          Preguntar a{' '}
          <span className="relative inline-block font-display text-[16.5px] text-[var(--ui-accent)]">
            Bibi.AI
            <span aria-hidden="true" className="absolute left-0 right-0 -bottom-1">
              <RoughUnderline crayon="cobalt" theme={theme} seed={211} />
            </span>
          </span>
        </span>
      </button>
    </div>
  );

  return createPortal(buttonNode, document.body);
}
