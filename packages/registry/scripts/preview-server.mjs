import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = resolve(pkgRoot, '../..');
const startPort = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function handleRequest(req, res) {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/' || urlPath === '/workbench') {
    const file = resolve(pkgRoot, 'preview/index.html');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(readFileSync(file));
    return;
  }

  const safeRel = normalize(urlPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const candidate = resolve(repoRoot, `.${safeRel.startsWith('/') || safeRel.startsWith('\\') ? safeRel : `/${safeRel}`}`);
  if (!candidate.startsWith(repoRoot) || !existsSync(candidate) || statSync(candidate).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Not found: ${urlPath}`);
    return;
  }

  const ext = extname(candidate).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  res.end(readFileSync(candidate));
}

function listen(port, remaining) {
  const server = createServer(handleRequest);
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && remaining > 0) {
      listen(port + 1, remaining - 1);
    } else {
      console.error('Preview server error:', err);
      process.exit(1);
    }
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`JuiceKit Workbench running at http://localhost:${port}`);
    console.log(`Registry index: http://localhost:${port}/packages/registry/dist/index.json`);
    console.log(`llms.txt:       http://localhost:${port}/packages/registry/dist/llms.txt`);
  });
}

listen(startPort, 5);
