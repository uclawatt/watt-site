const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const config = require('../vercel.json');

const root = path.resolve(__dirname, '..', 'dist');
const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.avif': 'image/avif', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
};
const files = new Map();

function indexFiles(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) indexFiles(fullPath);
    else if (entry.isFile()) {
      const url = '/' + path.relative(root, fullPath).split(path.sep).join('/');
      const extension = path.extname(fullPath);
      const file = { path: fullPath, type: mimeTypes[extension], size: fs.statSync(fullPath).size };
      files.set(url, file);
      if (extension === '.html') {
        files.set(url.slice(0, -5), file);
        files.set(url.slice(0, -5) + '/', file);
      }
      if (url === '/index.html') files.set('/', file);
    }
  }
}
indexFiles(root);

const server = http.createServer(async (request, response) => {
  for (const header of config.headers[0].headers) response.setHeader(header.key, header.value);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }

  // Only paths indexed from the generated directory can be served.
  const requested = files.get(pathname);
  const file = requested || files.get('/404.html');
  const headers = {
    'Content-Type': file.type,
    'Content-Length': file.size,
    'Accept-Ranges': 'bytes',
  };
  let status = requested ? 200 : 404;
  let start = 0;
  let end = file.size - 1;
  if (requested && request.headers.range) {
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range);
    if (range && (range[1] || range[2])) {
      start = range[1] ? Number(range[1]) : Math.max(0, file.size - Number(range[2]));
      end = range[1] && range[2] ? Math.min(Number(range[2]), end) : end;
    } else start = file.size;

    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= file.size || end < start) {
      response.writeHead(416, { 'Content-Range': 'bytes */' + file.size }).end();
      return;
    }
    status = 206;
    headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + file.size;
    headers['Content-Length'] = end - start + 1;
  }

  response.writeHead(status, headers);
  if (request.method === 'HEAD') response.end();
  else {
    try {
      await pipeline(fs.createReadStream(file.path, { start, end }), response);
    } catch {
      // pipeline closes the file stream if a visitor cancels a request.
      response.destroy();
    }
  }
});

const port = Number(process.env.PORT || 5000);
server.listen(port, '127.0.0.1', () => console.log('Static preview at http://localhost:' + port));
