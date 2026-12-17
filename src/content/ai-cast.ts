/**
 * The cast of the level's AIs (lot IA-1, docs/96; greg 2026-12-17): ZIA and four other
 * personalities, each with her own colours and face. The logic of ZIA stays as it is; a screen
 * says which of them it shows (`entity.zia.who`, absent: ZIA). Pure data, shared by the schema,
 * the Lab and the view. The faces come from greg's bench « ZIA Lab V18 »
 * (`rendering/console/cast-painter.ts`).
 */

export const aiCastIds = ['zia', 'noir', 'bleu', 'gris', 'roux'] as const;
export type AiCastId = (typeof aiCastIds)[number];

/** How a face draws its eyes and its lower part. */
export type AiFaceStyle = 'zia' | 'moustache' | 'cat';

export interface AiCastMember {
  readonly id: AiCastId;
  /** Name shown in the Lab and above her messages. */
  readonly name: string;
  /** greg's word for her colour. */
  readonly colour: string;
  /** Short role, under her name. */
  readonly role: string;
  readonly ink: string;
  readonly background: string;
  readonly style: AiFaceStyle;
}

export const aiCast: Readonly<Record<AiCastId, AiCastMember>> = {
  zia: { id: 'zia', name: 'ZIA', colour: 'vert', role: 'IA · coordination', ink: '#a6ff3a', background: '#041a0b', style: 'zia' },
  noir: { id: 'noir', name: 'Chef', colour: 'noir', role: 'Humain · direction', ink: '#f4b4aa', background: '#391c23', style: 'moustache' },
  bleu: { id: 'bleu', name: 'Maintenance', colour: 'bleu', role: 'Humain · technique', ink: '#91c8ff', background: '#14273c', style: 'moustache' },
  gris: { id: 'gris', name: 'Chat gris', colour: 'gris', role: 'Chat · observation', ink: '#d9e3e7', background: '#29343b', style: 'cat' },
  roux: { id: 'roux', name: 'Chat roux', colour: 'roux', role: 'Chat · initiative', ink: '#ffc17e', background: '#38291c', style: 'cat' },
};

/** Who a screen shows: its `who`, ZIA when absent. */
export const castOf = (zia: { readonly who?: AiCastId | undefined } | undefined): AiCastId => zia?.who ?? 'zia';
