import './history.css';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  List,
  MapPin,
  Maximize2,
  Minimize2,
  Mouse,
  Sparkles,
  X,
} from 'lucide-react';
import { pages } from './data/chapters';
import { ZoomView } from './render/ZoomView';
import { CrayonIcon, PaperScrap, ScribbleRing, Underline } from './ui/crayon';
import { Lettered } from './ui/hand';

const WHEEL_PER_DRAWING = 850;
const WHEEL_MAX = 0.32;
const DRAG_PER_DRAWING = 300;
/**
 * A drag that is let go while moving keeps gliding for about this long (seconds of
 * its last speed), so a flick carries on into the picture instead of stopping dead
 * under the finger.
 */
const FLING = 0.24;

interface HistoryProps {
  era: number;
  on_change: (index: number) => void;
  on_tutor: () => void;
  on_course: () => void;
  blocked: boolean;
  eco: boolean;
  capture: React.RefObject<(() => string | null) | null>;
}

function read_options(era: number) {
  const query = new URLSearchParams(location.search);
  const on = (key: string) => ['1', 'true'].includes(query.get(key) ?? '');
  const num = (key: string, fallback: number) => {
    const value = Number(query.get(key) ?? fallback);
    return Number.isFinite(value) ? value : fallback;
  };
  return {
    era,
    paused: on('paused') || on('freeze'),
    freeze: on('freeze') ? { z: num('z', era), t: num('t', 0) } : null,
    stats: on('stats'),
    engine: query.get('engine') === 'raster' ? ('raster' as const) : ('stroke' as const),
    film: query.get('film') === '0' ? false : on('film') ? true : undefined,
  };
}

const number_label = (n: number) => String(n).padStart(2, '0');

