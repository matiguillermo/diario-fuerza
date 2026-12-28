// Calcula la versión del caché con el contenido de los archivos. --check solo comprueba.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), sw = new URL('sw.js', root), src = readFileSync(sw, 'utf8').replace(/\r\n/g, '\n');
const re = /const VERSION = '([^']*)';/, base = src.replace(re, "const VERSION = '';");
const { FILES } = new Function('self', 'location', base.replace(/^self\.add[\s\S]*$/m, '') + ';return {FILES}')({}, {});
const h = createHash('sha256').update(base);
for (const f of FILES) { const b = readFileSync(new URL(f === './' ? 'index.html' : f, root)); h.update(f).update(/\.(png|woff2)$/.test(f) ? b : b.toString('utf8').replace(/\r\n/g, '\n')); }
const v = h.digest('hex').slice(0, 10), cur = src.match(re)[1];
if (process.argv.includes('--check')) { if (v !== cur) { console.error('sw.js está desactualizado. Ejecuta: npm run version'); process.exit(1); } }
else { writeFileSync(sw, src.replace(re, `const VERSION = '${v}';`)); console.log('Versión', v); }
