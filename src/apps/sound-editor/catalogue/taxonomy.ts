/** UCS-AGIR v1: semantic classifications, independent of how a sound is made. Lab only. */
export const CATEGORIES = {
  MEC: 'Mécanique', MAC: 'Machines', ELE: 'Électricité', PNE: 'Pneumatique / hydraulique',
  ROB: 'Robotique', ACC: 'Portes et accès', IMP: 'Impacts', MAT: 'Matières',
  DIG: 'Informatique', SIG: 'Signalisation', OPT: 'Optique et énergie', AMB: 'Ambiances', COM: 'Communication', PAR: 'Parlé',
} as const;
export type Category = keyof typeof CATEGORIES;
export const SUBCATEGORIES: Record<Category, readonly string[]> = {
  MEC: ['ressort','outil','frottement','cliquet','engrenage','verrou','mecanisme'],
  MAC: ['machine','moteur','convoyeur','ventilation','pompe'],
  ELE: ['contact','energie','arc','transformateur','defaut'],
  PNE: ['air','verin','vanne','hydraulique'],
  ROB: ['actionneur','pince','chenille','articulation'],
  ACC: ['porte','verrou','sas'],
  IMP: ['choc','metal','verre','bois','souple','chute'],
  MAT: ['metal','verre','bois','mineral','souple','roulement','frottement'],
  DIG: ['interface','parasite','calcul','memoire','transmission','bios'],
  SIG: ['signal','alerte','validation','erreur','attente'],
  OPT: ['energie','laser','scanner','projecteur'],
  AMB: ['salle','usine','fluide','vibration'],
  PAR: ['Voyelles orales','Voyelles nasales','Semi-voyelles','Consonnes'],
  COM: ['signal','radio','vocalisation','zia'],
};
export const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const SYNONYMS: Record<string, string> = {
  relais:'relay contact switch commutation', moteur:'motor engine servo', verin:'cylinder piston air',
  porte:'door sas gate', panne:'fault error defaut glitch', usine:'factory machine industrial',
  metal:'steel acier tole plate tin', boucle:'loop continu running', robot:'robotique servo actionneur',
  laser:'optique beam scanner', bip:'beep signal tone', cliquet:'ratchet tick', ventilateur:'fan ventilation',
  choc:'impact hit slam', ressort:'spring', bois:'wood', verre:'glass', souffle:'air hiss pneuma',
  demarrage:'start powerup allumage', arret:'stop extinction shutdown', alarme:'alarm alert alerte',
};
export function searchTerms(value: string) {
  return normalize(value).split(/\s+/).filter(Boolean).map(word => {
    const group = Object.entries(SYNONYMS).find(([key,words]) => key === word || words.split(' ').includes(word));
    return group ? [group[0],...group[1].split(' ')] : [word];
  });
}
