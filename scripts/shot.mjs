// Headless screenshot of the homepage for visual checks.
//   timeout 120 node scripts/shot.mjs
// Env: OUT=<png> (default scripts/out/home.png), DARK=1 (dark theme), HOLD=<ms> (wait before the shot),
//   WIDTH/HEIGHT (viewport, default 1400x900), URL (default http://localhost:3000/),
//   TUNE=1 (open with ?tune=1 so the loader tuner panel is in the shot), LOADER=1 (shoot the loading screen
//   instead of waiting for it to close), TWEAK='<js>' (run before the shot), PROBE='<js returning a value>'.
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: Number(process.env.WIDTH || 1400), height: Number(process.env.HEIGHT || 900) });
page.on('console', m => { if (/error|fail/i.test(m.text())) console.log('CONSOLE:', m.text().slice(0, 300)); });
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
page.on('requestfailed', r => console.log('REQFAIL:', r.url()));
const base = process.env.URL || 'http://localhost:3000/';
await page.goto(process.env.TUNE ? `${base}?tune=1` : base, { waitUntil: 'networkidle0', timeout: 60000 });
if (process.env.DARK) await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); });
if (!process.env.LOADER && !process.env.TUNE) {
  // The page-load gate closes on a flower bloom; wait for it to go (a few seconds at most).
  await page.waitForFunction(() => !document.querySelector('.loader'), { timeout: 30000 }).catch(() => console.log('LOADER: still open'));
}
if (process.env.TWEAK) await page.evaluate((code) => { new Function(code)(); }, process.env.TWEAK);
await new Promise(r => setTimeout(r, Number(process.env.HOLD || 500)));
mkdirSync('scripts/out', { recursive: true });
await page.screenshot({ path: process.env.OUT || 'scripts/out/home.png' });
if (process.env.PROBE) console.log('PROBE:', JSON.stringify(await page.evaluate((code) => new Function(code)(), process.env.PROBE)));
await browser.close();
