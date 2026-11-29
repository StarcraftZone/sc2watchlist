import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pulseApi } from '../public/ladder.js';

const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 4173);
const output = new URL('../dist/', import.meta.url);
const mediaTypes = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  png: 'image/png',
  svg: 'image/svg+xml',
};

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://${host}`);
  const { pathname } = url;
  if (/^\/api\/(seasons|characters|character-teams)$/.test(pathname)) {
    try {
      const upstream = await fetch(pulseApi + pathname.slice('/api'.length) + url.search, {
        signal: AbortSignal.timeout(10_000),
      });
      response.writeHead(upstream.status, { 'content-type': 'application/json' });
      response.end(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      if (!response.headersSent) response.writeHead(502, { 'content-type': 'application/json' });
      response.end('{}');
    }
    return;
  }

  const numbered = pathname.match(/^\/([1-9]\d*)\/?$/);
  const asset = pathname.match(/^\/assets\/([\w-]+\.(?:js|css)|league\/[\w-]+\.png|race\/[\w-]+\.svg)$/);
  const file = pathname === '/' ? 'index.html' : numbered ? `${numbered[1]}/index.html` : asset ? `assets/${asset[1]}` : null;
  const body = file && await readFile(new URL(file, output)).catch(() => null);

  if (!body) {
    response.writeHead(404, { 'content-type': mediaTypes.html });
    response.end(await readFile(new URL('404.html', output)));
  } else if (numbered && !pathname.endsWith('/')) {
    response.writeHead(308, { location: pathname + '/' + url.search }).end();
  } else {
    response.writeHead(200, { 'content-type': mediaTypes[file.split('.').at(-1)] });
    response.end(body);
  }
});

server.listen(port, host, () => console.log(`预览地址 http://${host}:${port}/`));
