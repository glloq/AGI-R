# 76 — Atelier Sons : audit de la branche et lots d'intégration

Date : 2026-12-10 (audit ; fait depuis : SO-0 en schéma v91, v87 à v90 ayant été prises entre-temps). Branche auditée : `feat/audio-studio-low-resource` (tête `b719ca50`), comparée à `main` (`b772a400`). Aucune ligne de la branche n'a été modifiée pour cet audit.

## 1. Ce que la branche ajoute

7 commits (5 de Codex, 2 de finition), 41 fichiers, +2 573 / −139 lignes.

| Partie | Fichiers | Contenu |
|---|---|---|
| Lecteur audio du jeu | `audio/sound-player.ts`, `cue-assets.ts`, `cues.ts`, `action-sounds.ts` | Recettes en couches (oscillateur ou bruit filtré, 4 couches au plus), un seul tampon de bruit de 250 ms partagé, 32 voix d'effets et 12 notes d'annonce au plus, libération des nœuds à la fin de chaque voix. |
| Son dans l'espace | `audio/reach.ts`, `audio/occlusion.ts` | Portée (0,5 à 50 m, baisse linéaire), murs et portes fermées qui coupent le son (transmission réglable) et l'assourdissent (SO-U9 : un passe-bas partagé ; rambardes, garde-corps et décors bas ne comptent pas ; SO-U10 : les planchers entre étages comptent, part `soundTransmission.floor` optionnelle), calcul une fois au déclenchement. |
| Données du niveau | `content/room.ts`, `content/sound-cues.ts`, `resources/audio-cost.ts` | `settings.audio` (recettes du niveau), `settings.soundLibrary` (64 variantes `son-…`, 24 avant docs/148), `settings.actionSounds` (11 actions du robot), et sur chaque objet `soundCues`, `soundGain`, `soundReach`, `soundTransmission`, `soundPurpose: 'ambience'`, `soundDecor`. Plafond 16 Kio (8 avant docs/148). |
| Export joueur | `content/game-export.ts`, `content/sound-export.ts` | Retire les variantes affectées à rien d'audible, le type des points du Plan sonore et les réglages sans effet en jeu (SO-U12) ; `tests/sound-export.test.ts` vérifie que l'export s'entend comme l'original. |
| Moniteur de ressources | `resources/analysis.ts`, `budgets.ts`, `metrics.ts` | Deux mesures : nombre de sons personnalisés, taille des réglages audio (Kio). |
| Annonces et ZIA | `runtime/announcements.ts`, `apps/zia-box.ts`, `apps/session.ts`, `runtime/zia-reach.ts` | Aucune allocation au repos (listes vides partagées), durée précalculée, routage des annonces vers la boîte de ZIA déplacé dans `zia-box.ts` (chargé avec elle), haut-parleurs « ambiance » exclus des supports de ZIA, `soundDecor` = son sans sous-titre ni carnet. |
| Atelier Sons (Lab) | `apps/sound-editor/*` (≈1 700 lignes), bouton dans `studio-shell.ts`, `lab-editing.ts`, `lab.ts` | Plan sonore 2D par étage, 4 onglets (Objets, Interactions, Système, Ambiance), synthétiseur simple et avancé, variantes, point d'écoute et « Sources audibles », portée au pointeur, copier-coller de réglages, « Adresse de l'annonce » (crée une réaction visible dans Automatiser), déclenchement d'ambiance par zone ou au démarrage. Chargé à la demande. |
| Docs et outils | ADR 0156, `docs/engine/low-resource/06…08`, `tools/audio/*.mjs` | Audit, guide de l'atelier, audit de coût, trois bancs Playwright. |
| Tests | `tests/sound-level.test.ts`, `tests/sound-resources.test.ts`, `tests/e2e/sounds-editor.spec.ts` | Schéma, variantes à l'export, portée, transmission ; un seul test navigateur. |

## 2. Qualité : ce qui est bon

- **Le jeu y gagne même sans l'atelier.** Les allocations PCM passent de 16 Mo cumulés à 44 Ko sur le banc à 40 durées, les voix sont bornées et libérées, les haut-parleurs au repos n'allouent plus rien à chaque tick (10 000 listes en moins sur le banc). Ce sont des mesures du dépôt (`docs/engine/low-resource/08`), relues ici, pas refaites.
- **Compatibilité ascendante.** Les identifiants de cues existants sont conservés ; un niveau sans réglage audio sonne comme avant, sauf l'occlusion (voir § 3, point 3).
- **L'historique est le bon.** Toutes les modifications passent par `editor.commit`, donc par l'Annuler/Rétablir unique de l'en-tête (AT-22).
- **Lab léger.** L'atelier est un module à la demande (≈40 Ko brut, CSS 9 Ko) ; rien de l'éditeur n'entre dans le jeu.
- **Vérifié ici** sur la branche et sur une fusion d'essai avec `main` : `tsc` OK, `eslint` OK, 303 fichiers de tests unitaires / 3 810 tests réussis (2 sautés, comme sur `main`), `sounds-editor.spec.ts` réussi.

