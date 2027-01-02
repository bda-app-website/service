// Prarthana Bhavan Gallery API (Cloudflare Pages Function)
// Needs: R2 binding BUCKET, secret ADMIN_PIN. Optional: MAX_TOTAL_GB (default 9).
const PART = 8 * 1024 * 1024;            // 8 MB pieces
const MAX_FILE = 3 * 1024 ** 3;          // 3 GB for one file
const SESSION_DAYS = 60;
const KINDS = ['Songs and Dance', 'Skits', 'Memory Verse', 'Awards', 'Others'];
const ID = /^[a-z0-9-]{1,60}\/[a-f0-9]{32}$/;
const TYPES = /^(image\/(jpeg|png|webp|gif|heic|heif|avif)|video\/(mp4|quicktime|webm|3gpp|3gpp2|x-matroska|x-m4v|mpeg))$/;
const F = (id, name, kind) => ({ id, name, kind, start: '' });
const DEFAULT_ALBUM = {
  id: 'annual-2026', name: 'Sunday School Annual Programme 2026', date: '2026-12-31', open: true, folders: [
    F('jeevan', 'Jeevan Mera Badal Gaya', KINDS[0]), F('mv-junior', 'Juniors Memory Verse', KINDS[2]), F('armour', 'Armour of God', KINDS[1]),
    F('walk', 'Walk in the Light', KINDS[0]), F('mv-senior', 'Seniors Memory Verse', KINDS[2]), F('elisha', 'Elisha and Servant', KINDS[1]),
    F('talent', "Bible's Got Talent", KINDS[1]), F('youth', 'Youth Skit', KINDS[1]), F('sisters', 'Sisters Skit', KINDS[1]), F('awards', 'Awards', KINDS[3])]
};

const te = new TextEncoder();
const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...h } });
const fail = (status, error) => json({ error }, status);
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const enc = o => b64(te.encode(JSON.stringify(o)));
const dec = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
const rid = () => crypto.randomUUID().replace(/-/g, '');

