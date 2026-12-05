/**
 * First-visit welcome for a visual learner: plain-language intro without intimidating jargon,
 * focus-trapped dialog with backdrop close, and resettable state for global progress reset.
 */
import { useRef } from 'react';
import type { ThemeMode } from '../core/types';
import { DAILY_GOAL_OPTIONS, type DailyGoal } from '../storage/gameProgress';
import { useFocusTrap } from './FocusTrap';
import { CrayonStepMarker } from './RoughElements';

const SEEN_KEY = 'bibifold_welcome_seen_v1';
let seenThisSession = false;

export function hasSeenWelcome(): boolean {
  if (seenThisSession) return true;
  try {
    return window.localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markWelcomeSeen(): void {
  seenThisSession = true;
  try {
    window.localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Storage blocked: remembered for this session only.
  }
}

/** Clears welcome state when the learner triggers a full progress reset. */
export function resetWelcomeSeen(): void {
  seenThisSession = false;
  try {
    window.localStorage.removeItem(SEEN_KEY);
  } catch {
    // Storage blocked.
  }
}

/** Show automatically only to a brand-new learner with no progress at all. */
export function shouldAutoShowWelcome(opts: { seen: boolean; sealed: number; trazos: number }): boolean {
  return !opts.seen && opts.sealed === 0 && opts.trazos === 0;
}

const STEPS = [
  { verb: 'Toca', text: 'Empieza moviendo un dibujo con tus manos para ver qué pasa antes de leer fórmulas.' },
  { verb: 'Explora en 3D', text: 'Baja despacio: la figura se transforma paso a paso para explicar la idea visualmente.' },
  { verb: 'Prueba y sella', text: 'Corre un ejemplo corto y responde una pregunta rápida para guardar tu avance.' },
] as const;

interface Props {
  theme: ThemeMode;
  goal: DailyGoal;
  onSetGoal: (g: DailyGoal) => void;
  onStartDiagnostic: () => void;
  onStartHere: () => void;
  onClose: () => void;
}

export function WelcomeGuide({ theme, goal, onSetGoal, onStartDiagnostic, onStartHere, onClose }: Props) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(dialogRef, true, onClose);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 bg-black/45"
      data-testid="welcome-guide"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        className="sketch-modal notebook-paper-bg w-full max-w-[600px] max-h-[92dvh] overflow-y-auto px-5 py-5 sm:px-8 sm:py-7 space-y-5"
      >
        <div className="space-y-1.5">
          <div className="font-hand text-[14px] text-[var(--ui-accent)]">Cuaderno interactivo</div>
          <h2 id="welcome-title" className="font-display crayon-ink text-[27px] sm:text-[31px] leading-tight text-[var(--text-primary)]">
            Aprende matemáticas viendo y tocando cada idea
          </h2>
          <p className="text-[16px] leading-relaxed text-[var(--text-secondary)]">
            No necesitas saber fórmulas de memoria para empezar. Aquí cada tema parte de un dibujo que puedes mover,
            avanza paso a paso y vuelve después en repasos cortos para que no se te olvide.
          </p>
        </div>

        <ol className="space-y-2.5">
          {STEPS.map((s, i) => (
            <li key={s.verb} className="flex items-start gap-3">
              <CrayonStepMarker index={i} active completed={false} crayon="cobalt" theme={theme} label={String(i + 1)} size={28} />
              <div>
                <div className="font-display text-[18px] text-[var(--text-primary)] leading-tight">{s.verb}</div>
                <div className="text-[14.5px] text-[var(--text-secondary)] leading-snug">{s.text}</div>
              </div>
            </li>
          ))}
        </ol>

        <p className="text-[14.5px] text-[var(--text-secondary)]">
          Si una palabra tiene{' '}
          <span className="underline decoration-wavy decoration-[var(--ui-accent)] underline-offset-[3px]">subrayado ondulado</span>,
          tócala para ver una explicación simple con ejemplo.
        </p>

        <div>
          <div className="font-hand text-[15px] text-[var(--text-primary)] mb-1.5">¿Cuánto tiempo quieres practicar al día?</div>
          <div className="flex gap-2" role="radiogroup" aria-label="Meta diaria de práctica">
            {DAILY_GOAL_OPTIONS.map((g) => (
              <button
                key={g}
                type="button"
                role="radio"
                aria-checked={goal === g}
                onClick={() => onSetGoal(g)}
                data-active={goal === g ? 'true' : undefined}
                className={`sketch-btn flex-1 px-2 py-1.5 cursor-pointer text-[14.5px] ${goal === g ? 'font-display text-[var(--ui-accent)]' : 'font-hand text-[var(--text-secondary)]'}`}
              >
                {g === 20 ? '≈ 10 min' : g === 40 ? '≈ 20 min' : '≈ 35 min'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={onStartHere}
            data-testid="welcome-start"
            data-active="true"
            className="sketch-btn flex-1 px-4 py-2.5 cursor-pointer font-display text-[17px] text-[var(--ui-accent)]"
          >
            Empezar desde cero (M1)
            <span className="block font-hand text-[13px] text-[var(--text-muted)]">Sin prisa, con dibujos desde el inicio</span>
          </button>
          <button
            type="button"
            onClick={onStartDiagnostic}
            data-testid="welcome-diagnostic"
            className="sketch-btn flex-1 px-4 py-2.5 cursor-pointer font-display text-[17px] text-[var(--text-primary)]"
          >
            Hacer diagnóstico rápido
            <span className="block font-hand text-[13px] text-[var(--text-muted)]">Si ya tienes base y quieres saltar temas</span>
          </button>
        </div>
      </div>
    </div>
  );
}