## 3. Problèmes trouvés

1. **Poids du jeu à zéro de marge.** `npm run budget:game` : `main` 395,9 ko gz, branche 396,9 ko, fusion d'essai branche + `main` **397,0 ko pour un plafond de 397 ko**. Le prochain ajout au jeu, sur n'importe quel chantier, fera échouer la CI.
2. **Schéma changé sans nouvelle version.** Neuf champs nouveaux dans `roomDocumentSchema` mais `ROOM_SCHEMA_VERSION` reste 86 et l'ADR 0156 dit « aucun changement de schéma ». Le dépôt donne une version à chaque ajout (v86 = `toV86` identité pour ZIA). Il faut v87 avec `toV87` identité et son test de migration (AGENTS.md : « JSON versionné, migrations explicites »).
3. **Les niveaux existants n'entendent plus à travers les murs.** Par défaut un mur ou une porte fermée coupe 100 % du son des mécanismes (`wall ?? 0`). Une porte qui s'ouvre dans la pièce voisine devient muette dans tous les niveaux, sans que l'auteur l'ait choisi. Les sous-titres et le carnet restent, donc aucun indice écrit n'est perdu, mais c'est un changement de comportement à valider.
4. **Murs reconnus en partie par leur nom.** `soundBarriers` retient aussi les objets dont l'identifiant ressemble à `wall-…`, `north`, `south`… : fragile, à remplacer par la structure (`structure`, plan 2D). Un objet dont le centre est dans l'épaisseur d'un mur est coupé par ce mur (rayon qui part de l'intérieur). Sur Complexe, seuls deux téléporteurs (sans son) sont dans ce cas ; un bouton ou un haut-parleur encastré le serait aussi.
5. **Barre d'ateliers pas tout à fait unifiée (AT-22).** Le bouton « Sons » n'a pas d'info-bulle (les cinq autres en ont), pas de fonction `soundsMode` comme les autres ateliers, `setOn(false)` n'est pas attendu à la fermeture, et l'atelier n'expose pas `on`. Il est en dernière position.
6. **Monolithe.** `mountSoundEditor` est une seule fonction de ≈1 030 lignes (`sound-editor/index.ts` l. 103 à 1 134). AGENTS.md demande de séparer modules, interfaces et responsabilités.
7. **Variantes absentes de la logique.** Les réactions, gestes d'animation et pas `sound` des terminaux n'acceptent que les 14 cues de base (`animationCues`) : une variante créée dans Sons ne se joue que sur un objet ou une action du robot. Ces sons de logique ne passent pas non plus par la portée ni l'occlusion (joués « partout »).
8. **ZIA reste muette.** Aucun son pour un nouveau message, la connexion ou les émotions ; la stratégie `sound` des terminaux (« un bip ») passe par un cue de base, sans lien avec le haut-parleur qui porte ZIA.
9. **Budgets du moniteur incohérents.** « Réglages audio » : 0,25 à 1 Kio selon le profil, alors que le schéma autorise 8 Kio et qu'une seule variante pèse ≈0,2 Kio. Deux variantes passent au rouge en « ultra-low » pour un coût CPU nul. Le vrai coût (voix simultanées, trajets d'occlusion) n'est pas mesuré.
10. **Documentation hors des conventions.** Trois fichiers numérotés 06, 07 et 08 existent déjà dans `docs/engine/low-resource/` (doublons), le guide de l'atelier n'est pas dans `docs/NN-…`, la section STATUS ne donne ni commit, ni commandes lancées, ni mesures. Les bancs supposent `/usr/bin/chromium`.
11. **Aucune scène et Complexe non adaptée.** AGENTS.md demande une scène reproductible par capacité et l'adaptation de Complexe (carte crash test) à chaque grosse évolution. Complexe n'a aucun haut-parleur.
12. **Tests navigateur minces.** Un seul test pour ≈1 700 lignes d'interface (variantes, placement, adresse d'annonce, ambiance non couverts en navigateur).

## 4. Retard sur `main`

