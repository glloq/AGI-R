// Complexe, the five AIs in Orchestrer (lot ORCH-IA, docs/124): each AI has her own mood that a
// reaction can wait for and read. When Roux becomes vexed (R-01 said « Non » to her crate, in her
// dialogue « Roux veut une caisse »), Gris notices it; then, if Rouge is still proud of her
// welcome, Rouge calls Roux to order and becomes annoyed; else Bleu calms things down.
import type { ComplexePart } from '../commun';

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
  ],
} satisfies ComplexePart;
