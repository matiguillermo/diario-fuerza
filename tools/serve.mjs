// Servidor local de prueba: npm start
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url)), port = +process.env.PORT || 8080;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
createServer(async (q, r) => {
  try { let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html'; const b = await readFile(join(root, p)); r.writeHead(200, { 'content-type': T[extname(p)] || 'text/plain' }).end(b); }
  catch { r.writeHead(404).end('No encontrado'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
