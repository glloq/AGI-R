import { chromium } from '@playwright/test';

const browser = await chromium.launch({
  executablePath: process.env.AGI_R_CHROMIUM,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 840 } });
  await page.goto(process.argv[2] ?? 'http://127.0.0.1:5173/studio/?page=studio&scene=noir&atelier=sons');
  const map = page.locator('.sound-map');
  await map.waitFor({ timeout: 60_000 });
  await map.locator('.sound-pins button').first().waitFor();
  await map.evaluate(element => {
    const counts = { markerAdds: 0, canvasResizes: 0 };
    const observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'childList') counts.markerAdds += record.addedNodes.length;
        else counts.canvasResizes++;
      }
    });
    observer.observe(element.querySelector('.sound-pins'), { childList: true });
    observer.observe(element.querySelector('canvas'), { attributes: true, attributeFilter: ['width', 'height'] });
    element.auditCounts = counts;
  });
  const box = await map.boundingBox();
  await page.mouse.move(box.x + 30, box.y + 35);
  await page.mouse.down();
  await page.mouse.move(box.x + 220, box.y + 105, { steps: 30 });
  await page.mouse.up();
  const counts = await map.evaluate(element => ({ ...element.auditCounts, markers: element.querySelectorAll('.sound-pins button').length }));
  console.log(JSON.stringify({ chromium: browser.version(), pointerSteps: 30, ...counts }, null, 2));
} finally {
  await browser.close();
}
