const API_ORIGIN = process.env.API_ORIGIN || 'http://localhost:5000';

async function proxyRequest(request, { params }) {
  const { path } = await params;
  const url = new URL(request.url);
  const targetUrl = `${API_ORIGIN}/api/v1/${path.join('/')}${url.search}`;

  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  const tripToken = request.headers.get('x-trip-token');
  if (tripToken) headers.set('x-trip-token', tripToken);
  const shareOwnerToken = request.headers.get('x-share-owner-token');
  if (shareOwnerToken) headers.set('x-share-owner-token', shareOwnerToken);
  const cookie = request.headers.get('cookie');
  if (cookie) headers.set('cookie', cookie);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    const hasBody = !['GET', 'HEAD'].includes(request.method);
    const body = hasBody ? await request.text() : undefined;

    const upstream = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
      signal: controller.signal,
    });

    const text = await upstream.text();
    const resHeaders = new Headers({
      'content-type': upstream.headers.get('content-type') || 'application/json',
    });
    const setCookie = upstream.headers.get('set-cookie');
    if (setCookie) resHeaders.set('set-cookie', setCookie);

    return new Response(text, {
      status: upstream.status,
      headers: resHeaders,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: {
          code: 'UPSTREAM_UNREACHABLE',
          message:
            err.name === 'AbortError'
              ? 'Backend API timed out. Please try again.'
              : 'Cannot reach backend API server on port 5000.',
        },
      },
      { status: 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
