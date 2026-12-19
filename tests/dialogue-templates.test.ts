import { describe, expect, it } from 'vitest';
import { DIALOGUE_TEMPLATES, dialogueFromTemplate } from '../src/content/dialogue-templates';
import { dialoguesSchema } from '../src/content/dialogues';
import { incomingCounts } from '../src/content/dialogue-edit';

describe('ZIA-NOEUDS-7 : conversations en un clic', () => {
  it('chaque modèle donne un dialogue valide, à l’IA choisie, avec un nom libre', () => {
    let room: { dialogues: ReturnType<typeof dialogueFromTemplate>[] } = { dialogues: [] };
    for (const template of DIALOGUE_TEMPLATES) {
      const made = dialogueFromTemplate(room as never, template.id, 'bleu')!;
      expect(made.who).toBe('bleu');
      room = { dialogues: [...room.dialogues, made] };
    }
    expect(dialoguesSchema.safeParse(room.dialogues).success).toBe(true);
    const again = dialogueFromTemplate(room as never, 'bonjour', 'zia')!;
    expect(again.who).toBeUndefined();
    expect(again.id).not.toBe(room.dialogues[0]!.id);
  });
  it('oui / non : deux branches qui rejoignent la même fin', () => {
    const made = dialogueFromTemplate({ dialogues: [] }, 'oui-non')!;
    expect(incomingCounts(made).get('fin')).toBe(2);
  });
});
