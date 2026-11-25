const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  
  await page.goto('http://localhost:5173/?invite=1&to=Grubb', { waitUntil: 'networkidle2' });
  await page.waitForTimeout(1000);
  
  console.log('=== OPEN-INVITE ===');
  const doorBtn = await page.$('[data-testid="guest-door"]');
  console.log('Door button exists:', !!doorBtn);
  
  console.log('\n=== RSVP-GOING ===');
  console.log('Clicking door...');
  await page.click('[data-testid="guest-door"]');
  
  await page.waitForFunction(
    () => window.__door?.getState().phase === 'open',
    { timeout: 2000 }
  );
  console.log('Door opened');
  
  await page.waitForSelector('[data-testid="rsvp-going"]', { timeout: 3000 });
  console.log('RSVP button appeared');
  
  await page.click('[data-testid="rsvp-going"]');
  console.log('Clicked Going');
  
  console.log('\n=== POTLUCK ===');
  await page.waitForSelector('[data-testid="potluck-slot"]', { timeout: 3000 });
  console.log('Potluck appeared');
  
  console.log('\n=== VOTE ===');
  await page.waitForSelector('[data-testid="poll-choice"]', { timeout: 3000 });
  console.log('Vote appeared');
  
  console.log('\n=== WALL ===');
  await page.waitForSelector('[data-testid="post-input"]', { timeout: 3000 });
  console.log('Wall appeared');
  
  console.log('\n=== TONIGHT ===');
  await page.waitForSelector('[data-testid="guest-summary"]', { timeout: 3000 });
  console.log('Tonight appeared');
  
  console.log('\n[x] All 6 steps passed');
  await browser.close();
})();
