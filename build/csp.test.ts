import { describe, expect, test } from 'vitest'
import { CSP_POLICY, cspPlugin } from './csp'

const directives = Object.fromEntries(CSP_POLICY.split(';').map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]))

describe('content security policy for the production build', () => {
  test('nothing may be loaded from, or sent to, any other website', () => {
    expect(directives['default-src']).toEqual(["'self'"])
    expect(directives['connect-src']).toEqual(["'self'"])
    expect(directives['script-src']).toEqual(["'self'"])
    expect(CSP_POLICY).not.toMatch(/https?:|\*/)
  })

  test('only what the app itself needs is allowed: its own images, QR pictures, camera video and the scanner worker', () => {
    expect(directives['img-src']).toEqual(["'self'", 'data:', 'blob:'])
    expect(directives['media-src']).toEqual(["'self'", 'blob:'])
    expect(directives['worker-src']).toEqual(["'self'", 'blob:'])
    expect(directives['style-src']).toEqual(["'self'", "'unsafe-inline'"])
  })

  test('no plugins, no base-tag tricks, no form posts', () => {
    expect(directives['object-src']).toEqual(["'none'"])
    expect(directives['base-uri']).toEqual(["'none'"])
    expect(directives['form-action']).toEqual(["'none'"])
  })

  test('the plugin adds the policy as a meta tag to the built page only', () => {
    const plugin = cspPlugin()
    expect(plugin.apply).toBe('build')
    const hook = plugin.transformIndexHtml as { handler: (html: string) => unknown }
    const tags = hook.handler('<html><head></head></html>') as { tag: string; attrs: Record<string, string>; injectTo: string }[]
    expect(tags).toEqual([
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP_POLICY }, injectTo: 'head-prepend' },
    ])
  })
})
