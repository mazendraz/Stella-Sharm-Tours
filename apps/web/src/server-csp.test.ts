import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  createCspProxy,
  createHashMemo,
  upstreamHeaders,
  FALLBACK_CSP,
  HASH_PLACEHOLDER,
  inlineScriptHashes,
  isDataPush,
  policyFor,
} from '../server-csp.mjs';

const sha = (code: string) =>
  "'sha256-" + createHash('sha256').update(code).digest('base64') + "'";

describe('hash-based CSP for static pages (audit 2026-12 PERF-02)', () => {
  it("allows only Next's data-only pushes", () => {
    for (const ok of [
      '(self.__next_f=self.__next_f||[]).push([0])',
      'self.__next_f.push([1,"3:I[\\"x\\",[]]\\n<\\u003c"])',
      'self.__next_f.push([2,null])',
      '(self.__next_s=self.__next_s||[]).push(["/analytics-guard.js",{}])',
    ])
      expect(isDataPush(ok), ok).toBe(true);
    for (const bad of [
      'alert(1)',
      'self.__next_f.push(alert(1))',
      'self.__next_f.push([1]);alert(1)',
      'self.__next_f.push([1,"x"]),alert(1)',
      'self.__next_f.push([1,"x"]);fetch("//evil")',
      '(self.__next_f=self.__next_x||[]).push([0])',
      'self.__next_f.push({"a":1})',
      'window.__next_f.push([0])',
    ])
      expect(isDataPush(bad), bad).toBe(false);
  });
  it('hashes exactly the allowed inline scripts of a page', () => {
    const push = 'self.__next_f.push([1,"a"])';
    const warned: string[] = [];
    const html = [
      '<script src="/_next/static/chunks/main.js" async=""></script>',
      `<script>${push}</script>`,
      `<script>${push}</script>`,
      '<script type="application/ld+json">{"@context":"https://schema.org"}</script>',
      '<script>alert(document.cookie)</script>',
      '<script type="module">self.__next_f.push([2,null])</script>',
    ].join('');
    expect(inlineScriptHashes(html, (s: string) => warned.push(s))).toEqual([
      sha(push),
      sha('self.__next_f.push([2,null])'),
    ]);
    expect(warned).toEqual(['alert(document.cookie)']);
  });
  it('fills the placeholder and falls back to a strict policy', () => {
    const base = `default-src 'self'; script-src 'self' ${HASH_PLACEHOLDER}; object-src 'none'`;
    expect(policyFor(base, ["'sha256-x'"])).toBe(
      "default-src 'self'; script-src 'self' 'sha256-x'; object-src 'none'",
    );
    const fallback = policyFor(undefined, []);
    expect(fallback).toBe(FALLBACK_CSP.replace(HASH_PLACEHOLDER, ''));
    for (const policy of [policyFor(base, []), fallback])
      expect(/script-src[^;]*/.exec(policy)![0]).not.toMatch(/unsafe/);
    expect(fallback).toMatch(/script-src 'self' *;/);
  });

  it('remembers a page it scanned; a changed page gets its own hashes', () => {
    const memo = createHashMemo(2);
    const page = (n: number) =>
      Buffer.from(`<script>self.__next_f.push([1,"p${n}"])</script>`);
    const first = memo.hashesFor(page(1), () => {});
    expect(memo.hashesFor(page(1), () => {})).toBe(first);
    expect(memo.stats).toMatchObject({ hits: 1, misses: 1 });
    expect(memo.hashesFor(page(2), () => {})).toEqual([
      sha('self.__next_f.push([1,"p2"])'),
    ]);
    memo.hashesFor(page(3), () => {});
    expect(memo.stats.size).toBe(2); // bounded: the oldest page dropped
    memo.hashesFor(page(1), () => {});
    expect(memo.stats.misses).toBe(4);
  });
  it('never lets a page navigation become a body-less 304', () => {
    const conditional = { 'if-none-match': '"abc"', 'if-modified-since': 'x' };
    for (const page of [
      { accept: 'text/html,application/xhtml+xml', ...conditional },
      { 'sec-fetch-dest': 'document', ...conditional },
    ]) {
      const sent = upstreamHeaders(page);
      expect(sent['if-none-match']).toBeUndefined();
      expect(sent['if-modified-since']).toBeUndefined();
    }
    // RSC requests and images keep revalidation.
    for (const other of [
      { rsc: '1', accept: 'text/html', ...conditional },
      { accept: 'image/avif,image/webp', ...conditional },
    ])
      expect(upstreamHeaders(other)['if-none-match']).toBe('"abc"');
  });
  describe('proxy', () => {
    const push = 'self.__next_f.push([1,"page"])';
    let upstream: http.Server,
      proxy: http.Server,
      base = '',
      body = '';
    beforeAll(async () => {
      upstream = http.createServer((req, res) => {
        if (req.url === '/build') {
          res.writeHead(200, {
            'Content-Type': 'text/html',
            'X-Stella-CSP': `script-src 'self' ${HASH_PLACEHOLDER}`,
          });
          res.end(body);
        } else if (req.url === '/page') {
          res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Security-Policy': "default-src 'none'",
            'X-Stella-CSP': `script-src 'self' ${HASH_PLACEHOLDER}`,
            'X-Forwarded-For-Seen': String(req.headers['x-forwarded-for']),
          });
          res.end(`<html><body><script>${push}</script></body></html>`);
        } else {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end('{"ok":true}');
        }
      });
      await new Promise<void>((r) => upstream.listen(0, '127.0.0.1', r));
      proxy = createCspProxy({
        host: '127.0.0.1',
        port: (upstream.address() as AddressInfo).port,
      });
      await new Promise<void>((r) => proxy.listen(0, '127.0.0.1', r));
      base = 'http://127.0.0.1:' + (proxy.address() as AddressInfo).port;
    });
    afterAll(() => {
      proxy.close();
      upstream.close();
    });
    it('sets the hashed policy on HTML and hides the internal header', async () => {
      const r = await fetch(base + '/page', {
        headers: { 'X-Forwarded-For': '203.0.113.9' },
      });
      const body = await r.text();
      expect(r.headers.get('content-security-policy')).toBe(
        `script-src 'self' ${sha(push)}`,
      );
      expect(r.headers.get('x-stella-csp')).toBeNull();
      // The caller's forwarded address reaches Next unchanged (rate limits).
      expect(r.headers.get('x-forwarded-for-seen')).toBe('203.0.113.9');
      expect(Number(r.headers.get('content-length'))).toBe(
        Buffer.byteLength(body),
      );
    });
    it('matches whatever build served the page (no stored hash list)', async () => {
      // Two builds write different payloads (build id, chunk names): each
      // response carries exactly the hashes of its own inline scripts.
      for (const build of ['build-a', 'build-b']) {
        body = `<script>self.__next_f.push([1,"${build}"])</script>`;
        const r = await fetch(base + '/build');
        expect(r.headers.get('content-security-policy')).toBe(
          `script-src 'self' ${sha(`self.__next_f.push([1,"${build}"])`)}`,
        );
      }
    });
    it('passes other responses through untouched', async () => {
      const r = await fetch(base + '/data');
      expect(await r.json()).toEqual({ ok: true });
      expect(r.headers.get('content-security-policy')).toBeNull();
    });
  });
});
