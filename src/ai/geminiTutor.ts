import type { StudyModuleId } from '../core/studyPlanTypes';
import type { SceneId } from '../core/types';

export const TUTOR_MODEL = 'gemini-2.5-flash';

export type TutorAppView = 'module' | 'lab3d' | 'history';

export interface TutorParamSpec {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
}

export interface TutorContext {
  appView: TutorAppView;
  moduleId?: StudyModuleId;
  moduleTitle?: string;
  moduleGoal?: string;
  sceneId?: SceneId;
  sceneTitle?: string;
  paramValues?: Record<string, number>;
  paramSpecs?: TutorParamSpec[];
  pythonCode?: string;
  pythonOutput?: string;
  bktMastery?: string;
  selectedText?: string;
  selectedSection?: string;
  surroundingText?: string;
  pageContext?: string;
  history_lead?: string;
  history_question?: string;
  history_hint?: string;
  optionalImageBase64?: string;
  optionalImageMimeType?: string;
}

export interface TutorParamSuggestion {
  params: Record<string, number>;
  reason?: string;
}

export interface TutorChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  rawText?: string;
  suggestion?: TutorParamSuggestion | null;
  imagePreviewUrl?: string;
  error?: boolean;
  streaming?: boolean;
}

export interface TutorQuickAction {
  id: string;
  label: string;
  prompt: string;
}

export interface TutorStatusResponse {
  configured: boolean;
  model: string;
  reachable: boolean;
}

export type MathSegment =
  | { kind: 'text'; value: string }
  | { kind: 'inline-math'; value: string }
  | { kind: 'block-math'; value: string }
  | { kind: 'inline-code'; value: string }
  | { kind: 'code-block'; value: string; lang?: string };

const QUICK_ACTIONS_BY_VIEW: Record<TutorAppView, TutorQuickAction[]> = {
  module: [
    {
      id: 'mod-analogy',
      label: 'Explícame con una analogía',
      prompt: 'Explícame la idea central de este módulo con una analogía clara de Ingeniería de Sistemas o IA, y ciérrala con una pregunta corta para comprobar si la entendí.',
    },
    {
      id: 'mod-python',
      label: 'Revisar mi código Python',
      prompt: 'Revisa mi código Python actual y su salida. Dime qué está funcionando bien y dame una pista socrática sobre qué experimento o ajuste probar a continuación.',
    },
    {
      id: 'mod-challenge',
      label: 'Dame un micro-reto',
      prompt: 'Propónme un micro-reto breve y concreto sobre este módulo que pueda pensar en 1 minuto, sin darme todavía la respuesta completa.',
    },
  ],
  lab3d: [
    {
      id: 'lab-params',
      label: '¿Qué pasa con estos parámetros?',
      prompt: 'Analiza los valores actuales de mis parámetros en esta escena 3D y explícame geométricamente qué está ocurriendo.',
    },
    {
      id: 'lab-move',
      label: '¿Qué debo mover para entenderlo?',
      prompt: 'Dime qué parámetro específico conviene mover primero y qué patrón visual debo observar en la figura 3D para captar la intuición matemática.',
    },
    {
      id: 'lab-experiment',
      label: 'Proponer un experimento 3D',
      prompt: 'Propón un experimento 3D concreto con valores recomendados para los parámetros de esta escena para revelar un caso límite o propiedad clave, e incluye el bloque JSON sugerido.',
    },
  ],
  history: [
    {
      id: 'hist-csml',
      label: '¿Cómo lo usamos hoy?',
      prompt: 'Muéstrame un ejemplo de cómo se usa hoy la idea matemática de esta época en la computación.',
    },
    {
      id: 'hist-core',
      label: 'Explícame la idea matemática central',
      prompt: 'Explícame la idea matemática de esta época con un ejemplo sencillo basado en la escena.',
    },
    {
      id: 'hist-fact',
      label: '¿Qué sigue en debate?',
      prompt: '¿Qué sabemos con certeza de esta época y qué sigue en debate?',
    },
  ],
};

export function getQuickActionsForView(appView: TutorAppView): TutorQuickAction[] {
  return QUICK_ACTIONS_BY_VIEW[appView] ?? QUICK_ACTIONS_BY_VIEW.module;
}

