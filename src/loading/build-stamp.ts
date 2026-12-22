/**
 * Build stamp (docs/90, greg 2026-12-13): a small line in the bottom-right corner of the game and the
 * Lab, « AGI-R v1790 · efec6f8 », so that greg can say which version he is testing. The number counts
 * the commits of main's line (it grows at each merge); a branch preview adds its branch. Written by
 * vite.config.ts at the build: nothing is fetched.
 */
declare const __AGI_R_STAMP__: { number: number | null; commit: string; branch: string; date: string };

export function stampText(stamp = __AGI_R_STAMP__) {
  const version = stamp.number ? `v${stamp.number} · ${stamp.commit}` : stamp.commit;
  return stamp.branch && stamp.branch !== 'main' ? `Aperçu ${stamp.branch} · ${version}` : `AGI-R ${version}`;
}

/** In the Lab's status bar, the build's date too: greg knows which version is online (docs/159). */
export const labStampText = (stamp = __AGI_R_STAMP__) => (stamp.date ? `${stampText(stamp)} · ${stamp.date}` : stampText(stamp));

export function mountBuildStamp(doc: Document = document) {
  const line = doc.createElement('div');
  line.className = 'agi-r-build-stamp';
  line.textContent = stampText();
  line.title = `Construit le ${__AGI_R_STAMP__.date}`;
  line.setAttribute('aria-hidden', 'true');
  line.style.cssText = 'position:fixed;right:4px;bottom:2px;z-index:2147483000;pointer-events:none;user-select:none;'
    + 'font:10px/1.2 ui-monospace,monospace;color:rgba(235,240,232,.55);text-shadow:0 0 2px #000,0 0 2px #000';
  doc.body.append(line);
  return line;
}

if (typeof document !== 'undefined' && document.body) mountBuildStamp();
else if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => mountBuildStamp(), { once: true });
