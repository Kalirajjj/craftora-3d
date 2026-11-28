import express from 'express';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

export function app(): express.Express {
  const server = express();
  const serverDistFolder = dirname(fileURLToPath(import.meta.url));
  const browserDistFolder = join(serverDistFolder, '..', 'browser');
  server.disable('x-powered-by');
  server.use(securityHeaders(gatewayOrigin(browserDistFolder)));
  server.use(express.static(browserDistFolder, { maxAge: '1y', index: 'index.html' }));
  // fallback for SPA routes
  server.get('*', (req, res) => {
    res.sendFile(join(browserDistFolder, 'index.html'));
  });
  return server;
}

/** Origin of the API gateway (from API_GATEWAY_URL or runtime-config.json), allowed in the CSP. */
function gatewayOrigin(browserDistFolder: string): string {
  const raw = process.env['API_GATEWAY_URL'] || (() => {
    try {
      return JSON.parse(readFileSync(join(browserDistFolder, 'runtime-config.json'), 'utf8')).apiGatewayUrl || '';
    } catch {
      return '';
    }
  })();
  try {
    return raw ? new URL(raw).origin : '';
  } catch {
    return '';
  }
}

/**
 * Browser security headers. The CSP allows only this site, the API gateway, Cloudinary images and
 * Razorpay checkout. Set CSP_REPORT_ONLY=true to log violations in the browser console instead of
 * blocking, e.g. while adding a new third-party service.
 */
function securityHeaders(apiOrigin: string): express.RequestHandler {
  const razorpay = 'https://checkout.razorpay.com https://api.razorpay.com https://*.razorpay.com';
  const csp = [
    "default-src 'self'",
    `script-src 'self' https://checkout.razorpay.com`,
    // Angular puts component styles inline, so inline styles must be allowed.
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    `img-src 'self' data: blob: https://res.cloudinary.com ${apiOrigin} ${razorpay}`.trim(),
    `connect-src 'self' ${apiOrigin} ${razorpay}`.trim(),
    `frame-src ${razorpay}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://api.razorpay.com",
    "frame-ancestors 'none'"
  ].join('; ');
  const cspHeader = process.env['CSP_REPORT_ONLY'] === 'true'
    ? 'Content-Security-Policy-Report-Only'
    : 'Content-Security-Policy';

  return (req, res, next) => {
    res.setHeader(cspHeader, csp);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")');
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  };
}

function run(): void {
  const port = process.env['PORT'] || 4000;
  const server = app();
  server.listen(port, () => {
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

run();
