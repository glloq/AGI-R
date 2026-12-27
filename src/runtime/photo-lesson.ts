/**
 * The photo lesson (docs/198, greg 2026-12-27: « il va falloir expliquer mieux comment prendre des
 * photos en passant par la première personne pour cibler »): one sentence that follows what the
 * player does, until the first photo is taken. Asked by a reaction (« Montrer comment s'en servir »).
 */
export type PhotoLessonStep = 'stand' | 'view' | 'shoot' | 'done';

/** How long the last sentence stays, once the photo is taken (s). */
export const LESSON_DONE_SECONDS = 9;

const WORDS: Readonly<Record<PhotoLessonStep, readonly [keyboard: string, touch: string]>> = {
  // Folded, R-01 is seen through its own eyes already, but its head does not turn.
  stand: [
    'Photo : dépliez R-01 avec [2]. Replié, il ne peut pas lever la tête pour viser.',
    'Photo : dépliez R-01 avec le bouton allumé, en haut à gauche. Replié, il ne peut pas lever la tête pour viser.',
  ],
  view: [
    'Photo : appuyez sur [A] pour voir par les yeux de R-01.',
    'Photo : touchez le bouton allumé, à gauche, pour voir par les yeux de R-01.',
  ],
  shoot: [
    'Photo : visez en glissant la souris, reculez si le sujet dépasse du cadre orange, puis [E].',
    'Photo : visez en glissant le doigt, reculez si le sujet dépasse du cadre orange, puis touchez le bouton rouge.',
  ],
  done: [
    'Photo prise ! Elle reste en haut à droite : cliquez dessus pour l’agrandir. [A] : vue de dehors.',
    'Photo prise ! Elle reste en haut à droite : touchez-la pour l’agrandir. Bouton de gauche : vue de dehors.',
  ],
};
export const photoLessonText = (step: PhotoLessonStep, touch: boolean) => WORDS[step][touch ? 1 : 0];

/** Follows the lesson of a play: the step to show now, or nothing. */
export class PhotoLesson {
  private taught = false;
  private photos = 0;
  private until = 0;

  step(now: { readonly taught: boolean; readonly usable: boolean; /** Folded, in a level where it can stand up. */ readonly folded: boolean; readonly firstPerson: boolean; readonly photos: number; readonly seconds: number }): PhotoLessonStep | undefined {
    if (this.taught && !now.taught && now.photos > this.photos) this.until = now.seconds + LESSON_DONE_SECONDS;
    this.taught = now.taught;
    this.photos = now.photos;
    if (now.taught && now.usable) return now.folded ? 'stand' : now.firstPerson ? 'shoot' : 'view';
    return now.seconds < this.until ? 'done' : undefined;
  }
}
