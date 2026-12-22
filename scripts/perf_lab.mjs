#!/usr/bin/env node
// Lab page-load measurements against a running AeroTrace (production build), with the project's pinned Playwright.
//
// Usage: node scripts/perf_lab.mjs <base url> <demo password> [runs] [output.json]
// Environment: ONLY=<path> one route; PROFILE=unthrottled|throttled one profile; NOGL=1 without WebGL.
//
// Lab values from one machine, not field data: Chromium headless, software WebGL unless the machine has a usable GPU.
// LCP and CLS come from the browser's own entries. "Blocking" is the long-task time over 50 ms from first paint to
// 3 s after load, an approximation of Lighthouse's TBT. The 3D first frame is the performance mark each 3D view sets
// when its first frame is submitted.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = await import(join(root, 'frontend/node_modules/@playwright/test/index.mjs'));

const [base, password, runsArg = '5', output] = process.argv.slice(2);
if (!base || !password) {
  console.error('usage: node scripts/perf_lab.mjs <base url> <demo password> [runs] [output.json]');
  process.exit(2);
}
const runs = Number(runsArg);
const ROUTES = [
  { path: '/sign-in', signedIn: false },
  { path: '/studio', signedIn: false, mark: 'aerotrace:studio-first-frame' },
  { path: '/findings', signedIn: true },
  { path: '/assets/AT-0042', signedIn: true, mark: 'aerotrace:explorer-first-frame' },
  { path: '/verification', signedIn: true },
].filter((r) => !process.env.ONLY || r.path === process.env.ONLY);
// Lighthouse's mobile values, applied as real throttling through the DevTools protocol
const ALL_PROFILES = {
  unthrottled: null,
  throttled: { cpu: 4, latency: 150, down: (1.6 * 1024 * 1024) / 8, up: (750 * 1024) / 8 },
};
const PROFILES = process.env.PROFILE ? { [process.env.PROFILE]: ALL_PROFILES[process.env.PROFILE] } : ALL_PROFILES;

function observe() {
  const describe = (n) =>
    n ? `${n.nodeName.toLowerCase()}.${String(n.className?.baseVal ?? n.className ?? '').split(' ')[0]} "${(n.textContent || '').trim().slice(0, 30)}"` : null;
  const m = { lcp: 0, lcpElement: null, cls: 0, long: [] };
  window.__perf = m;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      m.lcp = e.startTime;
      m.lcpElement = describe(e.element);
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) if (!e.hadRecentInput) m.cls += e.value;
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) m.long.push([e.startTime, e.duration]);
  }).observe({ type: 'longtask', buffered: true });
}

function withoutWebGL() {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    return /webgl/.test(type) ? null : original.call(this, type, ...rest);
  };
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function newContext(signedIn) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(observe);
  if (process.env.NOGL) await context.addInitScript(withoutWebGL);
  if (signedIn) {
    const page = await context.newPage();
    await page.goto(base + '/sign-in');
    await page.getByLabel('User name').fill('admin');
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'));
    await page.close();
  }
  return context;
}

async function measure(page, route) {
  await page.locator('h1').first().waitFor({ timeout: 60000 });
  if (route.mark && !process.env.NOGL) {
    await page.waitForFunction((m) => performance.getEntriesByName(m).length > 0, route.mark, { timeout: 60000 }).catch(() => {});
  }
  await page.waitForTimeout(3000);
  return page.evaluate((mark) => {
    const m = window.__perf;
    const nav = performance.getEntriesByType('navigation')[0];
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null;
    const end = nav.loadEventEnd + 3000;
    const blocking = m.long.filter(([s]) => fcp !== null && s >= fcp && s <= end).reduce((t, [, d]) => t + Math.max(0, d - 50), 0);
    const kB = { js: 0, css: 0, font: 0, other: 0 };
    for (const r of performance.getEntriesByType('resource')) {
      const kind = r.name.endsWith('.js') ? 'js' : r.name.endsWith('.css') ? 'css' : /\.woff2?$/.test(r.name) ? 'font' : 'other';
      kB[kind] += r.transferSize / 1024;
    }
    kB.other += nav.transferSize / 1024;
    const firstFrame = mark ? (performance.getEntriesByName(mark)[0]?.startTime ?? null) : null;
    return { fcp, lcp: m.lcp, lcpElement: m.lcpElement, cls: m.cls, blocking, firstFrame, kB };
  }, route.mark ?? null);
}

const finite = (xs) => xs.filter((x) => x !== null && Number.isFinite(x));
const median = (xs) => {
  const s = finite(xs).sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : null;
};
const spread = (xs) => (finite(xs).length ? [Math.min(...finite(xs)), Math.max(...finite(xs))] : null);
const show = (v, digits = 0) => (v === null ? '-' : v.toFixed(digits));

const results = [];
for (const [profile, settings] of Object.entries(PROFILES)) {
  for (const route of ROUTES) {
    const loads = { cold: [], warm: [] };
    for (let i = 0; i < runs; i++) {
      const context = await newContext(route.signedIn);
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.clearBrowserCache');
      if (settings) {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: settings.cpu });
        await cdp.send('Network.emulateNetworkConditions', {
          offline: false,
          latency: settings.latency,
          downloadThroughput: settings.down,
          uploadThroughput: settings.up,
        });
      }
      await page.goto(base + route.path);
      loads.cold.push(await measure(page, route));
      await page.reload();
      loads.warm.push(await measure(page, route));
      await context.close();
    }
    for (const [load, xs] of Object.entries(loads)) {
      const row = { profile, route: route.path, load, runs, webgl: !process.env.NOGL };
      for (const k of ['fcp', 'lcp', 'cls', 'blocking', 'firstFrame']) {
        const values = xs.map((x) => x[k]);
        row[k] = { p50: median(values), range: spread(values) };
      }
      row.lcpElements = [...new Set(xs.map((x) => x.lcpElement))];
      row.kB = Object.fromEntries(Object.keys(xs[0].kB).map((k) => [k, +median(xs.map((x) => x.kB[k])).toFixed(1)]));
      results.push(row);
      console.log(
        `${profile.padEnd(11)} ${route.path.padEnd(16)} ${load} | FCP ${show(row.fcp.p50)} LCP ${show(row.lcp.p50)} ` +
          `(${row.lcp.range?.map((v) => show(v)).join('-') ?? '-'}) CLS ${show(row.cls.p50, 3)} blocking ${show(row.blocking.p50)} ` +
          `3D ${show(row.firstFrame.p50)} | kB js ${row.kB.js} css ${row.kB.css} font ${row.kB.font} other ${row.kB.other}`,
      );
    }
  }
}
if (output) writeFileSync(output, JSON.stringify({ base, runs, measuredAt: new Date().toISOString(), results }, null, 1) + '\n');
await browser.close();
