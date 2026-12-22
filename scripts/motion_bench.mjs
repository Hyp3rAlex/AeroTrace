#!/usr/bin/env node
// Frame-time measurements of interactive motion, on this computer's real graphics processor where possible.
//
// Usage: node scripts/motion_bench.mjs <base url> <scenario[,scenario]> [output.json]
// Environment: AEROTRACE_DEMO_PASSWORD for scenarios that sign in; ADAPTER=Intel|NVIDIA picks the WSL graphics adapter;
// SOFTWARE=1 uses Chromium's software renderer instead; SCALE (default 1.25) and WIDTH x HEIGHT (default 1536x730)
// match a 1920x1080 screen at 125 % Windows scaling; RUNS (default 3).
//
// Under WSL the browser window is drawn by WSLg and WebGL reaches the GPU through Mesa's Direct3D 12 driver. That adds
// a translation layer, so the figures are an upper bound of what a native Windows browser needs on the same GPU.
// What is measured: the interval between animation frames while a scripted interaction runs (vsync at 60 Hz, so 16.7 ms
// is the ideal), the share of frames over 25 ms (a visibly dropped frame), and the main-thread time spent inside
// requestAnimationFrame callbacks, the part the page's own code controls.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { chromium } = await import(
  join(root, "frontend/node_modules/@playwright/test/index.mjs")
);

const [base, which, output] = process.argv.slice(2);
if (!base || !which) {
  console.error(
    "usage: node scripts/motion_bench.mjs <base url> <scenario[,scenario]> [output.json]",
  );
  process.exit(2);
}
const [width, height] = (process.env.SIZE ?? "1536x730").split("x").map(Number);
const scale = Number(process.env.SCALE ?? 1.25);
const runs = Number(process.env.RUNS ?? 3);

function instrument() {
  const m = { frames: [], work: [], long: [], recording: false };
  window.__bench = m;
  const native = window.requestAnimationFrame.bind(window);
  // time every page callback, so the page's own cost per frame is known
  window.requestAnimationFrame = (cb) =>
    native((t) => {
      const start = performance.now();
      try {
        cb(t);
      } finally {
        if (m.recording) m.work.push(performance.now() - start);
      }
    });
  const tick = (t) => {
    if (m.recording) m.frames.push(t);
    native(tick);
  };
  native(tick);
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) if (m.recording) m.long.push(e.duration);
  }).observe({ type: "longtask", buffered: false });
}

async function record(page, action) {
  await page.evaluate(() => {
    Object.assign(window.__bench, {
      frames: [],
      work: [],
      long: [],
      recording: true,
    });
  });
  await action();
  return page.evaluate(() => {
    const m = window.__bench;
    m.recording = false;
    const gaps = m.frames.slice(1).map((t, i) => t - m.frames[i]);
    return { gaps, work: m.work, long: m.long };
  });
}

function summarise(samples) {
  const gaps = samples.flatMap((s) => s.gaps).sort((a, b) => a - b);
  const work = samples.flatMap((s) => s.work);
  const q = (p) =>
    gaps[Math.min(gaps.length - 1, Math.floor(p * gaps.length))] ?? 0;
  const workPerFrame =
    samples.reduce((sum, s) => sum + s.work.reduce((a, b) => a + b, 0), 0) /
    Math.max(1, gaps.length);
  return {
    frames: gaps.length,
    fps: gaps.length
      ? +(1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)).toFixed(1)
      : 0,
    p50: +q(0.5).toFixed(1),
    p95: +q(0.95).toFixed(1),
    p99: +q(0.99).toFixed(1),
    max: +(gaps.at(-1) ?? 0).toFixed(1),
    dropped: gaps.length
      ? +((gaps.filter((g) => g > 25).length / gaps.length) * 100).toFixed(1)
      : 0,
    scriptPerFrameMs: +workPerFrame.toFixed(2),
    longestCallbackMs: +(work.length ? Math.max(...work) : 0).toFixed(1),
    longTasks: samples.reduce((n, s) => n + s.long.length, 0),
  };
}

const wheel = async (page, steps, dy = 100, every = 50) => {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, dy);
    await page.waitForTimeout(every);
  }
};
const circle = async (page, box, ms = 3000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const a = ((Date.now() - t0) / 1000) * Math.PI * 1.2;
    await page.mouse.move(
      box.x + box.width * (0.5 + 0.35 * Math.cos(a)),
      box.y + box.height * (0.5 + 0.35 * Math.sin(a)),
    );
    await page.waitForTimeout(16);
  }
};
async function signIn(page, user = "engineer") {
  await page.goto(`${base}/sign-in`);
  await page.getByLabel("User name").fill(user);
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.AEROTRACE_DEMO_PASSWORD ?? "");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/sign-in"));
}
const settle = (page, mark) =>
  page
    .waitForFunction(
      (name) => performance.getEntriesByName(name).length > 0,
      mark,
      { timeout: 30000 },
    )
    .then(() => page.waitForTimeout(1500));