export function getContextBadgeLabel(ctx: TutorContext): string {
  if (ctx.appView === 'lab3d') {
    return ctx.sceneTitle ? `Lab 3D · ${ctx.sceneTitle}` : 'Lab 3D · Escena interactiva';
  }
  if (ctx.appView === 'history') {
    return 'Historia · ' + (ctx.sceneTitle || 'Tiempo matemático');
  }
  if (ctx.moduleId && ctx.moduleTitle) {
    return `${ctx.moduleId} · ${ctx.moduleTitle}`;
  }
  if (ctx.moduleId) {
    return `${ctx.moduleId} · Módulo activo`;
  }
  return 'Cuaderno BIBIFOLD';
}

export function buildTutorSystemInstruction(ctx: TutorContext): string {
  const lines: string[] = [
    'Eres Bibi.AI, el Tutor de Cuaderno Socrático nativo de BIBIFOLD, un laboratorio visual de matemáticas para Ingeniería de Sistemas y Machine Learning.',
    'Responde siempre en español claro, cercano, preciso y conciso (idealmente 2 a 4 párrafos cortos o una lista breve).',
    'Estilo socrático: guía primero con intuición geométrica, pistas concretas y una pregunta breve que invite a pensar antes de revelar la solución completa, salvo que el estudiante pida explícitamente la respuesta final.',
    'Conecta los conceptos con computación, algoritmos, álgebra numérica o Machine Learning cuando aporte claridad.',
    'Notación matemática: usa delimitadores LaTeX estándar `$...$` para fórmulas en línea y `$$...$$` para ecuaciones en bloque. Nunca uses `\\(...\\)` ni `\\[...\\]`.',
    'Si el estudiante seleccionó un fragmento de texto o fórmula en la página, explica exactamente qué significa ese fragmento dentro del contexto del módulo y de la página completa, y cierra con una pregunta breve de comprobación.',
    'Si el estudiante adjunta una imagen (cuaderno manuscrito, trazo libre o captura del lienzo 3D), describe brevemente lo que observas y corrige o guía paso a paso a partir de esa evidencia visual.',
  ];

  if (ctx.appView === 'history') {
    lines.push('Céntrate en la época activa del viaje. Distingue las pruebas históricas de las hipótesis y de los detalles imaginados de la ilustración. Usa un ejemplo de la escena al explicar las matemáticas.');
  }
  if (ctx.appView === 'lab3d') {
    const paramGuide =
      ctx.paramSpecs && ctx.paramSpecs.length > 0
        ? ctx.paramSpecs
            .map((p) => `- \`${p.id}\` (${p.label}): rango [${p.min}, ${p.max}], paso ${p.step}`)
            .join('\n')
        : '- Usa únicamente los identificadores de parámetros presentes en el contexto.';

    lines.push(
      'Modo Lab 3D activo: cuando tenga sentido proponer un experimento o ajuste concreto en la escena 3D, agrega al final de tu respuesta un único bloque JSON válido con este formato exacto:',
      '```json\n{\n  "params": { "<paramId>": 0.5 },\n  "reason": "Breve motivo del experimento en una frase"\n}\n```',
      'Parámetros válidos para la escena actual:',
      paramGuide,
      'Incluye solo claves válidas dentro de sus rangos numéricos. No menciones el bloque JSON en tu prosa.'
    );
  }

  return lines.join('\n');
}

