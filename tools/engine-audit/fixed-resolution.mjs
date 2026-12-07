/**
 * The adaptive resolution is on by default (ADR 0130) and headless Chromium draws slowly: left
 * on, the pixels of a measure would depend on the machine that takes it. Every page this browser
 * opens starts with the option switched off, so a measure draws at the resolution of its profile
 * (docs/03: never in the normal test). `first-launch.mjs` does not use it: it measures a first
 * visit as it is.
 */
export function fixedResolution(browser) {
  const open = browser.newContext.bind(browser);
  browser.newContext = async options => {
    const context = await open(options);
    await context.addInitScript(() => {
      try { localStorage.setItem('agi-r-adaptive-resolution', 'off'); } catch { /* a page without storage */ }
    });
    return context;
  };
  return browser;
}
