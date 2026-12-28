# ADR 0073 — La phrase écrit des blocs, le Studio relit le câblage : « Scratch » comme façon d'écrire, pas comme moteur

Date : 2026-12-04. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel) ; non qualifié matériel ; aucun auteur humain ne l'a encore essayé.

## Contexte

La critique [docs/44](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/44-critique-automatiser.md) a mesuré l'atelier « Automatiser » sur quatorze besoins courants : la phrase « Quand… alors… » n'en servait que cinq. Les autres demandaient de connaître un bloc, de le trouver dans la palette, de le régler dans l'inspecteur et de tirer des fils. Trois défauts de lecture s'y ajoutaient : un nœud disait son type et non son réglage (« Comparateur » au lieu de « ≥ 3 »), le graphe ne se relisait pas d'un trait à travers portes et durées, et il manquait de hauteur sur un écran de 1024 × 600.

La demande visait « la logique de Scratch et le dessin de Node-RED ». Deux voies répondaient à la première moitié :

1. **Un second modèle** : des scripts empilés, stockés dans la salle, évalués par un interprète à côté du circuit de signaux.
2. **Une façon d'écrire** : la phrase s'allonge (conditions, seuil, durée, mémoire, « sinon ») et se **compile** en blocs et en fils du circuit existant.

La première voie coûte un format (migration), un second évaluateur à garder en parité avec le premier, deux explications « Pourquoi ? », et la question de ce qui se passe quand l'auteur retouche à la main un fil posé par un script. Les règles du dépôt demandent un seul runtime partagé par le Player, le Studio et le Lab, et aucun code arbitraire dans les contenus.

## Décision

1. **La phrase est un compilateur, pas un langage stocké.** `writeRule(room, rule)` (`src/content/wiring-rules.ts`) reçoit une règle — une à quatre conditions jointes par un même « et » ou « ou », une à quatre actions, une action « sinon » — et écrit des `links` et des blocs en coulisses, en **une** étape d'annulation. Le format des salles ne change pas (schéma v31) ; aucun type de bloc n'est ajouté.
2. **Ce que la phrase sait dire, bloc par bloc.**

   | Dans la phrase | Bloc posé |
   |---|---|
   | « est inactif », « n'est pas… » | `not`, une fois par signal |
   | « vaut », « vaut au moins », « vaut au plus », « est entre » | `compare` ; la même question posée au même nombre reprend le même bloc |
   | « a été déclenché N fois » (2 à 16) | `sequence` de N pas identiques |
   | « depuis N s » | `signal-timer` en mode `hold` |
   | condition de plus, « et » / « ou » | une porte `and` / `or` à deux entrées par condition ajoutée, en chaîne |
   | « pendant N s » | `signal-timer` en mode `pulse` |
   | « et le garder » | `latch`, la condition sur `set` |
   | « en l'inversant à chaque fois » | `latch`, la condition sur `toggle` |
   | « à X sinon Y » | `to-number` |
   | « sinon » | `not` de la condition entière, qui commande l'autre action |

3. **Une seule source pour les textes : la relecture du câblage.** `src/content/wiring-reading.ts` relit un fil en remontant les blocs (`sentenceOf`, `conditionText`, `ruleSentences`). La barre d'état après « Relier », le fil sélectionné, et la vue « Règles » disent tous ce que ce module lit dans la salle. **Rien ne retient qu'une phrase a posé tel bloc** : un montage fait à la main, par la palette ou par la phrase se relit de la même façon. La relecture applique les lois de De Morgan à une porte inversée et met des parenthèses quand « et » et « ou » se mêlent ou qu'une durée porte sur un groupe.
4. **La disposition du graphe reste calculée** (ADR 0071). Ce qui améliore la lecture est écrit sur le nœud : son réglage (`mechanismSummary`, `src/content/mechanism-summary.ts`), à la place du nom de son type.
5. **Comprendre sans quitter l'atelier.** La vue « Règles » liste les phrases par énigme, avec en tête ce qui semble inachevé (`wiringWarnings` : entrée jamais reliée, bloc dont le résultat ne sert à rien) ; « Pourquoi ce nœud ? », pendant le test, montre à côté du graphe l'explication qui existait déjà dans le Studio (`whyBlock`), chargée à la demande.
6. **Retirer un bloc recoud le fil** quand le bloc n'avait qu'une entrée reliée et que sa source convient à ce qu'il commandait (`removeBlock`). C'est le geste inverse d'« insérer sur le fil » (ADR 0071, point 15).

