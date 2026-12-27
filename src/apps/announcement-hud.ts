import { keyText } from '../core/keyboard';
import { tuneText, type Announcement } from '../runtime/announcements';

/** Bits of paper falling in front of the picture (style « party », docs/183): plain boxes moved by CSS, on no layer of the 3D view. */
function paperConfetti() {
  const sky = document.createElement('div');
  sky.className = 'paper-confetti';
  sky.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 60; i++) {
    const bit = document.createElement('i');
    const spread = (i * 0.618) % 1;
    bit.style.cssText = `left:${(spread * 100).toFixed(1)}%;background:hsl(${(i * 47) % 360} 85% 58%);animation-duration:${(2.6 + (i * 0.37) % 2).toFixed(2)}s;animation-delay:${(-(i * 0.73) % 4).toFixed(2)}s`;
    sky.append(bit);
  }
  return sky;
}

/**
 * Subtitle of the speakers (docs/engine/30): who speaks, the message, the tune written as digits.
 * Shown while the announcement lasts, the latest one on top; read by screen readers (status).
 */
export function mountAnnouncementHud(host: HTMLElement) {
  const box = document.createElement('div');
  box.className = 'announcement';
  box.dataset.announcementHud = '';
  box.setAttribute('role', 'status');
  box.hidden = true;
  const speaker = document.createElement('span');
  speaker.className = 'announcement-speaker';
  const message = document.createElement('p');
  message.className = 'announcement-message';
  const tune = document.createElement('p');
  tune.className = 'announcement-tune';
  box.append(speaker, message, tune);
  host.append(box);
  let shown = '';
  let confetti: HTMLElement | undefined;
  return {
    /** Shows the latest announcement, or hides the subtitle; returns the id shown ('' for none). */
    update(current: readonly Announcement[]) {
      const latest = current[0];
      // Redrawn when the message changes too (two messages of one reaction in a row); the id alone is returned.
      const key = latest ? `${latest.entity.id}|${latest.style ?? ''}|${latest.message}` : '';
      const id = latest?.entity.id ?? '';
      if (key === shown) return id;
      shown = key;
      box.hidden = !latest;
      box.dataset.style = latest?.style === 'party' ? 'title' : latest?.style ?? 'subtitle';
      confetti?.remove();
      confetti = latest?.style === 'party' ? paperConfetti() : undefined;
      if (confetti) host.append(confetti);
      if (latest) {
        speaker.hidden = latest.style !== undefined && latest.style !== 'note';
        speaker.textContent = `🔊 ${latest.entity.label}`;
        message.textContent = keyText(latest.message);
        tune.textContent = tuneText(latest.tones);
        tune.hidden = !latest.tones;
      }
      return id;
    },
    dispose() {
      confetti?.remove();
      box.remove();
    },
  };
}
