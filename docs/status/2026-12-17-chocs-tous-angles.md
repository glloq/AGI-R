# Chocs du robot sous tous les angles (2026-12-17)

Demande de greg : les sons de choc de R-01 ne partaient que contre un mur ou un objet pris de face ; ils doivent partir sous tous les angles et en marche arrière, et les sons du robot doivent apparaître dans l'onglet Sons.

## Fait

- `src/runtime/world.ts` : un choc = la part du trajet perdue d'un coup contre l'obstacle, axe par axe (`BUMP_SHARE` 0,2, environ 12° du mur). Un mur pris en biais arrête un seul axe et le robot glisse le long : le choc part à l'arrivée, puis plus rien en longeant. Même chose en marche arrière et contre un objet. `bumpStrength` (0,3 en frôlant à 1 de face) règle le volume du choc ; `bumpedEntity` est cherché dans la direction de l'axe bloqué.
- `src/content/sound-cues.ts` : deux sons du robot dans `ACTION_SOUNDS`, `bump` (choc) et `landing` (atterrissage dur), d'origine `thud`. Champ optionnel existant : pas de montée de schéma.
- `src/apps/session.ts` : « Aucun son » coupe ces chocs ; un son du niveau remplace le choc de la matière (le gag de la carcasse reste) ; sinon comme avant (matière + gag).
- Onglet Sons, nœud « Robot · actions, chocs, roulement » : lignes « Choc du robot contre un obstacle » et « Atterrissage dur du robot » (l'écoute d'origine joue un choc métal + gag), et un bouton « Roulement et chocs par matière » vers l'onglet Matières.
- Tests : `tests/audio-v2-materials.test.ts` (angles 0-70°, avant/arrière, caisse), `tests/drive.test.ts` (le biais fait maintenant un choc), e2e `sounds-editor.spec.ts`.

## À tester en direct

- Complexe : foncer dans un mur en biais, de côté, en marche arrière, et dans une caisse : un choc à chaque arrivée, aucun en longeant le mur.
- Sons → Robot : les deux nouvelles lignes, « Écouter », « Aucun son », puis rejouer.
