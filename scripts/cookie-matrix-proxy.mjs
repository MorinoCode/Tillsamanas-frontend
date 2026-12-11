/**
 * Local TLS terminator for the cookie browser matrix.
 *
 * WebKit does not send a Secure cookie over http://localhost (Chromium makes a
 * localhost exception), so the cookie suite runs the page and API over HTTPS.
 * The entrypoint starts two instances and supplies every port from
 * cookie-matrix.config.json. Generate a throwaway certificate with:
 *   openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/kibaki-tls/key.pem \
 *     -out /tmp/kibaki-tls/cert.pem -days 2 -subj '//CN=localhost' \
 *     -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1'
 */
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

const key = fs.readFileSync(required('TLS_KEY'), 'utf8');
const cert = fs.readFileSync(required('TLS_CERT'), 'utf8');
const upstreamPort = Number(required('TARGET_PORT'));
const listenPort = Number(required('LISTEN_PORT'));

const server = https.createServer({ key, cert }, (request, response) => {
  request.on('error', () => undefined);
  response.on('error', () => undefined);
  const upstream = http.request(
    {
      host: '127.0.0.1',
      port: upstreamPort,
      method: request.method,
      path: request.url,
      headers: { ...request.headers, host: `localhost:${upstreamPort}` },
    },
    (reply) => {
      response.writeHead(reply.statusCode || 502, reply.headers);
      reply.pipe(response);
    }
  );
  upstream.on('error', (error) => {
    response.writeHead(502, { 'content-type': 'text/plain' });
    response.end(`proxy error: ${error.message}`);
  });
  request.pipe(upstream);
});

// A browser closing a page can reset an idle TLS socket. Without these
// handlers Node treats that normal disconnect as fatal and stops the matrix.
server.on('clientError', (_error, socket) => socket.destroy());
server.on('tlsClientError', (_error, socket) => socket.destroy());
server.on('connection', (socket) => socket.on('error', () => socket.destroy()));

server.on('upgrade', (request, socket, head) => {
  socket.on('error', () => socket.destroy());
  const upstream = net.connect(upstreamPort, '127.0.0.1', () => {
    const headers = Object.entries(request.headers)
      .map(([name, value]) => `${name}: ${Array.isArray(value) ? value.join(', ') : value}`)
      .join('\r\n');
    upstream.write(`${request.method} ${request.url} HTTP/1.1\r\n${headers}\r\n\r\n`);
    if (head.length > 0) upstream.write(head);
    socket.pipe(upstream);
    upstream.pipe(socket);
  });
  upstream.on('error', () => socket.destroy());
});

server.listen(listenPort, '127.0.0.1', () =>
  console.log(`https proxy on ${listenPort} -> ${upstreamPort}`)
);
