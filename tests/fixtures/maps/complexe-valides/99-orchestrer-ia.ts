// Complexe, the five AIs in Orchestrer (lot ORCH-IA, docs/124): each AI has her own mood that a
// reaction can wait for and read. When Roux becomes vexed (R-01 said « Non » to her crate, in her
// dialogue « Roux veut une caisse »), Gris notices it; then, if Rouge is still proud of her
// welcome, Rouge calls Roux to order and becomes annoyed; else Bleu calms things down.
//
// Lot ORCH-IA-2 (docs/124 § 2): each AI's affection and phone words in Orchestrer too. Write
// « merci » twice to Roux on the phone (C, choose « Roux »): her affection reaches 60, she says so;
// then Bleu speaks according to what she heard herself (« merci » written to her, or not).
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export default {
  reactions: [
    { id: 'ia-roux-vexee', label: 'Gris voit que Roux boude', group: 'IA', once: true,
      when: [{ on: 'mood-becomes', who: 'roux', mood: 'sulky' }],
      do: [
        { do: 'wait', seconds: 2 }, { do: 'zia', who: 'gris', text: 'Roux boude. Tu lui as dit non, R-01 ?', mood: 'curious' },
        { do: 'wait', seconds: 4 },
        { do: 'if', if: { mode: 'all', terms: [{ ziaMood: 'proud', is: true, who: 'noir' }] },
          then: [{ do: 'zia', who: 'noir', text: 'Roux, on ne boude pas en service.', mood: 'angry' }],
          else: [{ do: 'zia', who: 'bleu', text: 'Laisse-lui un peu de temps, ça passera.', mood: 'concerned' }] },
      ] },
    { id: 'ia-roux-adore', label: 'Roux t’adore (affection 60)', group: 'IA', once: true,
      when: [{ on: 'affection-reaches', who: 'roux', compare: 'at-least', value: 60 }],
      do: [
        { do: 'wait', seconds: 2 }, { do: 'zia', who: 'roux', text: 'Toi, tu es mon robot préféré !', mood: 'happy' },
        { do: 'wait', seconds: 3 },
        { do: 'if', if: { mode: 'all', terms: [{ ziaHeard: '#merci', compare: 'at-least', value: 1, who: 'bleu' }] },
          then: [{ do: 'zia', who: 'bleu', text: 'Moi aussi, tu m’as dit merci. On fait une bonne équipe.', mood: 'happy', affection: 5 }],
          else: [{ do: 'zia', who: 'bleu', text: 'Et moi ? Tu ne m’as même pas dit merci.', mood: 'sulky', affection: -5 }] },
      ] },
  ],
} satisfies ComplexePart;
