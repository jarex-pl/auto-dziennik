// Prawdziwy serwer AI (serwer/) uruchomiony lokalnie, z udawanym Google. Łączy się z nim testowana aplikacja.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const need = createRequire(resolve('serwer/package.json')), { Miniflare, Response: R } = need('miniflare');

export async function startAi(adminEmail) {
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']), jwk = { ...await crypto.subtle.exportKey('jwk', pair.publicKey), kid: 't' };
  const dir = mkdtempSync(join(tmpdir(), 'ai-')); execSync('npx wrangler deploy --dry-run --outdir ' + dir, { cwd: 'serwer', stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' } });
  const g = { asked: [], reply: null };
  const mf = new Miniflare({
    modules: [{ type: 'ESModule', path: 'index.js', contents: readFileSync(join(dir, 'index.js'), 'utf8') }], compatibilityDate: '2026-07-01', durableObjects: { CENTRALA: { className: 'Centrala', useSQLite: true } },
    bindings: { PROJEKT: 'auto-dziennik-aec75', STRONA: 'https://jarex-pl.github.io', GEMINI_KEY: 'TAJNY', ADMIN_EMAIL: adminEmail, TEMPO: '0.02' },
    async outboundService(req) {
      const u = new URL(req.url); if (u.host === 'www.googleapis.com') return new R(JSON.stringify({ keys: [jwk] }));
      const model = /models\/([^:]+)/.exec(u.pathname)[1]; if (req.method === 'GET') return new R('{}');
      const body = await req.json(); g.asked.push({ model, body }); const o = await g.reply(model, body);
      if (typeof o === 'number') return new R(JSON.stringify({ error: { code: o, message: 'Błąd próbny' } }), { status: o });
      return new R('data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof o === 'string' ? o : JSON.stringify(o) }] } }] }) + '\n\n');
    }
  });
  await mf.ready; const b64 = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
  /** Emulator logowania nie podpisuje tokenów, więc podpisujemy je tu tak, jak robi to prawdziwy Firebase. */
  const sign = async (t) => { const p = JSON.parse(Buffer.from(t.split('.')[1], 'base64url')), s = b64({ alg: 'RS256', kid: 't' }) + '.' + b64({ ...p, aud: 'auto-dziennik-aec75', iss: 'https://securetoken.google.com/auto-dziennik-aec75' }); return s + '.' + Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, Buffer.from(s))).toString('base64url'); };
  g.connect = (ctx) => ctx.route('https://ai.test/**', async (r) => {
    const q = r.request(), h = q.headers(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (g.offline) return r.abort();
    const x = await mf.dispatchFetch(q.url(), { method: q.method(), headers: { authorization: 'Bearer ' + await sign(h.authorization.slice(7)), 'content-type': 'application/json' }, body: q.postData() || undefined });
    const body = await x.text(); await r.fulfill({ status: x.status, headers: { ...cors, 'content-type': x.headers.get('content-type') }, body }).catch(() => {});
  });
  g.stop = () => mf.dispose(); return g;
}
