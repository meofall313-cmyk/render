/**
 * BSGold Proxy — Render.com
 * Simple Node.js HTTP proxy server.
 *
 * Deploy on Render:
 * 1. Sign up at render.com
 * 2. New → Web Service → Connect GitHub (or Upload zip)
 * 3. Render auto-detects Node.js — just needs package.json + server.js
 * 4. URL: https://<app-name>.onrender.com
 *
 * Endpoint: https://<app-name>.onrender.com/?url=<encoded-target-url>
 * Or:       https://<app-name>.onrender.com/proxy?url=<encoded-target-url>
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');

const PORT = process.env.PORT || 10000;

// ─── Helpers ──────────────────────────────────────────────────────────────

function fetchViaHttp(targetUrl, callback) {
  const parsed = new URL(targetUrl);
  const isHttps = parsed.protocol === 'https:';
  const lib = isHttps ? https : http;

  const options = {
    hostname: parsed.hostname,
    port: parsed.port || (isHttps ? 443 : 80),
    path: parsed.pathname + parsed.search,
    method: 'GET',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 ' +
        'Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json',
    },
    timeout: 15000,
  };

  const req = lib.request(options, (res) => {
    let body = '';
    res.on('data', (chunk) => (body += chunk));
    res.on('end', () => callback(null, res.statusCode, body));
  });

  req.on('error', (e) => callback(e));
  req.on('timeout', () => {
    req.destroy();
    callback(new Error('Request timeout'));
  });
  req.end();
}

// ─── Server ──────────────────────────────────────────────────────────────

const server = http.createServer((req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Parse URL parameter
  const reqUrl = new URL(req.url, `http://${req.headers.host}`);
  const targetUrl = reqUrl.searchParams.get('url');

  if (!targetUrl) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Missing url parameter' }));
    return;
  }

  if (!targetUrl.startsWith('https://')) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Only HTTPS URLs are allowed' }));
    return;
  }

  fetchViaHttp(targetUrl, (err, status, body) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: String(err), url: targetUrl }));
      return;
    }

    // Determine content type from target
    const contentType =
      status === 200
        ? 'application/json'
        : 'application/json';

    res.writeHead(status, { 'Content-Type': contentType });
    res.end(body);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`BSGold Proxy running on port ${PORT}`);
});
