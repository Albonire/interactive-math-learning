import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TUTOR_MODEL = 'gemini-2.5-flash';
const PORT = Number(process.env.PORT ?? 3000);
const MAX_HISTORY_MESSAGES = 16;
const MAX_IMAGE_BASE64_CHARS = 6_000_000;

interface IncomingHistoryMessage {
  role: 'user' | 'model';
  text: string;
}

interface IncomingTutorRequest {
  systemInstruction?: unknown;
  prompt?: unknown;
  history?: unknown;
  image?: {
    mimeType?: unknown;
    base64?: unknown;
  };
}

function getGeminiApiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY?.trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY') return null;
  return raw;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function classifyGeminiError(err: unknown): { status: number; code: string; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const lower = rawMessage.toLowerCase();

  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message: 'El tutor recibió demasiadas consultas seguidas. Espera unos segundos y vuelve a intentarlo.',
    };
  }
  if (lower.includes('401') || lower.includes('403') || lower.includes('api key') || lower.includes('permission')) {
    return {
      status: 403,
      code: 'AUTH_ERROR',
      message: 'No se pudo autenticar la consulta con Gemini. Verifica la configuración de GEMINI_API_KEY en el entorno.',
    };
  }
  if (lower.includes('404') || lower.includes('not found')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: `El modelo ${TUTOR_MODEL} no está disponible temporalmente para esta cuenta.`,
    };
  }
  if (lower.includes('400') || lower.includes('invalid')) {
    return {
      status: 400,
      code: 'INVALID_REQUEST',
      message: 'La consulta o la imagen adjunta no pudo procesarse. Intenta con un texto más corto o una imagen más ligera.',
    };
  }
  return {
    status: 500,
    code: 'UPSTREAM_ERROR',
    message: 'Ocurrió un problema momentáneo al consultar al tutor. Intenta de nuevo en unos segundos.',
  };
}

function sanitizeHistory(raw: unknown): IncomingHistoryMessage[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: IncomingHistoryMessage[] = [];
  for (const item of raw.slice(-MAX_HISTORY_MESSAGES)) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const text = (item as { text?: unknown }).text;
    if ((role === 'user' || role === 'model') && typeof text === 'string' && text.trim().length > 0) {
      cleaned.push({ role, text: text.slice(0, 6000) });
    }
  }
  return cleaned;
}

function writeSseEvent(res: Response, payload: Record<string, unknown>): void {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/tutor/status', (_req: Request, res: Response) => {
    res.json({
      configured: Boolean(getGeminiApiKey()),
      model: TUTOR_MODEL,
    });
  });

  app.post('/api/tutor/stream', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'El Tutor Socrático todavía no tiene configurada GEMINI_API_KEY en el servidor. Configura la variable de entorno para activar las respuestas en vivo.',
      });
      return;
    }

    const body = (req.body ?? {}) as IncomingTutorRequest;
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const systemInstruction =
      typeof body.systemInstruction === 'string' ? body.systemInstruction.trim().slice(0, 8000) : '';

    if (!prompt) {
      res.status(400).json({
        code: 'EMPTY_PROMPT',
        error: 'Escribe una pregunta o elige una acción rápida antes de enviar.',
      });
      return;
    }

    const history = sanitizeHistory(body.history);
    const currentParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      { text: prompt.slice(0, 14000) },
    ];

    if (body.image && typeof body.image === 'object') {
      const mimeType = typeof body.image.mimeType === 'string' ? body.image.mimeType : '';
      const base64 = typeof body.image.base64 === 'string' ? body.image.base64.trim() : '';
      const validMime = /^image\/(png|jpeg|jpg|webp|gif)$/i.test(mimeType);
      if (validMime && base64.length > 0 && base64.length <= MAX_IMAGE_BASE64_CHARS) {
        currentParts.push({
          inlineData: {
            mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
            data: base64,
          },
        });
      }
    }

    const contents = [
      ...history.map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      })),
      {
        role: 'user' as const,
        parts: currentParts,
      },
    ];

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    try {
      const responseStream = await ai.models.generateContentStream({
        model: TUTOR_MODEL,
        contents,
        config: {
          systemInstruction: systemInstruction || undefined,
          temperature: 0.55,
          thinkingConfig: { thinkingBudget: 0 },
        },
      });

      for await (const chunk of responseStream) {
        if (closed) break;
        const text = chunk.text;
        if (text) {
          writeSseEvent(res, { text });
        }
      }

      if (!closed && !res.writableEnded) {
        writeSseEvent(res, { done: true });
        res.end();
      }
    } catch (err) {
      if (!closed && !res.writableEnded) {
        const info = classifyGeminiError(err);
        writeSseEvent(res, { error: info.message, code: info.code });
        res.end();
      }
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !hmrDisabled,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*path}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[BIBIFOLD] Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
