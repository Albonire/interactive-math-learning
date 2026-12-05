/**
 * Main-thread side of the Python lab. One shared worker; each run has an id and explicit
 * cancel/timeout support so switching modules or hitting a slow CDN download never leaves
 * the UI stuck or an orphaned Promise hanging.
 */
import { RUN_TIMEOUT_MS } from './pythonOutput';

export const LOAD_TIMEOUT_MS = 25_000;

export type RunStatus = 'loading' | 'running';

export type RunResult =
  | { ok: true; stdout: string; stderr: string; ms: number }
  | {
      ok: false;
      kind: 'python' | 'network' | 'timeout' | 'cancelled';
      stdout: string;
      stderr: string;
      error: string;
      ms: number;
    };

let worker: Worker | null = null;
let nextId = 1;
let warm = false;
let activeCancel: (() => void) | null = null;

function getWorker(): Worker {
  if (!worker) worker = new Worker(new URL('./pyodide.worker.ts', import.meta.url));
  return worker;
}

/** True once Pyodide has loaded in the current worker (the next run starts fast). */
export function isPythonWarm(): boolean {
  return warm;
}

/**
 * Cancels any in-flight Python execution (terminating the worker if it is busy)
 * so switching modules or pressing Cancel never queues behind an infinite loop.
 */
export function cancelPythonRun(): void {
  activeCancel?.();
}

export function runPython(
  code: string,
  onStatus: (s: RunStatus) => void,
  timeoutMs = RUN_TIMEOUT_MS,
  loadTimeoutMs = LOAD_TIMEOUT_MS
): Promise<RunResult> {
  // Abort any previous in-flight run cleanly before starting a new one.
  if (activeCancel) {
    activeCancel();
  }

  const w = getWorker();
  const id = nextId++;

  return new Promise<RunResult>((resolve) => {
    let runTimer = 0;
    let loadTimer = 0;
    let settled = false;
    let lastStdout = '';

    const finish = (res: RunResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (activeCancel === cancelThis) activeCancel = null;
      resolve(res);
    };

    const killWorker = () => {
      w.terminate();
      if (worker === w) worker = null;
      warm = false;
    };

    const cancelThis = () => {
      killWorker();
      finish({
        ok: false,
        kind: 'cancelled',
        stdout: lastStdout,
        stderr: '',
        error: 'Ejecución cancelada.',
        ms: 0,
      });
    };
    activeCancel = cancelThis;

    // Guard the CDN load phase so a stalled proxy/network never hangs forever.
    if (!warm) {
      loadTimer = window.setTimeout(() => {
        killWorker();
        finish({
          ok: false,
          kind: 'network',
          stdout: '',
          stderr: '',
          error: `La descarga de Python tardó más de ${Math.round(loadTimeoutMs / 1000)} s. Revisa tu conexión e inténtalo de nuevo.`,
          ms: loadTimeoutMs,
        });
      }, loadTimeoutMs);
    }

    const armRunTimeout = () => {
      window.clearTimeout(loadTimer);
      loadTimer = 0;
      runTimer = window.setTimeout(() => {
        killWorker();
        finish({
          ok: false,
          kind: 'timeout',
          stdout: lastStdout,
          stderr: '',
          error: `Se detuvo tras ${Math.round(timeoutMs / 1000)} s: ¿un bucle que no termina?`,
          ms: timeoutMs,
        });
      }, timeoutMs);
    };

    const onMessage = (e: MessageEvent) => {
      const data = e.data as {
        id: number;
        type: string;
        status?: RunStatus;
        stdout?: string;
      } & Partial<RunResult>;
      if (data.id !== id) return;
      if (data.type === 'partial' && typeof data.stdout === 'string') {
        lastStdout = data.stdout;
        return;
      }
      if (data.type === 'status' && data.status) {
        onStatus(data.status);
        if (data.status === 'running') {
          warm = true;
          armRunTimeout();
        }
        return;
      }
      if (data.type === 'result') {
        finish(data as unknown as RunResult);
      }
    };

    const onError = (e: ErrorEvent) => {
      killWorker();
      finish({
        ok: false,
        kind: 'network',
        stdout: lastStdout,
        stderr: '',
        error: e.message || 'El entorno de Python no pudo iniciarse.',
        ms: 0,
      });
    };

    function cleanup() {
      window.clearTimeout(runTimer);
      window.clearTimeout(loadTimer);
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
    }

    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);
    w.postMessage({ id, code });
  });
}