export default function MathHistoryPage({
  era,
  on_change,
  on_tutor,
  on_course,
  blocked,
  eco,
  capture,
}: HistoryProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<ZoomView | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [initial] = useState(() => read_options(era));
  const [motion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)'));
  const [reduced, set_reduced] = useState(motion.matches);
  const [loading, set_loading] = useState(true);
  const [paused, set_paused] = useState(initial.paused || motion.matches);
  const [immersive, set_immersive] = useState(!initial.paused);
  const [reaction, set_reaction] = useState<{ x: number; y: number; id: number } | null>(null);
  const [folded, set_folded] = useState(false);
  const [panel, set_panel] = useState<'story' | 'index' | null>(null);
  useEffect(() => {
    const line = root.current?.querySelector('.time-line');
    if (!immersive && line?.contains(document.activeElement)) {
      line.querySelector<HTMLButtonElement>('[aria-current]')?.focus({ preventScroll: true });
    }
  }, [era, immersive]);

  const current = pages[era];
  const busy = blocked || !!panel;
  const step = (direction: 1 | -1) => viewRef.current?.step(direction);
  const toggle = () => {
    if (paused) {
      if (!immersive && root.current?.querySelector('.time-line')?.contains(document.activeElement)) {
        canvasRef.current?.focus({ preventScroll: true });
      }
      set_immersive(true);
    }
    set_paused(!paused);
  };
  const leave = () => {
    set_immersive(false);
    set_paused(true);
  };

  useEffect(() => {
    const on_motion = () => {
      set_reduced(motion.matches);
      if (motion.matches) set_paused(true);
    };
    motion.addEventListener('change', on_motion);
    return () => motion.removeEventListener('change', on_motion);
  }, [motion]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const view = new ZoomView(
      canvas,
      {
        onEra: on_change,
        onLoading: set_loading,
        on_progress: (fraction, travel) => {
          root.current?.style.setProperty('--progress', String(fraction));
          root.current?.toggleAttribute('data-travel', travel);
        },
      },
      { ...initial, reducedMotion: motion.matches }
    );
    viewRef.current = view;
    capture.current = () => view.capture();
    const debug = window as Window & { __zoom?: ZoomView };
    if (import.meta.env.DEV) debug.__zoom = view;
    return () => {
      if (debug.__zoom === view) delete debug.__zoom;
      capture.current = null;
      view.dispose();
      viewRef.current = null;
    };
  }, [initial, on_change, motion, capture]);

  useEffect(() => {
    const view = viewRef.current!;
    view.setReducedMotion(reduced);
    view.setPaused(paused || busy);
    view.set_environment(busy, eco);
  }, [paused, busy, reduced, eco]);

  useEffect(() => {
    if (!panel) return;
    const sheet = dialog.current!;
    sheet.showModal();
    sheet.scrollTop = 0;
    if (panel === 'index') {
      const selected = sheet.querySelector<HTMLButtonElement>('[aria-current]');
      selected?.focus({ preventScroll: true });
      selected?.scrollIntoView({ block: 'nearest' });
    }
    return () => sheet.close();
  }, [panel]);

  useEffect(() => {
    if (busy) return;
    const container = root.current!;
    let wheel = 0;
    let last = 0;
    let last_step = -Infinity;
    const on_wheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || event.deltaY === 0) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
      const dy = event.deltaY * unit;
      if (reduced) {
        if (event.timeStamp - last > 230) wheel = 0;
        last = event.timeStamp;
        wheel += dy;
        if (Math.abs(wheel) >= 100 && last - last_step > 280) {
          last_step = last;
          step(wheel > 0 ? 1 : -1);
          wheel = 0;
        }
      } else {
        viewRef.current?.nudge(Math.max(-WHEEL_MAX, Math.min(WHEEL_MAX, dy / WHEEL_PER_DRAWING)));
      }
    };
    const on_key = (e: KeyboardEvent) => {
      if (
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        document.querySelector('dialog[open],details[open]')
      )
        return;
      switch (e.key) {
        case 'Escape':
          if (!immersive) return;
          leave();
          break;
        case 'ArrowRight':
        case 'PageDown':
        case 'ArrowDown':
          step(1);
          break;
        case 'ArrowLeft':
        case 'PageUp':
        case 'ArrowUp':
          step(-1);
          break;
        case 'Home':
          viewRef.current?.goTo(0);
          break;
        case 'End':
          viewRef.current?.goTo(pages.length - 1);
          break;
        case ' ':
          if (e.target instanceof HTMLButtonElement || reduced) return;
          toggle();
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    container.addEventListener('wheel', on_wheel, { passive: false });
    window.addEventListener('keydown', on_key);
    return () => {
      container.removeEventListener('wheel', on_wheel);
      window.removeEventListener('keydown', on_key);
    };
  }, [reduced, busy, paused, immersive]);

  // active pointers for single-finger drag, tap-to-poke, and two-finger pinch-to-zoom
  const pointers = useRef(new Map<number, [number, number]>());
  const pinchSpread = useRef<number | null>(null);
  const drag = useRef<{
    id: number;
    y: number;
    x0: number;
    y0: number;
    t0: number;
    pinched: boolean;
    /** Speed of the drag, in drawings per second, smoothed over the last few moves. */
    v: number;
    /** When it last moved. */
    tm: number;
  } | null>(null);

  const norm = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2];
  };

  const currentSpread = (): number | null => {
    if (pointers.current.size < 2) return null;
    const it = pointers.current.values();
    const a = it.next().value as [number, number];
    const b = it.next().value as [number, number];
    return Math.max(8, Math.hypot(a[0] - b[0], a[1] - b[1]));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (pointers.current.size === 1) {
      drag.current = {
        id: e.pointerId,
        y: e.clientY,
        x0: e.clientX,
        y0: e.clientY,
        t0: performance.now(),
        pinched: false,
        v: 0,
        tm: performance.now(),
      };
      pinchSpread.current = null;
    } else if (pointers.current.size === 2) {
      pinchSpread.current = currentSpread();
      if (drag.current) drag.current.pinched = true;
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointers.current.has(e.pointerId)) {
      pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    }
    if (e.pointerType === 'mouse') {
      const [nx, ny] = norm(e);
      viewRef.current?.setPointer(nx, ny, true);
      if (!drag.current) e.currentTarget.style.cursor = viewRef.current?.hover(nx, ny) ? 'pointer' : '';
    }
    if (pointers.current.size >= 2) {
      if (reduced) return;
      const spread = currentSpread();
      if (spread !== null && pinchSpread.current !== null) {
        const dz = Math.log(spread / pinchSpread.current) * 1.15;
        viewRef.current?.nudge(Math.max(-WHEEL_MAX, Math.min(WHEEL_MAX, dz)));
      }
      pinchSpread.current = spread;
      return;
    }
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y;
    d.y = e.clientY;
    const now = performance.now();
    const dz = -dy / DRAG_PER_DRAWING;
    const gap = Math.max(4, now - d.tm) / 1000;
    d.v += (dz / gap - d.v) * Math.min(1, gap * 18);
    d.tm = now;
    if (!reduced) viewRef.current?.nudge(dz);
  };

  const endDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchSpread.current = null;
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    if (reduced && !d.pinched && e.type === 'pointerup' && Math.abs(e.clientY - d.y0) > 50) {
      step(e.clientY < d.y0 ? 1 : -1);
    }
    // a flick glides on; a drag that had already stopped stays where it was put
    if (!reduced && !d.pinched && e.type === 'pointerup' && performance.now() - d.tm < 90 && Math.abs(d.v) > 0.2) {
      viewRef.current?.nudge(Math.max(-WHEEL_MAX, Math.min(WHEEL_MAX, d.v * FLING)));
    }
    if (
      !d.pinched &&
      e.type === 'pointerup' &&
      Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 8 &&
      performance.now() - d.t0 < 400
    ) {
      const [nx, ny] = norm(e);
      if (viewRef.current?.poke(nx, ny)) set_reaction({ x: nx, y: ny, id: e.timeStamp });
    }
  };

  return (
    <div
      ref={root}
      className="history-root"
      data-testid="math-history-page"
      data-immersive={immersive}
      inert={blocked}
    >
      <section className="scene-window" aria-label="Tiempo matemático">
        <canvas
          ref={canvasRef}
          className="stage"
          tabIndex={0}
          role="img"
          aria-label={current.alt}
          aria-describedby="history-help"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerLeave={() => viewRef.current?.setPointer(0, 0, false)}
        />
        {reaction && (
          <span
            key={reaction.id}
            aria-hidden="true"
            className="tap-ring"
            style={{ left: (1 + reaction.x) * 50 + '%', top: (1 + reaction.y) * 50 + '%' }}
            onAnimationEnd={(e) => {
              if (e.target === e.currentTarget) set_reaction(null);
            }}
          >
            <ScribbleRing />
          </span>
        )}
        <p id="history-help" className="sr-only">
          Usa la rueda o arrastra hacia arriba para avanzar. Las flechas cambian de época. Inicio y Fin saltan a
          los extremos de la línea de tiempo. Escape cierra la vista inmersiva.
        </p>
        <div className="sr-only" aria-live="polite">
          {era + 1} de {pages.length}. {current.when}, {current.title}.
        </div>
        {initial.stats && <Stats view={viewRef} />}
        {loading && (
          <div className="drawing" role="status">
            <ScribbleRing /> Dibujando…
          </div>
        )}
        {immersive && (
          <h1 className="sr-only">
            {current.heading} {current.accent}
          </h1>
        )}
        <article className="field-note" data-folded={folded}>
          <PaperScrap seed={7} height={240} ratio={1.3} tooth={4.4} />
          <button
            className="fold-note"
            onClick={() => set_folded((v) => !v)}
            aria-expanded={!folded}
            aria-label={folded ? 'Mostrar ficha' : 'Plegar ficha'}
          >
            {folded ? <ChevronDown /> : <ChevronUp />}
          </button>
          <div className="note-text" key={era}>
            <p className="date">{current.when}</p>
            <h1>
              <Lettered text={current.heading} />{' '}
              <span className="highlight">
                <Lettered text={current.accent} />
                <Underline />
              </span>
            </h1>
            <p className="location">
              <MapPin size={18} /> {current.place}
            </p>
          </div>
          <button className="read-note" data-testid="read-history" onClick={() => set_panel('story')}>
            <BookOpen size={18} /> Leer historia <ArrowRight size={18} />
          </button>
        </article>
        {era === 0 && paused && (
          <div className="travel-tip" aria-hidden="true">
            <Mouse size={18} />
            <span>Desplázate para viajar</span>
            <ChevronDown size={17} />
          </div>
        )}
      </section>
      <footer className="time-dock">
        {immersive && (
          <button
            className="travel-caption"
            onClick={() => set_panel('story')}
            aria-label={`Leer historia. ${current.heading} ${current.accent}. ${current.when}`}
          >
            <BookOpen size={19} />
            <span key={era}>
              <small>{current.when}</small>
              <strong>
                {current.heading} {current.accent}
              </strong>
            </span>
          </button>
        )}
        <div className="time-controls">
          <button onClick={() => step(-1)} aria-label="Época anterior" title="Época anterior">
            <CrayonIcon name="prev" size={24} />
          </button>
          {!reduced && (
            <button
              className="journey"
              onClick={toggle}
              aria-label={paused ? 'Reproducir viaje inmersivo' : 'Pausar viaje automático'}
              title={paused ? 'Reproducir viaje inmersivo' : 'Pausar viaje'}
            >
              <CrayonIcon name={paused ? 'play' : 'pause'} size={24} />
            </button>
          )}
          <button onClick={() => step(1)} aria-label="Época siguiente" title="Época siguiente">
            <CrayonIcon name="next" size={24} />
          </button>
        </div>
        <p className="time-count">
          <strong>{number_label(era + 1)}</strong> / {pages.length}
        </p>
        <nav className="time-line" aria-label="Línea de tiempo">
          <div className="track">
            <Underline />
            <div>
              <Underline />
            </div>
          </div>
          {pages.map((page, i) => (
            <button
              key={page.id}
              tabIndex={i === era ? 0 : -1}
              aria-current={i === era ? 'step' : undefined}
              data-past={i < era}
              aria-label={page.when + ' · ' + page.title}
              onClick={() => viewRef.current?.goTo(i)}
            >
              {i === era && <ScribbleRing seed={i + 1} />}
              <span aria-hidden="true">
                {page.place} · {page.when}
              </span>
            </button>
          ))}
        </nav>
        <div className="travel-tools">
          <button className="open-index" onClick={() => set_panel('index')} aria-label="Épocas">
            <List /> <span>Épocas</span>
          </button>
          <button
            className="expand-view"
            onClick={immersive ? leave : () => set_immersive(true)}
            title={immersive ? 'Salir de la vista inmersiva (Esc)' : 'Vista inmersiva'}
            aria-keyshortcuts={immersive ? 'Escape' : undefined}
            aria-label={immersive ? 'Salir de la vista inmersiva' : 'Vista inmersiva'}
          >
            {immersive ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
          </button>
        </div>
        {immersive && (
          <div className="travel-progress" aria-hidden="true">
            <Underline />
          </div>
        )}
      </footer>
      <dialog
        ref={dialog}
        className="history-sheet"
        aria-labelledby="sheet-title"
        onCancel={() => set_panel(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) set_panel(null);
        }}
      >
        <div className="sheet-content">
          <button className="close-sheet" aria-label="Cerrar" onClick={() => set_panel(null)}>
            <X />
          </button>
          {panel === 'story' ? (
            <>
              <p className="date">
                {current.place} · {current.when}
              </p>
              <h2 id="sheet-title">
                {current.heading} {current.accent}
              </h2>
              <p>{current.story}</p>
              <div className="question">
                <h3>{current.question}</h3>
                <details>
                  <summary>Ver una pista</summary>
                  <p>{current.hint}</p>
                </details>
              </div>
              <div className="sheet-links">
                <button
                  className="read-note"
                  onClick={() => {
                    set_panel(null);
                    on_tutor();
                  }}
                >
                  <Sparkles size={18} /> Preguntar al tutor
                </button>
                <button
                  onClick={() => {
                    set_panel(null);
                    on_course();
                  }}
                >
                  Ir al curso <ArrowRight size={18} />
                </button>
              </div>
            </>
          ) : (
            panel === 'index' && (
              <>
                <p className="date">Historia de las matemáticas</p>
                <h2 id="sheet-title">Las {pages.length} épocas</h2>
                <ol>
                  {pages.map((page, i) => (
                    <li key={page.id}>
                      <button
                        aria-current={i === era ? 'step' : undefined}
                        onClick={() => {
                          set_panel(null);
                          viewRef.current?.goTo(i);
                        }}
                      >
                        <strong>{number_label(i + 1)}</strong>
                        <span>
                          {page.heading} {page.accent}
                          <small>
                            {page.place} · {page.when}
                          </small>
                        </span>
                        <ArrowRight size={20} />
                      </button>
                    </li>
                  ))}
                </ol>
              </>
            )
          )}
        </div>
      </dialog>
    </div>
  );
}

function Stats({ view }: { view: React.RefObject<ZoomView | null> }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const id = window.setInterval(() => {
      const st = view.current?.stats;
      if (!st) return;
      const mem = (performance as { memory?: { usedJSHeapSize: number } }).memory;
      setText(
        `${st.fps.toFixed(0)} fps · ${st.ms.toFixed(1)} ms · p95 ${st.p95.toFixed(1)} ms${mem ? ` · ${(mem.usedJSHeapSize / 1048576).toFixed(0)} MB` : ''}`
      );
    }, 500);
    return () => window.clearInterval(id);
  }, [view]);
  return (
    <div className="stats" aria-hidden="true">
      {text}
    </div>
  );
}
