const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  
  await page.goto('http://localhost:5173/?invite=1&to=Grubb', { waitUntil: 'networkidle2' });
  await page.waitForTimeout(1000);
  
  console.log('Clicking door...');
  await page.click('[data-testid="guest-door"]');
  
  // Wait for phase to transition from 'closed' to 'opening' to 'open'
  await page.waitForFunction(
    () => window.__door?.getState().phase === 'open',
    { timeout: 2000 }
  );
  
  console.log('Door phase is now:', await page.evaluate(() => window.__door?.getState().phase));
  console.log('Guest card visible:', await page.$('[data-testid="guest-page"]:not(.is-hidden)') ? true : false);
  
  // Now try RSVP
  const rsvpBtn = await page.$('[data-testid="rsvp-going"]');
  console.log('RSVP button exists:', !!rsvpBtn);
  
  await browser.close();
})();
