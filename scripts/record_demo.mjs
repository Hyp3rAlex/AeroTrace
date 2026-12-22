#!/usr/bin/env node
// Records the 90-second demo of docs/DEMO.md as a WebM video, with the project's pinned Playwright.
//
// Usage: node scripts/record_demo.mjs <base url> <demo password> <output.webm>
//
// Run it against a separate stack with the synthetic demo data (scripts/e2e.sh's or another Compose project), never
// against a stack whose records matter: it only reads, but a recording should not depend on that. It signs in as the
// demo reviewer, who may read every screen. The caption strip at the bottom is added by this script and says so in
// its first scene; everything else on screen is the application as it runs.
import { copyFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = await import(join(root, 'frontend/node_modules/@playwright/test/index.mjs'));

const [base, password, output] = process.argv.slice(2);
if (!base || !password || !output) {
  console.error('usage: node scripts/record_demo.mjs <base url> <demo password> <output.webm>');
  process.exit(2);
}
const size = { width: 1280, height: 720 };
const folder = mkdtempSync(join(tmpdir(), 'aerotrace-demo-'));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: size, recordVideo: { dir: folder, size }, colorScheme: 'light' });
const page = await context.newPage();
const started = Date.now();

async function caption(text) {
  console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)} s  ${text}`);
  await page.evaluate((t) => {
    let strip = document.getElementById('demo-caption');
    if (!strip) {
      strip = document.createElement('div');
      strip.id = 'demo-caption';
      strip.setAttribute('aria-hidden', 'true');
      Object.assign(strip.style, {
        position: 'fixed', left: '50%', bottom: '18px', transform: 'translateX(-50%)', zIndex: '99999',
        maxWidth: '80%', padding: '8px 14px', borderRadius: '6px', pointerEvents: 'none',
        background: 'rgba(16, 22, 27, 0.88)', color: '#f4f6f8', font: '500 15px/1.35 system-ui, sans-serif',
        textAlign: 'center',
      });
      document.body.append(strip);
    }
    strip.textContent = t;
  }, text);
}
const pause = (ms) => page.waitForTimeout(ms);
async function open(path, heading) {
  await page.goto(base + path);
  await page.getByRole('heading', { level: 1, name: heading }).waitFor({ timeout: 30000 });
}
async function glide(distance) {
  // one smooth scroll; wheel steps would each wait for a frame of the software renderer
  await page.evaluate((d) => scrollBy({ top: d, behavior: 'smooth' }), distance);
}

// 0 to 10 s: the tour and its assembly sweep
await open('/studio', 'Trace every requirement to its evidence.');
await caption('Aerospace Studio, the product tour. Synthetic demo data; captions added by the recording script.');
await pause(3500);
await glide(900);
await caption('The model is generated in code. Its parts are the components that the records describe.');
await pause(2500);

// 10 to 25 s: a part, its requirement and the measured value against the tolerance
await open('/sign-in', 'Sign in');
await page.getByLabel('User name').fill('reviewer');
await page.getByLabel('Password', { exact: true }).fill(password);
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'));
await open('/assets/AT-0042?component=CMP-0002', 'Turbofan display assembly');
await caption('Fan rotor: inspection INS-0002 measured 1.94 mm against a limit of 1.20 to 1.80 mm.');
await pause(4000);
const slider = page.getByRole('slider').first();
await slider.focus();
for (let i = 0; i < 30; i++) {
  await page.keyboard.press('ArrowRight');
  await pause(60);
}
await caption('The exploded view keeps the selection. Status always has text, never colour alone.');
await pause(3500);

// 25 to 40 s: the finding and its independent review
await open('/findings/QA-0001', 'Fan tip clearance above limit');
await caption('The finding QA-0001 traces back to the requirement and the failed inspection.');
await pause(4500);
await open('/reviews/REV-0001', 'Missing witness marks on casing flange');
await caption('A second person reviews the evidence before and after the corrective action.');
await pause(5000);

// 40 to 55 s: traceability and planning
await open('/traceability', 'Requirements and evidence');
await caption('The matrix: every requirement with its evidence. Missing evidence is shown, not hidden.');
await pause(4000);
await page.getByRole('link', { name: 'Graph', exact: true }).click();
await page.waitForURL(/\/traceability\/graph/);
await pause(3000);
await open('/planning', 'Planning overview');
await caption('Planning: what is due next, and a risk matrix whose cells open the risks they count.');
await pause(4500);

// 55 to 75 s: the controlled regression, red then green
await open('/verification/VRN-1001', 'Software verification');
await caption('A defect made on purpose: run 50836859330 failed one boundary test; the later stages were skipped or not run.');
await pause(6000);
await open('/verification/VRN-1002', 'Software verification');
await caption('The fix: run 50837362132 passed. Both runs are imported evidence from GitHub Actions.');
await pause(5500);

// 75 to 90 s: architecture, scope and limits
await open('/studio#architecture', 'Trace every requirement to its evidence.');
await page.locator('#architecture').scrollIntoViewIfNeeded();
await caption('Java 21 and Spring Boot, PostgreSQL 17, Angular 22 and Three.js. Private repository; nothing is deployed.');
await pause(5000);
await caption('Not verified: real phones, WebKit, real graphics hardware, a screen reader. Details in STATUS.md.');
await pause(5000);

const video = page.video();
await context.close();
await browser.close();
copyFileSync(await video.path(), output);
console.log(`recorded ${((Date.now() - started) / 1000).toFixed(1)} s to ${output}`);
for (const f of readdirSync(folder)) rmSync(join(folder, f));
rmSync(folder, { recursive: true });
