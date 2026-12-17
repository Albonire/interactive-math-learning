import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import { BookOpen, Camera, Lightbulb, Sparkles } from 'lucide-react';
import type { ThemeMode } from '../core/types';
import {
  checkTutorStatus,
  getContextBadgeLabel,
  getQuickActionsForView,
  parse3DParamSuggestion,
  splitMathSegments,
  streamTutorReply,
  type TutorChatMessage,
  type TutorContext,
  type TutorParamSuggestion,
} from '../ai/geminiTutor';
import {
  CrayonCheck,
  CrayonClose,
  CrayonOrbit,
  CrayonPencil,
  CrayonReset,
  CrayonUpload,
} from './CrayonIcons';
import { KatexBlock, KatexInline } from './KatexFormula';
import { CrayonButton, RoughDivider, RoughUnderline } from './RoughElements';

export interface CapturedTutorImage {
  base64: string;
  mimeType: string;
  previewUrl: string;
  label: string;
}

export interface TutorPendingRequest {
  id: string;
  userPrompt: string;
  contextOverride?: Partial<TutorContext>;
}

interface TutorDrawerProps {
  open: boolean;
  theme: ThemeMode;
  ecoMode: boolean;
  context: TutorContext;
  pendingRequest?: TutorPendingRequest | null;
  onConsumePendingRequest?: () => void;
  onClose: () => void;
  onApply3DParams?: (params: Record<string, number>) => void;
  onCaptureCanvas?: () => Promise<CapturedTutorImage | null>;
}

function renderInlineEmphasis(text: string, keyPrefix: string) {
  const parts = text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong
          key={`${keyPrefix}-b-${idx}`}
          className="font-display text-[1.04em] font-normal text-[var(--text-primary)]"
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={`${keyPrefix}-i-${idx}`} className="italic text-[var(--text-primary)]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={`${keyPrefix}-t-${idx}`}>{part}</span>;
  });
}

function TutorRichMessage({ text }: { text: string }) {
  const segments = useMemo(() => splitMathSegments(text), [text]);

  return (
    <div className="space-y-1.5 text-[15px] leading-[1.58] text-[var(--text-primary)] break-words">
      {segments.map((seg, idx) => {
        if (seg.kind === 'block-math') {
          return <KatexBlock key={`bm-${idx}`} latex={seg.value} />;
        }
        if (seg.kind === 'inline-math') {
          return <KatexInline key={`im-${idx}`} latex={seg.value} className="mx-0.5 text-[15px]" />;
        }
        if (seg.kind === 'code-block') {
          return (
            <pre
              key={`cb-${idx}`}
              className="my-2 p-2.5 overflow-x-auto font-mono-math text-[12px] leading-[1.5] text-[var(--text-primary)] border-y border-dashed border-[var(--hairline-strong)] bg-[var(--bg-paper)]/60"
            >
              <code>{seg.value}</code>
            </pre>
          );
        }
        if (seg.kind === 'inline-code') {
          return (
            <code
              key={`ic-${idx}`}
              className="font-mono-math text-[13px] px-1 text-[var(--ui-accent)] border-b border-dashed border-[var(--hairline-strong)]"
            >
              {seg.value}
            </code>
          );
        }
        return (
          <span key={`tx-${idx}`} className="whitespace-pre-wrap">
            {renderInlineEmphasis(seg.value, `p-${idx}`)}
          </span>
        );
      })}
    </div>
  );
}