let cachedSecret;
async function secret(env) {
  if (cachedSecret) return cachedSecret;
  let o = await env.BUCKET.get('cfg/secret');
  if (!o) {
    await env.BUCKET.put('cfg/secret', rid() + rid(), { onlyIf: { etagDoesNotMatch: '*' } }).catch(() => {});
    o = await env.BUCKET.get('cfg/secret');
  }
  return (cachedSecret = await o.text());
}
// Changing the admin PIN signs everyone out.
async function hkey(env) {
  return crypto.subtle.importKey('raw', te.encode([await secret(env), env.ADMIN_PIN].join('|')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
async function sign(env, o) { const p = enc(o); return p + '.' + b64(await crypto.subtle.sign('HMAC', await hkey(env), te.encode(p))); }
async function verify(env, t, kind) {
  try {
    const [p, s] = String(t || '').split('.');
    const sig = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    if (!await crypto.subtle.verify('HMAC', await hkey(env), sig, te.encode(p))) return null;
    const o = dec(p);
    return o.k === kind && o.exp > Date.now() ? o : null;
  } catch { return null; }
}
async function same(a, b) {
  const [x, y] = await Promise.all([a, b].map(v => crypto.subtle.digest('SHA-256', te.encode(String(v)))));
  const p = new Uint8Array(x), q = new Uint8Array(y); let d = 0;
  for (let i = 0; i < p.length; i++) d |= p[i] ^ q[i];
  return d === 0;
}
async function config(env) {
  let o = await env.BUCKET.get('cfg/settings.json');
  if (!o) {
    await env.BUCKET.put('cfg/settings.json', JSON.stringify({ albums: [{ ...DEFAULT_ALBUM, code: rid().slice(0, 16) }] }), { onlyIf: { etagDoesNotMatch: '*' } });
    o = await env.BUCKET.get('cfg/settings.json');
  }
  const c = await o.json();
  if (c.albums.some(a => !a.code)) { // from the first version, which had one link for everything
    for (const a of c.albums) a.code ||= a.id === DEFAULT_ALBUM.id && c.code || rid().slice(0, 16);
    delete c.code; await env.BUCKET.put('cfg/settings.json', JSON.stringify(c));
  }
  return c;
}
async function moves(env, a) { const o = await env.BUCKET.get(`cfg/moves-${a}.json`); return o ? o.json() : {}; }
async function listAll(env, prefix, meta) {
  const out = []; let cursor;
  do {
    const r = await env.BUCKET.list({ prefix, cursor, ...(meta ? { include: ['customMetadata', 'httpMetadata'] } : {}) });
    out.push(...r.objects); cursor = r.truncated ? r.cursor : null;
  } while (cursor);
  return out;
}
const used = async env => (await listAll(env, '', false)).reduce((n, o) => n + o.size, 0);
const limit = env => (Number(env.MAX_TOTAL_GB) || 9) * 1e9;
const safe = s => { try { return decodeURIComponent(s || ''); } catch { return s || ''; } };

export async function onRequest({ request, env, params, waitUntil }) {
  try {
    if (!env.BUCKET || !env.ADMIN_PIN) return fail(500, 'Setup is not finished: add BUCKET and ADMIN_PIN in Cloudflare, then redeploy.');
    const path = (params.path || []).join('/'), m = request.method, url = new URL(request.url);

    if (path === 'login' && m === 'POST') return login(request, env);
    if (path === 'enter' && m === 'POST') return enter(request, env);
    if (path === 'logout' && m === 'POST') return json({ ok: 1 }, 200, { 'set-cookie': 'pbg=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax' });

    const ck = (request.headers.get('cookie') || '').match(/(?:^|;\s*)pbg=([^;]+)/);
    const me = ck && await verify(env, ck[1], 's');
    if (!me) return fail(401, 'Please open the gallery with the link shared in the church group.');
    const admin = me.r === 'admin';
    const media = path.startsWith('file/') || path.startsWith('thumb/');
    // Each album has its own link. Members only reach albums whose link they opened, and a changed link
    // stops the old one at once. Small previews skip the second check to stay fast.
    const cfg = path.startsWith('thumb/') ? null : await config(env), got = me.g || {};
    const can = id => admin || Object.hasOwn(got, id) && (!cfg || cfg.albums.some(a => a.id === id && a.code === got[id]));
    const mine = cfg && (admin ? cfg.albums : cfg.albums.filter(a => can(a.id)).map(({ code, ...a }) => a));
    if (cfg && !admin && !mine.length) return fail(401, 'This link has changed. Please ask for the new link.');

    if (path === 'state' && m === 'GET') {
      const r = { admin, albums: mine, kinds: KINDS, part: PART };
      if (admin) { r.used = await used(env); r.limit = limit(env); }
      return json(r);
    }
    if (path === 'items' && m === 'GET') {
      const a = url.searchParams.get('album') || '';
      if (!/^[a-z0-9-]{1,60}$/.test(a) || !can(a)) return fail(403, 'Please open this album with its own link.');
      const mv = await moves(env, a);
      const items = (await listAll(env, `o/${a}/`, true)).map(o => {
        const c = o.customMetadata || {}, key = o.key.slice(2);
        return { key, size: o.size, type: o.httpMetadata?.contentType || '', name: safe(c.name), taken: Number(c.taken) || 0, added: +o.uploaded, folder: mv[key.split('/')[1]] || '' };
      });
      return json({ items });
    }
    if (path === 'zip' && m === 'POST') {
      const b = await request.json();
      if (!can(b.album)) return fail(403, 'Please open this album with its own link.');
      if (!/^[a-z0-9-]{1,60}$/.test(b.album) || !Array.isArray(b.files) || !b.files.length || b.files.length > 150) return fail(400, 'Choose some files first.');
      const files = b.files.map(f => [String(f[0]), String(f[1] || 'Others').replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').trim().slice(0, 60) || 'Others']);
      if (!files.every(f => /^[a-f0-9]{32}$/.test(f[0]))) return fail(400, 'Unknown file.');
      const body = JSON.stringify({ album: b.album, name: String(b.name || 'Gallery').slice(0, 80), files });
      const id = b64(await crypto.subtle.digest('SHA-256', te.encode(body))).slice(0, 32);
      await env.BUCKET.put('z/' + id, body);
      return json({ id });
    }
    if (path.startsWith('zip/') && m === 'GET') return zip(env, path.slice(4), waitUntil, can);
    if (media) {
      if (m !== 'GET') return fail(405, 'Not allowed.');
      if (!can(path.split('/')[1])) return fail(403, 'Please open this album with its own link.');
      return path[0] === 'f' ? file(request, env, path.slice(5), url) : thumb(env, path.slice(6));
    }

    if (path === 'upload/start' && m === 'POST') {
      const b = await request.json(), size = Number(b.size);
      const al = mine.find(x => x.id === b.album);
      if (!al) return fail(400, 'Unknown album.');
      if (!al.open && !admin) return fail(403, 'Uploads are closed for this album.');
      if (!TYPES.test(b.type)) return fail(415, 'Only photos and videos can be uploaded.');
      if (!Number.isInteger(b.crc) || b.crc < 0 || b.crc > 0xffffffff) return fail(400, 'Bad file.');
      if (!Number.isSafeInteger(size) || size < 1) return fail(400, 'This file is empty.');
      if (size > MAX_FILE) return fail(413, 'This file is bigger than 3 GB.');
      if (await used(env) + size > limit(env)) return fail(507, 'The gallery storage is full. Please tell the admin.');
      const id = `${al.id}/${rid()}`;
      const up = await env.BUCKET.createMultipartUpload('o/' + id, {
        httpMetadata: { contentType: b.type },
        customMetadata: { name: encodeURIComponent(String(b.name || 'file').slice(0, 100)), crc: String(b.crc), taken: String(Number(b.taken) || 0) }
      });
      return json({ token: await sign(env, { k: 'u', id, up: up.uploadId, size, exp: Date.now() + 6 * 864e5 }) });
    }
    if (path.startsWith('upload/')) {
      const t = await verify(env, request.headers.get('x-upload'), 'u');
      if (!t) return fail(410, 'This upload has expired.');
      const parts = Math.ceil(t.size / PART), up = env.BUCKET.resumeMultipartUpload('o/' + t.id, t.up);
      if (path === 'upload/part' && m === 'PUT') {
        const n = Number(url.searchParams.get('n')), len = Number(request.headers.get('content-length'));
        const want = n === parts ? t.size - PART * (parts - 1) : PART;
        if (!Number.isInteger(n) || n < 1 || n > parts || len !== want) return fail(400, 'Bad piece.');
        const r = await up.uploadPart(n, request.body);
        return json({ partNumber: r.partNumber, etag: r.etag });
      }
      if (path === 'upload/thumb' && m === 'PUT') {
        if (Number(request.headers.get('content-length')) > 400000) return fail(413, 'Too big.');
        const d = new Uint8Array(await request.arrayBuffer());
        if (d.length > 400000 || d[0] !== 0xff || d[1] !== 0xd8) return fail(400, 'Bad preview.');
        await env.BUCKET.put('t/' + t.id, d, { httpMetadata: { contentType: 'image/jpeg' } });
        return json({ ok: 1 });
      }
      if (path === 'upload/complete' && m === 'POST') {
        const b = await request.json();
        if (!Array.isArray(b.parts) || b.parts.length !== parts) return fail(400, 'Some pieces are missing.');
        try { await up.complete(b.parts); }
        catch (e) { if (!await env.BUCKET.head('o/' + t.id)) return fail(409, 'This upload must start again.'); }
        const h = await env.BUCKET.head('o/' + t.id);
        if (!h || h.size !== t.size) { await env.BUCKET.delete(['o/' + t.id, 't/' + t.id]); return fail(409, 'This upload must start again.'); }
        return json({ ok: 1 });
      }
    }

    if (path.startsWith('admin/')) {
      if (!admin || m !== 'POST') return fail(403, 'Only the admin can do this.');
      const b = await request.json();
      const keys = Array.isArray(b.keys) ? b.keys.map(String) : [];
      if (!keys.every(k => ID.test(k)) || keys.length > 400) return fail(400, 'Unknown file.');
      if (path === 'admin/delete') {
        if (keys.length) await env.BUCKET.delete(keys.flatMap(k => ['o/' + k, 't/' + k]));
        return json({ ok: 1 });
      }
      const al = cfg.albums.find(x => x.id === b.album);
      if (path !== 'admin/album' && !al) return fail(400, 'Unknown album.');
      if (path === 'admin/move') {
        if (b.folder && !al.folders.some(f => f.id === b.folder)) return fail(400, 'Unknown folder.');
        const mv = await moves(env, al.id);
        for (const k of keys) { const id = k.split('/')[1]; if (b.folder) mv[id] = b.folder; else delete mv[id]; }
        await env.BUCKET.put(`cfg/moves-${al.id}.json`, JSON.stringify(mv));
        return json({ ok: 1 });
      }
      if (path === 'admin/open') al.open = !!b.open;
      else if (path === 'admin/link') al.code = rid().slice(0, 16);
      else if (path === 'admin/remove') {
        if ((await env.BUCKET.list({ prefix: `o/${al.id}/`, limit: 1 })).objects.length) return fail(409, 'Delete the photos and videos in this album first.');
        if (cfg.albums.length < 2) return fail(409, 'This is the only album. Make a new one first.');
        cfg.albums = cfg.albums.filter(a => a !== al);
      }
      else if (path === 'admin/album') {
        const name = String(b.name || '').trim().slice(0, 80); if (!name) return fail(400, 'Type a name for the album.');
        cfg.albums.unshift({ id: 'a-' + rid().slice(0, 10), code: rid().slice(0, 16), name, date: /^\d{4}-\d\d-\d\d$/.test(b.date) ? b.date : new Date(Date.now() + 198e5).toISOString().slice(0, 10), open: true, folders: [] });
      } else if (path === 'admin/edit') {
        const name = String(b.name || '').trim().slice(0, 80);
        if (!name || !/^\d{4}-\d\d-\d\d$/.test(b.date) || !Array.isArray(b.folders) || b.folders.length > 60) return fail(400, 'Please check the name and date.');
        const ids = new Set();
        al.folders = b.folders.map(f => {
          let id = /^[a-z0-9-]{1,40}$/.test(f.id) && !ids.has(f.id) ? f.id : 'f-' + rid().slice(0, 10); ids.add(id);
          return { id, name: String(f.name || '').trim().slice(0, 60), kind: KINDS.includes(f.kind) ? f.kind : KINDS[4], start: /^\d\d:\d\d$/.test(f.start) ? f.start : '' };
        }).filter(f => f.name);
        al.name = name; al.date = b.date;
      } else return fail(404, 'Not found.');
      await env.BUCKET.put('cfg/settings.json', JSON.stringify(cfg));
      return json({ albums: cfg.albums });
    }
    return fail(404, 'Not found.');
  } catch (e) { console.error(e); return fail(500, 'Something went wrong. Please try again.'); }
}

async function login(request, env) {
  const b = await request.json().catch(() => ({}));
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const k = 'rl/' + b64(await crypto.subtle.digest('SHA-256', te.encode(await secret(env) + ip)));
  const o = await env.BUCKET.get(k); let rl = o ? await o.json() : null;
  if (!rl || rl.until < Date.now()) rl = { n: 0, until: Date.now() + 15 * 60e3 };
  if (rl.n >= 10) return fail(429, 'Too many wrong tries. Please wait 15 minutes.');
  if (!await same(String(b.pin || '').trim(), env.ADMIN_PIN)) { rl.n++; await env.BUCKET.put(k, JSON.stringify(rl)); return fail(403, 'That PIN is not correct.'); }
  return session(env, { k: 's', r: 'admin' }, 30);
}
async function session(env, o, days, album) {
  const t = await sign(env, { ...o, exp: Date.now() + days * 864e5 });
  return json({ ok: 1, album }, 200, { 'set-cookie': `pbg=${t}; Path=/; Max-Age=${days * 86400}; HttpOnly; Secure; SameSite=Lax` });
}
async function enter(request, env) {
  const b = await request.json().catch(() => ({})), cfg = await config(env);
  let al; for (const a of cfg.albums) if (await same(String(b.code || ''), a.code)) al = a;
  if (!al) return fail(401, 'This link is not working. Please ask for the new link.');
  // Keep albums this phone opened before.
  const ck = (request.headers.get('cookie') || '').match(/(?:^|;\s*)pbg=([^;]+)/), me = ck && await verify(env, ck[1], 's');
  if (me?.r === 'admin') return json({ album: al.id });
  const g = Object.fromEntries(cfg.albums.filter(a => me?.g?.[a.id] === a.code).slice(0, 30).map(a => [a.id, a.code]));
  return session(env, { k: 's', r: 'member', g: { ...g, [al.id]: al.code } }, SESSION_DAYS, al.id);
}

// One ZIP with plain stored files. The checksums come from the upload, so this only passes data through.
async function zip(env, id, waitUntil, can) {
  const j = /^[\w-]{32}$/.test(id) && await env.BUCKET.get('z/' + id);
  if (!j) return fail(404, 'Please prepare the download again.');
  const job = await j.json();
  if (!can(job.album)) return fail(403, 'Please open this album with its own link.');
  const all = new Map((await listAll(env, `o/${job.album}/`, true)).map(o => [o.key.split('/')[2], o]));
  const seen = new Set(), es = [];
  for (const [fid, dir] of job.files) {
    const o = all.get(fid); if (!o) continue;
    const c = o.customMetadata, nm = (safe(c.name) || 'file').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_');
    let p = `${dir}/${nm}`; for (let n = 2; seen.has(p.toLowerCase()); n++) p = `${dir}/${nm.replace(/(\.[^.]*)?$/, x => ` (${n})${x}`)}`;
    seen.add(p.toLowerCase());
    const d = new Date((Number(c.taken) || +o.uploaded) + 198e5);
    es.push({ key: o.key, size: o.size, crc: Number(c.crc), n: te.encode(p), t: d.getUTCHours() << 11 | d.getUTCMinutes() << 5 | d.getUTCSeconds() >> 1, d: Math.max(0, d.getUTCFullYear() - 1980) << 9 | d.getUTCMonth() + 1 << 5 | d.getUTCDate() });
  }
  if (!es.length) return fail(404, 'These files were removed.');
  const total = es.reduce((s, e) => s + e.size + 76 + 2 * e.n.length, 22);
  if (total > 4.2e9) return fail(413, 'Too big for one ZIP.');
  const head = (e, c) => {
    const b = new Uint8Array((c ? 46 : 30) + e.n.length), v = new DataView(b.buffer); let i = 0;
    const s = x => { v.setUint16(i, x, true); i += 2; }, l = x => { v.setUint32(i, x >>> 0, true); i += 4; };
    l(c ? 0x02014b50 : 0x04034b50); if (c) s(20); s(20); s(0x800); s(0); s(e.t); s(e.d); l(e.crc); l(e.size); l(e.size); s(e.n.length); s(0);
    if (c) { s(0); s(0); s(0); l(0); l(e.off); }
    b.set(e.n, i); return b;
  };
  const { readable, writable } = new FixedLengthStream(total);
  const put = async b => { const w = writable.getWriter(); await w.write(b); w.releaseLock(); };
  waitUntil((async () => {
    try {
      let off = 0;
      for (const e of es) {
        e.off = off; await put(head(e)); const o = await env.BUCKET.get(e.key);
        if (!o) throw new Error('gone'); await o.body.pipeTo(writable, { preventClose: true }); off += 30 + e.n.length + e.size;
      }
      const st = off; for (const e of es) { await put(head(e, 1)); off += 46 + e.n.length; }
      const b = new Uint8Array(22), v = new DataView(b.buffer);
      v.setUint32(0, 0x06054b50, true); v.setUint16(8, es.length, true); v.setUint16(10, es.length, true); v.setUint32(12, off - st, true); v.setUint32(16, st, true);
      await put(b); await writable.close();
    } catch (e) { await writable.abort(e).catch(() => {}); }
  })());
  const n = job.name.replace(/[^\w. -]/g, '') || 'Gallery';
  return new Response(readable, { headers: { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${n}.zip"`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}

async function thumb(env, id) {
  const o = await env.BUCKET.get('t/' + id);
  if (!o) return fail(404, 'No preview.');
  return new Response(o.body, { headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=31536000, immutable' } });
}

async function file(request, env, id, url) {
  const key = 'o/' + id, h = await env.BUCKET.head(key);
  if (!h) return fail(404, 'This file was removed.');
  const H = new Headers({
    'content-type': h.httpMetadata?.contentType || 'application/octet-stream', 'accept-ranges': 'bytes', etag: h.httpEtag,
    'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'cache-control': 'private, max-age=86400'
  });
  if (url.searchParams.has('dl')) {
    const n = safe(h.customMetadata?.name) || 'file';
    H.set('content-disposition', `attachment; filename="${n.replace(/[^\w. -]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(n).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))}`);
  }
  const r = (request.headers.get('range') || '').match(/^bytes=(\d*)-(\d*)$/);
  if (r && (r[1] || r[2])) {
    let s, e;
    if (r[1]) { s = +r[1]; e = r[2] ? Math.min(+r[2], h.size - 1) : h.size - 1; }
    else { s = Math.max(0, h.size - +r[2]); e = h.size - 1; }
    if (s > e || s >= h.size) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${h.size}` } });
    const o = await env.BUCKET.get(key, { range: { offset: s, length: e - s + 1 } });
    H.set('content-range', `bytes ${s}-${e}/${h.size}`); H.set('content-length', String(e - s + 1));
    return new Response(o.body, { status: 206, headers: H });
  }
  const o = await env.BUCKET.get(key); H.set('content-length', String(h.size));
  return new Response(o.body, { headers: H });
}
