// Runs the gallery as a Cloudflare Worker. The public folder is served by itself; /api/ comes here.
import { onRequest } from './functions/api/[[path]].js';
// Admin PIN. To change it, edit this line on GitHub. It stays on the server; visitors cannot see it.
const ADMIN_PIN = '1707';

export default {
  fetch(request, env, ctx) {
    const p = new URL(request.url).pathname;
    if (!p.startsWith('/api/')) return env.ASSETS.fetch(request);
    return onRequest({ request, env: { ...env, ADMIN_PIN }, params: { path: p.slice(5).split('/') }, waitUntil: q => ctx.waitUntil(q) });
  }
};