## Conséquences

- La phrase sert neuf des quatorze besoins de [docs/44 § 5](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/44-critique-automatiser.md) (cinq avant) : s'y ajoutent « trois appuis », « à chaque passage, inverser », « le levier au cran 3 » et le code à trois molettes ; « A et B » passe de deux phrases à une.
- Le moteur n'a pas changé : aucun évaluateur, aucune boucle, aucun rendu de plus. Le coût en jeu d'une règle est celui de ses blocs (ADR 0072).
- Chaque morceau de phrase coûte un objet et un ou deux fils dans le plafond de la salle (150 objets, 150 fils). Le budget est désormais affiché dans l'atelier.
- Le code de l'atelier grossit : le module `automation-editor` passe de 55,7 à 80,5 ko (20,0 à 28,3 ko gzip), chargé seulement à l'ouverture de l'atelier.
- Une phrase longue prend des lignes sur le graphe ; « Graphe en grand » réduit la vue 3D à une vignette pour compenser.

## Limites

- **Une règle ne se modifie pas depuis sa phrase** (A8 de docs/44, non fait) : c'est la contrepartie du point 3. On coupe le fil, on règle le bloc, ou on récrit la règle. *Levé depuis pour les réglages, la cible et la suppression par l'[ADR 0075](0075-retoucher-une-regle-c-est-modifier-le-bloc-lu.md) : la relecture nomme le bloc de chaque réglage, et c'est lui qui est modifié.*
- Un seul mot de liaison par phrase : « A et (B ou C) » s'écrit en deux temps. La relecture, elle, sait le dire.
- Quatre conditions posent trois portes à deux entrées ; « au moins 2 parmi 3 » reste hors de portée de la phrase (lot AT-12, schéma v32, non fait). *Levé depuis par l'[ADR 0074](0074-portes-larges-et-comparaison-de-deux-nombres.md) : une seule porte, « ou — N au moins ».*
- « a été déclenché N fois » et « et le garder » posent un bloc dont l'entrée de remise à zéro reste libre : la phrase ne sait pas la dire, l'auteur y tire un fil. Un total lu comme un nombre reste un bloc « Compter » posé par la palette.
- Les blocs de temps, de compte et de mémoire ne sont pas partagés entre deux règles.
- « Dire tant que ou au moment où » (A12) est rendu par le choix « tant que c'est vrai / pendant… / et le garder / en l'inversant », pas par un état « devient actif ».
- Les entrées des blocs internes ne sont pas repliées par défaut (seconde moitié d'A9, non faite). *Fait depuis : ADR 0074.*
- La largeur des listes de la phrase s'ajuste à leur contenu par `field-sizing: content`, que tous les navigateurs n'ont pas ; ailleurs, les listes gardent une largeur fixe et la phrase passe plus tôt à la ligne.
- La pile d'actions de Scratch (« faire A, attendre 2 s, faire B, répéter ») n'est pas dans l'atelier : elle s'écrit dans « Animer ». L'étude A13 de docs/44 n'est pas lancée.

## Vérification

`tests/wiring-reading.test.ts` (relecture : portes, De Morgan, parenthèses, durées, mémoires, points à vérifier), `tests/wiring-rules.test.ts` (`writeRule` : plusieurs conditions, seuil, « N fois », mémoires, « sinon », refus), `tests/mechanism-summary.test.ts`, `tests/wiring-palette.test.ts` (`removeBlock`), `tests/e2e/automation-editor.spec.ts` (sept parcours, dont la phrase longue, la vue « Règles », le bloc retiré, le graphe en grand et « Pourquoi ce nœud ? »). Résultats et mesures datés : [STATUS](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/STATUS.md).
