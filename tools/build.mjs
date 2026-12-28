// Składa bibliotekę Firebase, version.json i sw.js. Uruchom po każdej zmianie: npm run build
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const { CHANGELOG, VERSION } = await import('../www/js/version.js');
const { APK_VERSION, AI_URL } = await import('../www/js/config.js');
await build({ entryPoints: ['tools/firebase-entry.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', outfile: 'www/vendor/firebase.js', legalComments: 'none', logLevel: 'warning' });
writeFileSync('www/version.json', JSON.stringify({ version: VERSION, date: CHANGELOG[0].date, apk: APK_VERSION }) + '\n');
if (AI_URL && !readFileSync('www/index.html', 'utf8').includes(' ' + AI_URL + ';')) throw new Error('Dodaj ' + AI_URL + ' do connect-src w www/index.html');
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [relative('www', join(d, f)).replaceAll('\\', '/')]));
const files = walk('www').filter((f) => !['sw.js', 'version.json', 'index.html', '.nojekyll'].includes(f) && !f.endsWith('.apk')).sort();
const hash = createHash('sha256');
for (const f of ['index.html', ...files]) hash.update(f).update(readFileSync(join('www', f)));
writeFileSync('www/sw.js', readFileSync('tools/sw-template.js', 'utf8').replace('__VERSION__', VERSION).replace('__HASH__', hash.digest('hex').slice(0, 10)).replace('__FILES__', JSON.stringify(Object.fromEntries([['./', 'index.html'], ...files.map((f) => [f, f])].map(([url, f]) => [url, 'sha256-' + createHash('sha256').update(readFileSync(join('www', f))).digest('base64')])), null, 1)));
console.log('Wersja', VERSION, '·', files.length + 1, 'plików');
