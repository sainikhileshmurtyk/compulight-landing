/*
 * Cloudflare serves the files in dist/ directly. Only requests that match no file arrive here.
 */
import { handle_contact } from './functions/api/contact.js';

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/contact') {
      if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
      return handle_contact({ request, env });
    }
    return env.ASSETS.fetch(request);
  },
};
