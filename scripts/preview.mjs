// Runs the build the way Vercel does: files first, then the server function. The Vercel adapter has no preview of its own.
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { port: { type: 'string', default: '4321' } } });
if (existsSync('.env')) process.loadEnvFile(); // doesn't replace values that are already set

const output = join(import.meta.dirname, '../.vercel/output');
const { default: site } = await import('../.vercel/output/functions/_render.func/.vercel/output/server/entry.mjs');
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

async function file(pathname) {
  const path = join(output, 'static', normalize(decodeURIComponent(pathname)));
  for (const name of extname(path) ? [path] : [join(path, 'index.html'), `${path}.html`]) {
    try {
      return { body: await readFile(name), type: types[extname(name)] ?? 'application/octet-stream' };
    } catch { /* not a file: the server function answers */ }
  }
}

createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host}`);
    const found = request.method === 'GET' || request.method === 'HEAD' ? await file(url.pathname) : undefined;
    if (found) return response.writeHead(200, { 'content-type': found.type }).end(found.body);
    const chunks = await Array.fromAsync(request);
    const answer = await site.fetch(new Request(url, {
      method: request.method,
      headers: request.headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    }));
    response.writeHead(answer.status, Object.fromEntries(answer.headers)).end(Buffer.from(await answer.arrayBuffer()));
  } catch (error) {
    console.error(error);
    response.writeHead(500).end();
  }
}).listen(Number(values.port), () => console.log(`http://localhost:${values.port}`));
