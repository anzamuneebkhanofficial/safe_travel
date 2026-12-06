export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export async function apiRequest(path, options = {}) {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 8000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const signal = options.signal || controller.signal;

  try {
    const res = await fetch(`/api/v1${path}`, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal,
    });

    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      throw new ApiError(
        res.status,
        json?.error?.code || 'REQUEST_FAILED',
        json?.error?.message || 'Request failed. Please try again.',
        json?.error?.fields
      );
    }

    return json.data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err.name === 'AbortError') {
      throw new ApiError(408, 'TIMEOUT', 'Request timed out. Please try again.');
    }
    throw new ApiError(0, 'NETWORK_ERROR', 'Network error. Check your connection.');
  } finally {
    clearTimeout(timer);
  }
}