La branche part de `0425d23c` (fusion #81, ZIA Z-3) et a déjà fusionné `main` une fois : elle n'a que **7 commits de retard** (Complexe étage de ZIA, téléportation entre étages, cartons, tests CI plus tolérants). La fusion d'essai ne conflicte que sur `docs/STATUS.md`. Elle compile, et les tests unitaires passent. Les plus gros chantiers (étages, plan 2D, schéma v86) sont donc déjà intégrés. Risque restant : la version de schéma (v87 à réserver avant un autre fil) et le poids.

Note : `tests/e2e/lab-ateliers-bar.spec.ts` échoue ici à l'ouverture de Complexe (délai de chargement), **aussi sur `main`** ; ce n'est pas lié à la branche.

## 5. Lots proposés

Préfixe **SO** (Sons). Chaque lot finit par typecheck, lint, tests unitaires complets et tests navigateur ciblés ; la suite complète avant la fusion sur `main`.

| Lot | But | Contenu | Touche |
|---|---|---|---|
| **SO-0** | Base propre, fusionnable | Fusion de `main` ; schéma **v87** (`toV87` identité, test de migration) ; ADR 0156 corrigé ; docs renumérotées (guide en `docs/75-atelier-sons.md`, audits en annexes) ; STATUS complet ; bancs avec `AGI_R_CHROMIUM` sans chemin fixe ; info-bulle du bouton. | schéma, docs |
| **SO-1** | Retrouver de la marge de poids | Mesurer chaque module audio du jeu ; sortir de l'entrée ce qui ne sert qu'au premier son (lecteur, recettes, occlusion chargés à la première lecture), alléger la vérification de taille dans `room.ts`. Objectif ≤ 396 ko. | jeu |
| **SO-2** | Comportement juste dans les niveaux existants | Occlusion par défaut selon la réponse 151 ; murs reconnus par leur structure et le plan 2D, plus par leur nom ; rayon qui ignore le mur où l'objet est encastré ; tests sur Noir et Complexe. | moteur |
| **SO-3** | Barre d'ateliers unifiée | `soundsMode` comme les autres ateliers, `on` exposé, fermeture attendue, place dans la barre (réponse 153), test 1366 px à six ateliers et smartphone, même outil de placement que Construire pour les haut-parleurs (réponse 154). | Lab |
| **SO-4** | Découper l'atelier | `index.ts` en modules : plan sonore, inspecteur de source, bibliothèque et synthé, interactions, placement. Aucun changement visible ; tests navigateur avant/après identiques. | Lab |
| **SO-5** | Haut-parleurs et ZIA | Rôle du haut-parleur lisible partout (ZIA ou ambiance, aussi dans l'inspecteur de Construire) ; bips de ZIA (nouveau message, connexion) joués depuis le support à portée, avec portée et occlusion ; entrées « ZIA » dans la bibliothèque, réglables comme les autres sons. Émotions plus tard avec Z-7. | jeu, Lab |
| **SO-6** | Réactions de la logique | Variantes acceptées dans les réactions, gestes et pas `sound` des terminaux (même schéma v87 si fait avant la fusion) ; option « depuis l'objet » (portée et occlusion) ou « partout » ; les réactions créées par « Adresse de l'annonce » regroupées et nommées dans Automatiser et la Logique du niveau. | schéma, Lab |
| **SO-7** | Complexe, carte crash test | Un haut-parleur de ZIA à l'étage de ZIA, une ambiance répétée dans la réserve, une porte derrière un mur pour entendre l'occlusion, une variante sur la porte du sas jaune, le saut remplacé ; `tests/maps.test.ts` avec une partie jouée ; garde-fous (250 objets, budget PC modeste, poids). | carte |
| **SO-8** | Vieux PC | Mesurer sur Complexe : déclenchements par seconde, obstacles parcourus, pire trajet ; voix d'effets réduites en « PC modeste » (16 au lieu de 32) si le mixage coûte ; budgets du moniteur alignés sur le plafond de 8 Kio et sur les voix simultanées ; scénario dans `#/benchmark`. | jeu |
| **SO-9** | Couverture navigateur | Tests des variantes, du placement, de l'adresse d'annonce, de l'ambiance par zone et de l'export joueur. | tests |

Plus tard, hors de ce chantier : boucles d'ambiance continues et fondus, musique sur un bus séparé, sons importés (fichiers, licences).

## 6. Recommandation

Reprendre la branche plutôt que la réécrire : le lecteur audio est meilleur que celui de `main` et l'atelier marche. Ordre conseillé, pour respecter la priorité du moment (plateformes CO-4 puis mini-jeux CO-3) : **SO-0, SO-1, SO-2 et SO-7 maintenant** (petits, ils rendent la branche fusionnable et testable dans Complexe), puis SO-3 à SO-6 et SO-8, SO-9 après CO-4 et CO-3.
