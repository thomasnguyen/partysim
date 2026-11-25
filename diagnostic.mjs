import puppeteer from 'puppeteer';
import { spawn } from 'child_process';
import { promisify } from 'util';

const sleep = promisify(setTimeout);

// Start dev server
const devServer = spawn('npm', ['run', 'dev'], {
  cwd: '/Users/thomasnguyen/Desktop/hauntplan-kiro',
  stdio: 'ignore'
});

// Wait for server to boot
await sleep(5000);

let browser;
try {
  browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();

  await page.goto('http://localhost:5173/?invite=1&to=Grubb', { waitUntil: 'networkidle2' });
  await page.waitForTimeout(1000);

  console.log('\n=== DIAGNOSTIC START ===\n');

  const btn = await page.$('[data-testid="guest-door"]');
  console.log('✓ Button exists:', !!btn);

  const doorAvailable = await page.evaluate(() => typeof window.__door !== 'undefined');
  console.log('✓ Door store available:', doorAvailable);

  const initialPhase = await page.evaluate(() => window.__door?.getState().phase || 'unknown');
  console.log('✓ Initial door phase:', initialPhase);

  const disabled = await page.$eval('[data-testid="guest-door"]', (el) => el.disabled);
  console.log('✓ Button disabled:', disabled);

  console.log('→ Clicking door...');
  await page.click('[data-testid="guest-door"]');
  await page.waitForTimeout(100);

  const phaseAfterClickImmediate = await page.evaluate(() => window.__door?.getState().phase || 'unknown');
  console.log('✓ Door phase 100ms after click:', phaseAfterClickImmediate);

  await page.waitForTimeout(400); // total 500ms

  const phaseAfterWait = await page.evaluate(() => window.__door?.getState().phase || 'unknown');
  console.log('✓ Door phase 500ms after click:', phaseAfterWait);

  const guestCardVisible = await page.waitForSelector('[data-testid="guest-page"]:not(.is-hidden)', { timeout: 3000 }).then(() => true).catch(() => false);
  console.log('✓ Guest card appeared:', guestCardVisible);

  if (!guestCardVisible) {
    const cardHidden = await page.$eval('[data-testid="guest-page"]', (el) => el.classList.contains('is-hidden'));
    const cinematicActive = await page.evaluate(() => window.__toyStore?.getState().cinematic);
    console.log('\n⚠ Debugging:');
    console.log('  - Card has is-hidden class:', cardHidden);
    console.log('  - Cinematic active:', cinematicActive);
    console.log('  - Final door phase:', phaseAfterWait);
  }

  console.log('\n=== DIAGNOSTIC END ===\n');

  await browser.close();
  devServer.kill();
  process.exit(0);
} catch (err) {
  console.error('Error:', err);
  if (browser) await browser.close();
  devServer.kill();
  process.exit(1);
}