/** Each scenario prepares the page, then returns the interaction to measure. */
const SCENARIOS = {
  // v0.4.0 tour: scroll through the drawing chapter, where the line drawing gives way to the rendering
  "studio-sweep": async (page) => {
    await page.goto(`${base}/studio`);
    await settle(page, "aerotrace:studio-first-frame");
    await page.evaluate(() =>
      document.getElementById("drawing")?.scrollIntoView({ block: "start" }),
    );
    await page.evaluate(() => scrollBy(0, -innerHeight * 0.5));
    await page.waitForTimeout(800);
    return () => wheel(page, 30);
  },
  "studio-lean": async (page) => {
    await page.goto(`${base}/studio`);
    await settle(page, "aerotrace:studio-first-frame");
    const box = await page.locator("canvas").first().boundingBox();
    return () => circle(page, box);
  },
  "studio-explode": async (page) => {
    await page.goto(`${base}/studio`);
    await settle(page, "aerotrace:studio-first-frame");
    await page.evaluate(() =>
      document.getElementById("explorer")?.scrollIntoView({ block: "start" }),
    );
    await page.evaluate(() => scrollBy(0, -innerHeight * 0.5));
    await page.waitForTimeout(800);
    return () => wheel(page, 30);
  },
  "explorer-explode": async (page) => {
    await signIn(page);
    await page.goto(`${base}/assets/AT-0042`);
    await settle(page, "aerotrace:explorer-first-frame");
    return async () => {
      await page.getByRole("button", { name: "Explode" }).click();
      await page.waitForTimeout(1800);
      await page.getByRole("button", { name: "Assemble" }).click();
      await page.waitForTimeout(1800);
    };
  },
  "explorer-orbit": async (page) => {
    await signIn(page);
    await page.goto(`${base}/assets/AT-0042`);
    await settle(page, "aerotrace:explorer-first-frame");
    const box = await page.locator("canvas").first().boundingBox();
    return async () => {
      await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5);
      await page.mouse.down();
      for (let i = 0; i <= 120; i++) {
        await page.mouse.move(
          box.x + box.width * (0.3 + 0.4 * (i / 120)),
          box.y + box.height * (0.5 + 0.1 * Math.sin(i / 12)),
        );
        await page.waitForTimeout(16);
      }
      await page.mouse.up();
    };
  },
  // Phase 3.1 lab pages: ?lab=<experiment>; each page sets window.__lab with its own controls
  ...Object.fromEntries(
    [
      "reveal-cursor",
      "reveal-scan",
      "reveal-layers",
      "explode",
      "hologram",
    ].map((name) => [
      `lab-${name}`,
      async (page) => {
        await page.goto(`${base}/lab/motion?experiment=${name}`);
        await page.waitForFunction(() => window.__lab?.ready === true, null, {
          timeout: 30000,
        });
        await page.waitForTimeout(1200);
        const box = await page.locator("[data-stage]").first().boundingBox();
        return () =>
          page
            .evaluate(() => window.__lab.bench())
            .then(() =>
              name.startsWith("reveal") ? circle(page, box) : undefined,
            );
      },
    ]),
  ),
};

const software = process.env.SOFTWARE === "1";
const browser = await chromium.launch({
  headless: false,
  args: software
    ? []
    : ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"],
  env: software
    ? process.env
    : {
        ...process.env,
        GALLIUM_DRIVER: "d3d12",
        LD_LIBRARY_PATH: "/usr/lib/wsl/lib",
        MESA_D3D12_DEFAULT_ADAPTER_NAME: process.env.ADAPTER ?? "Intel",
      },
});
const results = { base, width, height, scale, runs, gpu: null, scenarios: {} };
for (const name of which.split(",")) {
  const scenario = SCENARIOS[name];
  if (!scenario) throw new Error(`unknown scenario ${name}`);
  const samples = [];
  for (let r = 0; r < runs; r++) {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: scale,
    });
    await context.addInitScript(instrument);
    const page = await context.newPage();
    results.gpu ??= await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      const info = gl?.getExtension("WEBGL_debug_renderer_info");
      return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown";
    });
    const action = await scenario(page);
    samples.push(await record(page, action));
    await context.close();
  }
  results.scenarios[name] = summarise(samples);
  console.log(name.padEnd(18), JSON.stringify(results.scenarios[name]));
}
console.log("renderer:", results.gpu);
await browser.close();
if (output) writeFileSync(output, JSON.stringify(results, null, 2));
