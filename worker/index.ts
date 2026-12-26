interface AssetFetcher {
  fetch(request: Request | string): Promise<Response>;
}

interface WorkerEnv {
  ASSETS: AssetFetcher;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const response = await env.ASSETS.fetch(request);

    const headers = new Headers(response.headers);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

    if (url.pathname.startsWith('/workers/')) {
      headers.set('Cache-Control', 'public, max-age=3600');
    } else if (url.pathname.startsWith('/texmf/')) {
      headers.set('Cache-Control', 'public, max-age=3600');
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
