import { tuneText, type Announcement } from '../runtime/announcements';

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
      box.dataset.style = latest?.style ?? 'subtitle';
      if (latest) {
        speaker.hidden = latest.style === 'title';
        speaker.textContent = `🔊 ${latest.entity.label}`;
        message.textContent = latest.message;
        tune.textContent = tuneText(latest.tones);
        tune.hidden = !latest.tones;
      }
      return id;
    },
    dispose() {
      box.remove();
    },
  };
}
