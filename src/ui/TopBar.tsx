import { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  BookOpen,
  Box,
  Check,
  ClipboardCheck,
  CodeXml,
  GraduationCap,
  Leaf,
  Map,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { StudyModuleId } from '../core/studyPlanTypes';
import type { ThemeMode } from '../core/types';
import { Underline } from '../history/ui/crayon';
import './navigation.css';

interface TopBarProps {
  appView: 'module' | 'lab3d' | 'history';
  activeModuleId: StudyModuleId;
  drawerMode: 'closed' | 'computational' | 'challenge';
  mapOpen: boolean;
  diagnosticOpen: boolean;
  diagnosticDone: boolean;
  tutorOpen: boolean;
  rhythmOpen: boolean;
  rhythmPlaying: boolean;
  rhythmBpm: number | null;
  theme: ThemeMode;
  ecoMode: boolean;
  audioEnabled: boolean;
  onBackToModule: () => void;
  onToggleMap: () => void;
  onToggleDiagnostic: () => void;
  onToggleTutor: () => void;
  onOpenLinked3D: () => void;
  onOpenHistory: () => void;
  onOpenIntro: () => void;
  onToggleInspector: () => void;
  onToggleTheme: () => void;
  onToggleEcoMode: () => void;
  onToggleAudio: () => void;
  onToggleRhythm: () => void;
}

export function TopBar({
  appView,
  activeModuleId,
  drawerMode,
  mapOpen,
  diagnosticOpen,
  diagnosticDone,
  tutorOpen,
  rhythmOpen,
  rhythmPlaying,
  rhythmBpm,
  theme,
  ecoMode,
  audioEnabled,
  onBackToModule,
  onToggleMap,
  onToggleDiagnostic,
  onToggleTutor,
  onOpenLinked3D,
  onOpenHistory,
  onOpenIntro,
  onToggleInspector,
  onToggleTheme,
  onToggleEcoMode,
  onToggleAudio,
  onToggleRhythm,
}: TopBarProps) {
  const settings = useRef<HTMLDetailsElement>(null);
  const [expanded, set_expanded] = useState(false);
  const sound = audioEnabled && !ecoMode;
  const close_settings = () => {
    if (settings.current) settings.current.open = false;
  };
  useEffect(() => {
    if (!expanded) return;
    const outside = (event: Event) => {
      if (!settings.current?.contains(event.target as Node)) close_settings();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      close_settings();
      settings.current?.querySelector('summary')?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [expanded]);

  return (
    <header className="book-nav">
      <button className="wordmark" onClick={onOpenHistory} aria-label="Bibifold, volver a la historia">
        <img src="/fold.svg" alt="" width="46" height="40" />
        <span>Bibifold</span>
      </button>
      <nav aria-label="Navegación principal">
        <button
          data-testid="nav-history-btn"
          aria-current={appView === 'history' ? 'page' : undefined}
          onClick={onOpenHistory}
        >
          <BookOpen /> Historia
          {appView === 'history' && <Underline />}
        </button>
        <button
          data-testid="back-to-module-btn"
          aria-current={appView === 'module' ? 'page' : undefined}
          onClick={onBackToModule}
          title={`Abrir el curso de 32 módulos · ${activeModuleId}`}
        >
          <GraduationCap /> Curso
          {appView === 'module' && <Underline />}
        </button>
        <button
          data-testid="nav-lab3d-btn"
          aria-current={appView === 'lab3d' ? 'page' : undefined}
          onClick={appView === 'lab3d' ? undefined : onOpenLinked3D}
          title="Laboratorio 3D"
        >
          <Box /> Lab 3D
          {appView === 'lab3d' && <Underline />}
        </button>
      </nav>
      <div className="book-tools">
        <button
          className="tutor-link"
          data-testid="nav-tutor-btn"
          onClick={onToggleTutor}
          aria-expanded={tutorOpen}
        >
          <Sparkles /> Tutor IA
        </button>
        <button
          className="audio-link"
          data-testid="toggle-audio-btn"
          onClick={onToggleAudio}
          disabled={ecoMode}
          aria-pressed={sound}
          title={ecoMode ? 'Sonido en pausa por el modo eco' : 'Sonido de crayones'}
          aria-label="Sonido de crayones"
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        <details ref={settings} onToggle={(e) => set_expanded(e.currentTarget.open)}>
          <summary aria-label="Ajustes y herramientas" title="Ajustes y herramientas">
            <Settings />
          </summary>
          <div className="book-menu">
            <button
              data-testid="nav-plan-btn"
              aria-expanded={mapOpen}
              onClick={() => {
                close_settings();
                onToggleMap();
              }}
            >
              <Map /> Mapa del curso
            </button>
            <button
              data-testid="nav-diagnostic-btn"
              aria-expanded={diagnosticOpen}
              onClick={() => {
                close_settings();
                onToggleDiagnostic();
              }}
            >
              <ClipboardCheck /> Diagnóstico {diagnosticDone && <Check aria-label="completado" />}
            </button>
            {appView === 'lab3d' && (
              <>
                <button
                  onClick={() => {
                    close_settings();
                    onOpenIntro();
                  }}
                >
                  <BookOpen /> Teoría
                </button>
                <button
                  aria-expanded={drawerMode === 'computational'}
                  onClick={() => {
                    close_settings();
                    onToggleInspector();
                  }}
                >
                  <CodeXml /> Código
                </button>
              </>
            )}
            <hr />
            <button
              data-testid="toggle-rhythm-btn"
              aria-expanded={rhythmOpen}
              onClick={() => {
                close_settings();
                onToggleRhythm();
              }}
            >
              <AudioLines /> Música {rhythmPlaying && rhythmBpm ? `· ${Math.round(rhythmBpm)} BPM` : 'de estudio'}
            </button>
            <button onClick={onToggleAudio} aria-pressed={sound} disabled={ecoMode}>
              {sound ? <Volume2 /> : <VolumeX />} Sonido de crayones {sound && <Check />}
            </button>
            <button data-testid="toggle-eco-btn" onClick={onToggleEcoMode} aria-pressed={ecoMode}>
              <Leaf /> Modo eco {ecoMode && <Check />}
            </button>
            <button onClick={onToggleTheme}>
              {theme === 'paper' ? (
                <>
                  <Moon /> Pizarra oscura
                </>
              ) : (
                <>
                  <Sun /> Papel claro
                </>
              )}
            </button>
          </div>
        </details>
      </div>
    </header>
  );
}
