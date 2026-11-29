import { vi } from 'vitest';

export function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

export function stubFetch(
  handler: (url: string, init?: RequestInit) => Response | undefined,
) {
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = handler(String(input), init);
      if (!response) {
        throw new Error(`Requisição inesperada: ${String(input)}`);
      }
      return response;
    },
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