export function TutorDrawer({
  open,
  theme,
  ecoMode,
  context,
  pendingRequest,
  onConsumePendingRequest,
  onClose,
  onApply3DParams,
  onCaptureCanvas,
}: TutorDrawerProps) {
  const [messages, setMessages] = useState<TutorChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [attachedImage, setAttachedImage] = useState<CapturedTutorImage | null>(null);
  const [appliedMsgId, setAppliedMsgId] = useState<string | null>(null);
  const [captureNote, setCaptureNote] = useState<string | null>(null);
  const [serviceStatus, setServiceStatus] = useState<{
    checked: boolean;
    configured: boolean;
    reachable: boolean;
  }>({ checked: false, configured: true, reachable: true });

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const handledPendingIdRef = useRef<string | null>(null);
  const sendRef = useRef<
    (overridePrompt?: string, contextOverride?: Partial<TutorContext>) => Promise<void>
  >(async () => {});

  const contextLabel = useMemo(() => getContextBadgeLabel(context), [context]);
  const quickActions = useMemo(() => getQuickActionsForView(context.appView), [context.appView]);

  const close_button = useRef<HTMLButtonElement>(null);
  const offline = serviceStatus.checked && !serviceStatus.configured;
  const guide = context.appView === 'history' && offline;
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    close_button.current?.focus({ preventScroll: true });
    return () => {
      if (document.activeElement !== document.body) return;
      const trigger = previous instanceof HTMLElement && previous.isConnected && previous !== document.body
        ? previous
        : document.querySelector<HTMLElement>('.tutor-link');
      trigger?.focus({ preventScroll: true });
    };
  }, [open]);

  // Check server-side Gemini availability once drawer opens
  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    void checkTutorStatus(ctrl.signal).then((st) => {
      if (!ctrl.signal.aborted) {
        setServiceStatus({
          checked: true,
          configured: st.configured,
          reachable: st.reachable,
        });
      }
    });
    return () => ctrl.abort();
  }, [open]);

  // Keep latest streamed lines visible
  useEffect(() => {
    if (!open || !messages.length) return;
    scrollEndRef.current?.scrollIntoView({ behavior: ecoMode || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'end' });
  }, [messages, open, ecoMode]);

  // Cleanly abort in-flight request if unmounted
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Automatically trigger contextual explanation when opened from a text selection ("Preguntar a Bibi.AI")
  useEffect(() => {
    if (!open || !pendingRequest) return;
    if (handledPendingIdRef.current === pendingRequest.id) return;
    handledPendingIdRef.current = pendingRequest.id;
    onConsumePendingRequest?.();
    if (abortRef.current) stopStreaming();
    void sendRef.current(pendingRequest.userPrompt, pendingRequest.contextOverride);
  }, [open, pendingRequest, onConsumePendingRequest]);

  const stopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setMessages((prev) =>
      prev.filter(m => !m.streaming || m.text.trim()).map(m => m.streaming ? { ...m, streaming: false } : m)
    );
  };

  const handleSend = async (
    overridePrompt?: string,
    contextOverride?: Partial<TutorContext>
  ) => {
    const textToSend = (overridePrompt ?? input).trim();
    if (!textToSend || (streaming && !contextOverride)) return;

    const imageSnap = contextOverride ? null : attachedImage;
    const userMsgId = `u-${Date.now()}`;
    const assistantMsgId = `a-${Date.now() + 1}`;

    const userMsg: TutorChatMessage = {
      id: userMsgId,
      role: 'user',
      text: textToSend,
      imagePreviewUrl: imageSnap?.previewUrl,
    };
    const pendingAssistant: TutorChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      text: '',
      rawText: '',
      streaming: true,
    };

    const historySnapshot = [...messages];
    setMessages((prev) => [...prev, userMsg, pendingAssistant]);
    if (!overridePrompt) setInput('');
    if (!contextOverride) setAttachedImage(null);
    setCaptureNote(null);
    setStreaming(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    const mergedContext: TutorContext = {
      ...context,
      ...(contextOverride ?? {}),
      ...(imageSnap
        ? {
            optionalImageBase64: imageSnap.base64,
            optionalImageMimeType: imageSnap.mimeType,
          }
        : {}),
    };

    const result = await streamTutorReply({
      history: historySnapshot,
      userMessage: textToSend,
      context: mergedContext,
      signal: ctrl.signal,
      onChunk: (accumulatedRaw) => {
        if (abortRef.current !== ctrl) return;
        const parsed =
          mergedContext.appView === 'lab3d'
            ? parse3DParamSuggestion(accumulatedRaw, mergedContext.paramSpecs)
            : { cleanText: accumulatedRaw, suggestion: null };
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text: parsed.cleanText,
                  rawText: accumulatedRaw,
                  suggestion: parsed.suggestion,
                  streaming: true,
                }
              : m
          )
        );
      },
    });

    if (abortRef.current !== ctrl) return;
    abortRef.current = null;
    setStreaming(false);

    if (result.ok) {
      const parsed =
        mergedContext.appView === 'lab3d'
          ? parse3DParamSuggestion(result.text, mergedContext.paramSpecs)
          : { cleanText: result.text, suggestion: null };
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                text: parsed.cleanText || result.text,
                rawText: result.text,
                suggestion: parsed.suggestion,
                streaming: false,
                error: false,
              }
            : m
        )
      );
    } else if (result.code === 'ABORTED') {
      setMessages((prev) =>
        prev
          .map((m) => (m.id === assistantMsgId ? { ...m, streaming: false } : m))
          .filter((m) => !(m.id === assistantMsgId && m.text.trim().length === 0))
      );
    } else {
      if (result.code === 'MISSING_API_KEY') {
        setServiceStatus({ checked: true, configured: false, reachable: true });
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                text: result.error,
                streaming: false,
                error: true,
              }
            : m
        )
      );
    }
  };

  sendRef.current = handleSend;

  if (!open) return null;

  const handleUploadFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setCaptureNote('Selecciona una imagen PNG, JPG o WEBP de tu cuaderno.');
      return;
    }
    if (file.size > 4.5 * 1024 * 1024) {
      setCaptureNote('La imagen es demasiado pesada (máximo 4.5 MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) return;
      const base64 = dataUrl.slice(commaIdx + 1);
      setAttachedImage({
        base64,
        mimeType: file.type || 'image/png',
        previewUrl: dataUrl,
        label: file.name,
      });
      setCaptureNote(null);
      inputRef.current?.focus();
    };
    reader.readAsDataURL(file);
  };

  const handleCaptureView = async () => {
    if (!onCaptureCanvas || streaming) return;
    setCaptureNote(null);
    const snap = await onCaptureCanvas();
    if (snap) {
      setAttachedImage(snap);
      inputRef.current?.focus();
    } else {
      setCaptureNote('No hay un lienzo dibujado en esta vista; puedes subir una foto de tu cuaderno.');
    }
  };

  const handleApplySuggestion = (msgId: string, suggestion: TutorParamSuggestion) => {
    if (!onApply3DParams) return;
    onApply3DParams(suggestion.params);
    setAppliedMsgId(msgId);
    window.setTimeout(() => {
      setAppliedMsgId((cur) => (cur === msgId ? null : cur));
    }, 2200);
  };

  const handleComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  return (
    <aside
      role="complementary"
      aria-label="Tutor de Cuaderno Socrático"
      data-testid="tutor-drawer"
      className={`absolute top-0 right-0 bottom-0 z-[26] w-full max-w-[430px] crayon-surface crayon-ink-drawer flex flex-col ${
        ecoMode ? 'eco-mode' : ''
      }`}
    >
      {context.appView === 'history' && <h1 className="sr-only">{contextLabel}</h1>}
      <div className="px-5 pt-4 pb-3 flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles size={21} className="text-[var(--ui-accent)]" />
            <h2 className="font-display crayon-ink text-[22px] leading-none text-[var(--text-primary)]">
              {guide ? 'Guía de lectura' : 'Bibi · Tutor IA'}
            </h2>
          </div>

          <div
            data-testid="tutor-context-label"
            className="text-[13.5px] font-hand text-[var(--ui-accent)] truncate"
            title={contextLabel}
          >
            {contextLabel}
          </div>

          {context.bktMastery && (
            <div className="text-[12px] font-mono-math text-[var(--text-muted)] truncate">
              {context.bktMastery}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                stopStreaming();
                setMessages([]);
                setAttachedImage(null);
                setCaptureNote(null);
              }}
              aria-label="Nueva conversación con el tutor"
              title="Limpiar conversación"
              className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
            >
              <CrayonReset size={16} />
            </button>
          )}
          <button
            type="button"
            ref={close_button}
            data-testid="tutor-close-btn"
            onClick={() => {
              stopStreaming();
              onClose();
            }}
            aria-label="Cerrar Tutor IA"
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            <CrayonClose size={18} />
          </button>
        </div>
      </div>

      <RoughDivider theme={theme} seed={149} />

      {guide ? (
        <section className="local-guide notebook-scroll" key={context.sceneTitle}>
          <div className="guide-label"><BookOpen size={20}/> Para observar</div>
          <p>{context.history_lead}</p>
          <div className="study-question">
            <h3>{context.history_question}</h3>
            <details>
              <summary><Lightbulb size={19}/> Ver una pista</summary>
              <p>{context.history_hint}</p>
            </details>
          </div>
          <p role="status" data-testid="tutor-unconfigured-note">
            El chat con IA no está disponible. Puedes seguir explorando las preguntas y pistas de las 20 épocas.
          </p>
          <button className="sketch-btn" onClick={onClose}>Volver a la historia</button>
        </section>
      ) : <>

      <div className="px-5 py-2.5 space-y-1.5" data-testid="tutor-quick-actions">
        <div className="text-[12.5px] font-hand text-[var(--text-muted)]">
          Prueba con una pregunta
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          {quickActions.map((act, idx) => (
            <button
              key={act.id}
              type="button"
              data-testid={`tutor-quick-${act.id}`}
              disabled={streaming}
              onClick={() => void handleSend(act.prompt)}
              className="group relative text-left py-0.5 text-[14px] font-hand text-[var(--text-secondary)] hover:text-[var(--ui-accent)] disabled:opacity-50 cursor-pointer transition-colors"
            >
              <span>{act.label}</span>
              <span
                aria-hidden="true"
                className="block opacity-45 group-hover:opacity-100 transition-opacity"
              >
                <RoughUnderline
                  crayon={idx === 0 ? 'cobalt' : idx === 1 ? 'sage' : 'ochre'}
                  theme={theme}
                  seed={161 + idx * 17}
                />
              </span>
            </button>
          ))}
        </div>
      </div>

      <RoughDivider theme={theme} seed={173} />

      {/* Conversation Thread */}
      <div
        role="log" aria-label="Conversación"
        data-testid="tutor-messages"
        className="flex-1 min-h-0 overflow-y-auto notebook-scroll px-5 py-4 space-y-5"
      >
        {messages.length === 0 ? (
          <div className="space-y-4 pt-1">
            <div className="border-l-2 border-dashed border-[var(--ui-accent)]/60 pl-3.5 space-y-2">
              <p className="font-display text-[18px] text-[var(--text-primary)] leading-snug">
                {context.history_question ?? '¿Qué quieres entender mejor?'}
              </p>
              <p className="text-[14.5px] text-[var(--text-secondary)] leading-relaxed">
                {context.history_lead ?? 'Pide una pista, comparte un boceto de tu cuaderno o cuéntame dónde te atascaste.'}
              </p>
              {context.appView === 'lab3d' && (
                <p className="text-[13.5px] font-hand text-[var(--text-muted)]">
                  En el Lab 3D también puedo proponerte parámetros para probar directamente sobre la
                  figura.
                </p>
              )}
              {context.appView === 'module' && context.pythonCode && (
                <p className="text-[13.5px] font-hand text-[var(--text-muted)]">
                  Leo tu código Python y su última salida para darte pistas sobre el experimento.
                </p>
              )}
            </div>

            {serviceStatus.checked && !serviceStatus.configured && (
              <div
                data-testid="tutor-unconfigured-note"
                className="border-l-2 border-dashed border-[var(--ui-warning)] pl-3.5 py-1 space-y-1 text-[14px] text-[var(--text-secondary)]"
              >
                <p className="font-display text-[16px] text-[var(--ui-warning)]">
                  Falta configurar GEMINI_API_KEY
                </p>
                <p className="leading-snug">
                  El cuaderno funciona al 100%, pero para conversar en vivo con el tutor agrega la
                  variable <code className="font-mono-math text-[12.5px]">GEMINI_API_KEY</code> en
                  el entorno del servidor.
                </p>
              </div>
            )}
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="pl-6 space-y-1.5 text-right">
                  <div className="text-[12px] font-hand text-[var(--text-muted)]">Tú</div>
                  {msg.imagePreviewUrl && (
                    <div className="inline-block border border-dashed border-[var(--hairline-strong)] p-1 bg-[var(--bg-paper)]">
                      <img
                        src={msg.imagePreviewUrl}
                        alt="Imagen adjunta del cuaderno"
                        className="max-h-[120px] max-w-[200px] object-contain block"
                      />
                    </div>
                  )}
                  <p className="text-[14.5px] leading-snug text-[var(--text-primary)] whitespace-pre-wrap">
                    {msg.text}
                  </p>
                </div>
              );
            }

            const isApplied = appliedMsgId === msg.id;

            return (
              <div
                key={msg.id}
                data-testid={msg.error ? 'tutor-error-msg' : 'tutor-assistant-msg'}
                className={`border-l-2 border-dashed pl-3.5 space-y-2.5 ${
                  msg.error
                    ? 'border-[var(--ui-warning)]'
                    : 'border-[var(--ui-accent)]/65'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[12.5px] font-hand text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <CrayonPencil size={13} className="text-[var(--ui-accent)]" />
                    <span>{msg.error ? 'Nota del cuaderno' : 'Tutor Socrático'}</span>
                  </span>
                  {msg.streaming && (
                    <span className="text-[var(--ui-accent)]">escribiendo…</span>
                  )}
                </div>

                {msg.text ? (
                  <TutorRichMessage text={msg.text} />
                ) : (
                  <p className="text-[14px] font-hand text-[var(--text-muted)]">
                    Pensando una pista…
                  </p>
                )}

                {context.appView === 'lab3d' &&
                  msg.suggestion &&
                  !msg.streaming &&
                  onApply3DParams && (
                    <div
                      data-testid="tutor-3d-suggestion"
                      className="pt-2 border-t border-dashed border-[var(--hairline-strong)] space-y-2"
                    >
                      {msg.suggestion.reason && (
                        <p className="text-[13.5px] font-hand text-[var(--text-secondary)]">
                          {msg.suggestion.reason}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-math text-[12px] text-[var(--text-muted)]">
                        {Object.entries(msg.suggestion.params).map(([k, v]) => (
                          <span key={k}>
                            {k} = <strong className="text-[var(--text-primary)]">{v}</strong>
                          </span>
                        ))}
                      </div>
                      <CrayonButton
                        crayon={isApplied ? 'sage' : 'cobalt'}
                        theme={theme}
                        dataTestId="tutor-apply-3d-btn"
                        className="text-[14.5px] py-1.5 px-3"
                        onClick={() => handleApplySuggestion(msg.id, msg.suggestion!)}
                      >
                        {isApplied ? (
                          <>
                            <CrayonCheck size={14} /> Aplicado en 3D
                          </>
                        ) : (
                          <>
                            <CrayonOrbit size={14} /> Probar en el Lab 3D
                          </>
                        )}
                      </CrayonButton>
                    </div>
                  )}
              </div>
            );
          })
        )}
        <div ref={scrollEndRef} />
      </div>

      <RoughDivider theme={theme} seed={191} />

      {/* Composer Footer */}
      <div className="px-5 py-3 space-y-2.5">
        {attachedImage && (
          <div
            data-testid="tutor-image-preview"
            className="flex items-center justify-between gap-2.5 py-1.5 px-2 border border-dashed border-[var(--hairline-strong)]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={attachedImage.previewUrl}
                alt="Vista previa adjunta"
                className="w-10 h-10 object-cover border border-[var(--hairline)] shrink-0"
              />
              <span className="text-[13px] font-hand text-[var(--text-secondary)] truncate">
                {attachedImage.label}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAttachedImage(null)}
              aria-label="Quitar imagen adjunta"
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
            >
              <CrayonClose size={14} />
            </button>
          </div>
        )}

        {captureNote && (
          <p className="text-[13px] font-hand text-[var(--ui-warning)] leading-snug">
            {captureNote}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 text-[13.5px] font-hand text-[var(--text-secondary)]">
          <div className="flex items-center gap-3.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadFile}
              className="hidden"
              data-testid="tutor-file-input"
            />
            <button
              type="button"
              data-testid="tutor-upload-btn"
              disabled={streaming}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 hover:text-[var(--ui-accent)] disabled:opacity-50 cursor-pointer transition-colors"
            >
              <CrayonUpload size={14} />
              <span>Subir cuaderno</span>
            </button>

            {onCaptureCanvas && (
              <button
                type="button"
                data-testid="tutor-capture-btn"
                disabled={streaming}
                onClick={() => void handleCaptureView()}
                className="inline-flex items-center gap-1.5 hover:text-[var(--ui-accent)] disabled:opacity-50 cursor-pointer transition-colors"
              >
                <Camera size={14} strokeWidth={1.9} />
                <span>Capturar lienzo</span>
              </button>
            )}
          </div>

          {streaming && (
            <button
              type="button"
              onClick={stopStreaming}
              className="text-[13px] font-hand text-[var(--ui-warning)] hover:underline cursor-pointer"
            >
              Detener
            </button>
          )}
        </div>

        <div className="flex items-end gap-2.5">
          <textarea
            ref={inputRef}
            data-testid="tutor-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleComposerKeyDown}
            rows={2}
            placeholder="Escribe tu pregunta…"
            aria-label="Pregunta para el Tutor de Cuaderno"
            className="flex-1 min-w-0 resize-none bg-transparent border-b-2 border-dashed border-[var(--hairline-strong)] focus:border-[var(--ui-accent)] py-1.5 px-1 text-[15px] leading-snug text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-colors"
          />
          <CrayonButton
            crayon="cobalt"
            theme={theme}
            dataTestId="tutor-send-btn"
            className="text-[15px] py-1.5 px-3.5 shrink-0"
            disabled={streaming || !input.trim()}
            onClick={() => void handleSend()}
          >
            Enviar
          </CrayonButton>
        </div>
      </div>
      </>}
    </aside>
  );
}