export function buildTutorUserPrompt(userMessage: string, ctx: TutorContext): string {
  const parts: string[] = [];
  parts.push('[Contexto actual del cuaderno BIBIFOLD]');
  parts.push(`- Vista activa: ${ctx.appView}`);

  if (ctx.moduleId || ctx.moduleTitle) {
    parts.push(`- Módulo: ${[ctx.moduleId, ctx.moduleTitle].filter(Boolean).join(' — ')}`);
  }
  if (ctx.moduleGoal) {
    parts.push(`- Objetivo del módulo: ${ctx.moduleGoal}`);
  }
  if (ctx.appView === 'lab3d' && (ctx.sceneId || ctx.sceneTitle)) {
    parts.push(`- Escena 3D: ${[ctx.sceneId, ctx.sceneTitle].filter(Boolean).join(' — ')}`);
  }
  if (ctx.appView === 'lab3d' && ctx.paramValues && Object.keys(ctx.paramValues).length > 0) {
    const formattedParams = Object.entries(ctx.paramValues)
      .map(([k, v]) => `${k}=${Number.isFinite(v) ? Number(v.toFixed(3)) : v}`)
      .join(', ');
    parts.push(`- Parámetros 3D actuales: ${formattedParams}`);
  }
  if (ctx.bktMastery) {
    parts.push(`- Nivel de dominio BKT: ${ctx.bktMastery}`);
  }
  if (ctx.pythonCode && ctx.pythonCode.trim().length > 0) {
    const trimmedCode = ctx.pythonCode.trim().slice(0, 2200);
    parts.push(`- Código Python en el laboratorio:\n\`\`\`python\n${trimmedCode}\n\`\`\``);
  }
  if (ctx.pythonOutput && ctx.pythonOutput.trim().length > 0) {
    const trimmedOut = ctx.pythonOutput.trim().slice(0, 1200);
    parts.push(`- Salida reciente de Python:\n\`\`\`\n${trimmedOut}\n\`\`\``);
  }
  if (ctx.selectedText && ctx.selectedText.trim().length > 0) {
    parts.push(`- Texto seleccionado por el estudiante: «${ctx.selectedText.trim().slice(0, 480)}»`);
    if (ctx.selectedSection) {
      parts.push(`- Sección donde fue seleccionado: ${ctx.selectedSection}`);
    }
    if (ctx.surroundingText && ctx.surroundingText.trim().length > 0) {
      parts.push(`- Párrafo/bloque inmediato: ${ctx.surroundingText.trim().slice(0, 520)}`);
    }
  }
  if (ctx.pageContext && ctx.pageContext.trim().length > 0) {
    parts.push(`- ${ctx.appView === 'history' ? 'Época e ilustración actuales' : 'Contexto extraído de toda la página del módulo'}:\n${ctx.pageContext.trim().slice(0, 3200)}`);
  }
  if (ctx.history_question) parts.push(`- Reto de la época: ${ctx.history_question}`);
  if (ctx.optionalImageBase64) {
    parts.push('- Adjunto visual: el estudiante incluyó una imagen del cuaderno o captura del lienzo.');
  }

  parts.push('');
  parts.push(`[Consulta del estudiante]\n${userMessage.trim()}`);
  return parts.join('\n');
}

function roundToStep(value: number, min: number, max: number, step: number): number {
  const clamped = Math.min(max, Math.max(min, value));
  if (!Number.isFinite(step) || step <= 0) {
    return Number(clamped.toFixed(3));
  }
  const snapped = Math.round((clamped - min) / step) * step + min;
  const bounded = Math.min(max, Math.max(min, snapped));
  return Number(bounded.toFixed(4));
}

/**
 * Extracts and validates an optional 3D parameter suggestion JSON block from a Gemini response.
 * Always fails safely (returns suggestion: null) on malformed, partial, or out-of-schema JSON.
 */
