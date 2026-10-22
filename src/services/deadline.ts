export class RequestTimeoutError extends Error {}
export class RequestCancelledError extends Error {}

// Allow large files on slower connections while keeping every operation bounded.
export const TRANSFER_TIMEOUT_MS = 15 * 60_000;
export const TRANSFER_IDLE_TIMEOUT_MS = 120_000;

/** Bound the entire operation, including response-body reads. */
export async function withDeadline<T>(
  operation: (signal: AbortSignal, reportProgress: () => void) => Promise<T>,
  { signal, timeoutMs = TRANSFER_TIMEOUT_MS, idleTimeoutMs }: {
    signal?: AbortSignal;
    timeoutMs?: number;
    idleTimeoutMs?: number;
  } = {},
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let finished = false;
  let onAbort!: () => void;
  let reportProgress!: () => void;
  const interrupted = new Promise<never>((_, reject) => {
    const timeout = () => {
      reject(new RequestTimeoutError("Transfer timed out. Please try again."));
      controller.abort();
    };
    reportProgress = () => {
      if (finished || controller.signal.aborted || idleTimeoutMs == null) return;
      clearTimeout(idleTimer);
      idleTimer = setTimeout(timeout, idleTimeoutMs);
    };
    onAbort = () => {
      reject(new RequestCancelledError("Transfer cancelled."));
      controller.abort();
    };
    if (signal?.aborted) onAbort();
    else signal?.addEventListener("abort", onAbort, { once: true });
    timer = setTimeout(timeout, timeoutMs);
    reportProgress();
  });
  try {
    return await Promise.race([
      interrupted,
      Promise.resolve().then(() => {
        if (controller.signal.aborted) throw new RequestCancelledError("Transfer cancelled.");
        return operation(controller.signal, reportProgress);
      }),
    ]);
  } finally {
    finished = true;
    clearTimeout(timer);
    clearTimeout(idleTimer);
    signal?.removeEventListener("abort", onAbort);
  }
}

export function isTransferInterrupted(error: unknown): boolean {
  return error instanceof RequestTimeoutError || error instanceof RequestCancelledError;
}
