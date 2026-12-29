export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // A versão completa Node.js continua em server.js. No Worker, as APIs
    // são sinalizadas claramente para não gerar falsos sucessos no painel.
    if (url.pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({
        ok: false,
        error: 'A API completa precisa do runtime Node.js (server.js).'
      }), {
        status: 501,
        headers: { 'content-type': 'application/json; charset=utf-8' }
      });
    }

    return env.ASSETS.fetch(request);
  }
};