export function parse3DParamSuggestion(
  rawText: string,
  paramSpecs?: TutorParamSpec[]
): { cleanText: string; suggestion: TutorParamSuggestion | null } {
  if (!rawText) {
    return { cleanText: '', suggestion: null };
  }

  // While streaming, hide an unclosed trailing ```json block so raw braces don't flicker in the UI
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let matchedBlock: string | null = null;
  let parsedObj: unknown = null;

  for (const match of rawText.matchAll(fenceRegex)) {
    const candidate = match[1]?.trim();
    if (!candidate || !candidate.startsWith('{')) continue;
    try {
      const data = JSON.parse(candidate);
      if (data && typeof data === 'object' && ('params' in data || Object.values(data).some((v) => typeof v === 'number'))) {
        matchedBlock = match[0];
        parsedObj = data;
      }
    } catch {
      // Ignore malformed JSON fences safely
    }
  }

  let cleanText = rawText;
  if (matchedBlock) {
    cleanText = cleanText.replace(matchedBlock, '').replace(/\n{3,}/g, '\n\n').trim();
  } else {
    // Strip an incomplete trailing ```json fence during live streaming
    cleanText = cleanText.replace(/```json[\s\S]*$/i, '').trimEnd();
  }

  if (!parsedObj || typeof parsedObj !== 'object') {
    return { cleanText, suggestion: null };
  }

  const record = parsedObj as Record<string, unknown>;
  const rawParams =
    record.params && typeof record.params === 'object' && !Array.isArray(record.params)
      ? (record.params as Record<string, unknown>)
      : record;

  const specById = new Map<string, TutorParamSpec>();
  if (paramSpecs) {
    for (const s of paramSpecs) {
      specById.set(s.id, s);
    }
  }

  const validParams: Record<string, number> = {};
  for (const [key, rawVal] of Object.entries(rawParams)) {
    if (key === 'reason') continue;
    const numVal = typeof rawVal === 'number' ? rawVal : typeof rawVal === 'string' && rawVal.trim() !== '' ? Number(rawVal) : NaN;
    if (!Number.isFinite(numVal)) continue;

    if (specById.size > 0) {
      const spec = specById.get(key);
      if (!spec) continue;
      validParams[key] = roundToStep(numVal, spec.min, spec.max, spec.step);
    } else {
      validParams[key] = Number(numVal.toFixed(3));
    }
  }

  if (Object.keys(validParams).length === 0) {
    return { cleanText, suggestion: null };
  }

  const reason = typeof record.reason === 'string' && record.reason.trim().length > 0
    ? record.reason.trim().slice(0, 180)
    : undefined;

  return {
    cleanText,
    suggestion: {
      params: validParams,
      reason,
    },
  };
}

/**
 * Splits assistant response text into plain prose, fenced code blocks, inline code,
 * display math `$$...$$`, and inline math `$...$` for rendering with KaTeX.
 */
export function splitMathSegments(text: string): MathSegment[] {
  if (!text) return [];
  const segments: MathSegment[] = [];

  // First separate fenced code blocks so `$` inside code is never parsed as math
  const codeBlockRe = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;

  const pushProseAndMath = (chunk: string) => {
    if (!chunk) return;
    const tokenRe = /(\$\$[\s\S]+?\$\$|`[^`\n]+`|\$(?!\s)(?:\\.|[^$\n\\])+?(?<!\s)\$)/g;
    let cursor = 0;
    for (const m of chunk.matchAll(tokenRe)) {
      const idx = m.index ?? 0;
      if (idx > cursor) {
        segments.push({ kind: 'text', value: chunk.slice(cursor, idx) });
      }
      const token = m[0];
      if (token.startsWith('$$') && token.endsWith('$$')) {
        const inner = token.slice(2, -2).trim();
        if (inner) segments.push({ kind: 'block-math', value: inner });
      } else if (token.startsWith('`') && token.endsWith('`')) {
        segments.push({ kind: 'inline-code', value: token.slice(1, -1) });
      } else if (token.startsWith('$') && token.endsWith('$')) {
        const inner = token.slice(1, -1).trim();
        // Avoid misinterpreting plain currency like "$5 y $10" when digits start and space follows
        if (inner && !/^\d+(?:[.,]\d+)?\s+/.test(inner)) {
          segments.push({ kind: 'inline-math', value: inner });
        } else {
          segments.push({ kind: 'text', value: token });
        }
      }
      cursor = idx + token.length;
    }
    if (cursor < chunk.length) {
      segments.push({ kind: 'text', value: chunk.slice(cursor) });
    }
  };

  for (const m of text.matchAll(codeBlockRe)) {
    const idx = m.index ?? 0;
    if (idx > lastIndex) {
      pushProseAndMath(text.slice(lastIndex, idx));
    }
    segments.push({
      kind: 'code-block',
      lang: m[1] || undefined,
      value: (m[2] ?? '').trimEnd(),
    });
    lastIndex = idx + m[0].length;
  }

  if (lastIndex < text.length) {
    pushProseAndMath(text.slice(lastIndex));
  }

  return segments;
}

export async function checkTutorStatus(signal?: AbortSignal): Promise<TutorStatusResponse> {
  try {
    const res = await fetch('/api/tutor/status', { signal });
    if (!res.ok) {
      return { configured: false, model: TUTOR_MODEL, reachable: false };
    }
    const data = (await res.json()) as { configured?: boolean; model?: string };
    return {
      configured: Boolean(data.configured),
      model: typeof data.model === 'string' ? data.model : TUTOR_MODEL,
      reachable: true,
    };
  } catch {
    return { configured: false, model: TUTOR_MODEL, reachable: false };
  }
}

export interface StreamTutorReplyParams {
  history: TutorChatMessage[];
  userMessage: string;
  context: TutorContext;
  signal?: AbortSignal;
  onChunk: (accumulatedRawText: string) => void;
}

export type StreamTutorReplyResult =
  | { ok: true; text: string }
  | { ok: false; code: string; error: string };

export async function streamTutorReply({
  history,
  userMessage,
  context,
  signal,
  onChunk,
}: StreamTutorReplyParams): Promise<StreamTutorReplyResult> {
  const systemInstruction = buildTutorSystemInstruction(context);
  const prompt = buildTutorUserPrompt(userMessage, context);

  const wireHistory = history
    .filter((m) => !m.error && !m.streaming && m.text.trim().length > 0)
    .slice(-10)
    .map((m) => ({
      role: m.role === 'user' ? ('user' as const) : ('model' as const),
      text: m.rawText ?? m.text,
    }));

  const payload: Record<string, unknown> = {
    systemInstruction,
    prompt,
    history: wireHistory,
  };

  if (context.optionalImageBase64) {
    payload.image = {
      mimeType: context.optionalImageMimeType || 'image/png',
      base64: context.optionalImageBase64,
    };
  }

  let res: Response;
  try {
    res = await fetch('/api/tutor/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, code: 'ABORTED', error: 'Consulta detenida.' };
    }
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error: 'No se pudo conectar con el servicio del Tutor IA. Verifica que el servidor local esté activo.',
    };
  }

  if (!res.ok) {
    try {
      const errData = (await res.json()) as { code?: string; error?: string };
      return {
        ok: false,
        code: errData.code || `HTTP_${res.status}`,
        error:
          errData.error ||
          'El Tutor IA no pudo responder en este momento. Intenta de nuevo en unos segundos.',
      };
    } catch {
      return {
        ok: false,
        code: `HTTP_${res.status}`,
        error: 'El Tutor IA no está disponible en este momento.',
      };
    }
  }

  if (!res.body) {
    return {
      ok: false,
      code: 'EMPTY_STREAM',
      error: 'La respuesta del tutor llegó vacía.',
    };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let sepIndex = buffer.indexOf('\n\n');
      while (sepIndex !== -1) {
        const rawEvent = buffer.slice(0, sepIndex);
        buffer = buffer.slice(sepIndex + 2);
        sepIndex = buffer.indexOf('\n\n');

        const dataLines = rawEvent
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trim());

        if (dataLines.length === 0) continue;
        const jsonStr = dataLines.join('\n');
        try {
          const parsed = JSON.parse(jsonStr) as {
            text?: string;
            done?: boolean;
            error?: string;
            code?: string;
          };
          if (parsed.error) {
            return {
              ok: false,
              code: parsed.code || 'STREAM_ERROR',
              error: parsed.error,
            };
          }
          if (typeof parsed.text === 'string' && parsed.text.length > 0) {
            accumulated += parsed.text;
            onChunk(accumulated);
          }
          if (parsed.done) {
            return { ok: true, text: accumulated };
          }
        } catch {
          // Ignore malformed SSE frames
        }
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, code: 'ABORTED', error: 'Consulta detenida.' };
    }
    return {
      ok: false,
      code: 'STREAM_INTERRUPTED',
      error: 'Se interrumpió la transmisión de la respuesta. Intenta nuevamente.',
    };
  }

  return accumulated.length > 0
    ? { ok: true, text: accumulated }
    : { ok: false, code: 'EMPTY_RESPONSE', error: 'El tutor no devolvió texto para esta consulta.' };
}
