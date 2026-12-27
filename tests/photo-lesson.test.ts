import { describe, expect, it } from 'vitest';
import { LESSON_DONE_SECONDS, PhotoLesson, photoLessonText } from '../src/runtime/photo-lesson';
import { capabilityOpsOf } from '../src/content/level-settings';

describe('leçon de photo (docs/198)', () => {
  it('suit le joueur : passer en vue du robot, viser, puis retrouver sa photo', () => {
    const lesson = new PhotoLesson();
    const base = { taught: true, usable: true, folded: false, firstPerson: false, photos: 0, seconds: 10 };
    expect(lesson.step({ ...base, taught: false })).toBeUndefined();
    expect(lesson.step(base)).toBe('view');
    expect(lesson.step({ ...base, firstPerson: true })).toBe('shoot');
    expect(lesson.step(base)).toBe('view');
    // Folded, its head does not turn: it stands up first.
    expect(lesson.step({ ...base, folded: true, firstPerson: true })).toBe('stand');
    // Another thing has the screen: the lesson waits.
    expect(lesson.step({ ...base, usable: false })).toBeUndefined();
    expect(lesson.step({ ...base, taught: false, photos: 1, seconds: 20 })).toBe('done');
    expect(lesson.step({ ...base, taught: false, photos: 1, seconds: 20 + LESSON_DONE_SECONDS })).toBeUndefined();
  });

  it('dit les touches au clavier et les boutons au doigt', () => {
    expect(photoLessonText('view', false)).toContain('[A]');
    expect(photoLessonText('shoot', false)).toContain('[E]');
    for (const step of ['stand', 'view', 'shoot', 'done'] as const) expect(photoLessonText(step, true)).not.toMatch(/\[/);
  });

  it('n’est proposée que pour l’appareil photo', () => {
    expect(capabilityOpsOf('camera')).toContain('teach');
    expect(capabilityOpsOf('lamp')).not.toContain('teach');
  });
});
