import { vi, expect } from "vitest";

/**
 * Dependency-free HTTP mock utilities for vitest.
 *
 * CI runs without live API keys, so no test may hit the real network.
 * These helpers stub the global `fetch` with queued responses and give
 * you back the recorded calls for assertions.
 *
 * Usage:
 *   const http = stubFetch();
 *   http.respondOnce(jsonResponse({ total: 3 }, 200));
 *   await myClient.listPayments();
 *   http.expectCalledWith('https://api.moyasar.com/v1/payments');
 */

export interface RecordedCall {
  url: string;
  init?: RequestInit;
}

export interface FetchStub {
  /** Queue a single Response (FIFO). */
  respondOnce: (res: Response) => void;
  /** Queue a Response factory for dynamic replies. */
  respondWith: (handler: (url: string, init?: RequestInit) => Response | Promise<Response>) => void;
  /** Every call the stubbed fetch received. */
  calls: RecordedCall[];
  /** Assert the stub was called with a URL (string or substring match). */
  expectCalledWith: (url: string) => void;
  /** Assert no real request escaped the stub (queue empty + calls recorded). */
  expectAllAnswered: () => void;
}

/** Build a JSON Response with the right headers. */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

/** Build a plain-text Response (e.g. for error payloads). */
export function textResponse(
  body: string,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(body, {
    status,
    headers: { "content-type": "text/plain", ...headers },
  });
}

/** Build a network-level failure (DNS error, timeout, etc.). */
export function networkError(message = "fetch failed"): TypeError {
  return new TypeError(message);
}

/**
 * Stub global fetch for the current test.
 * Pair with `unstubGlobals: true` (already set in vitest.shared.ts) or call
 * `vi.unstubAllGlobals()` in an afterEach if you override the shared config.
 */
export function stubFetch(): FetchStub {
  const calls: RecordedCall[] = [];
  const queue: Array<
    Response | ((url: string, init?: RequestInit) => Response | Promise<Response>)
  > = [];

  const impl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    const next = queue.shift();
    if (!next) {
      throw new Error(
        `http-mock: no queued response for ${url}. ` +
          "Queue one with respondOnce()/respondWith() so tests never touch the live network.",
      );
    }
    if (typeof next === "function") return next(url, init);
    return next;
  });

  vi.stubGlobal("fetch", impl);

  return {
    calls,
    respondOnce: (res) => queue.push(res),
    respondWith: (handler) => queue.push(handler),
    expectCalledWith: (url) => {
      expect(
        calls.some((c) => c.url.includes(url)),
        `expected fetch to have been called with URL containing ${JSON.stringify(url)}, got: ${JSON.stringify(calls.map((c) => c.url))}`,
      ).toBe(true);
    },
    expectAllAnswered: () => {
      expect(
        queue.length,
        `expected all queued mock responses to be consumed, ${queue.length} left`,
      ).toBe(0);
    },
  };
}
