import type { Plugin } from 'vite'

/**
 * Content security policy for the production build: the page may only use files from its own address.
 * Nothing is loaded from, or sent to, any other website. `blob:` and `data:` are for the QR pictures,
 * the camera preview and the QR scanner's worker, all created inside the browser.
 */
export const CSP_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

/** Puts the policy into the built page as a meta tag (not in the dev server, which needs inline scripts). */
export function cspPlugin(): Plugin {
  return {
    name: 'ta-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler: () => [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP_POLICY }, injectTo: 'head-prepend' },
      ],
    },
  }
}
