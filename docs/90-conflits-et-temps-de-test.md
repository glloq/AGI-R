# 90 — Moins de conflits, moins d'attente entre l'implémentation et le test de greg

Date : 2026-12-13. Demande de greg (priorité n° 1) : mieux gérer les conflits entre fils parallèles et
réduire le temps entre une implémentation et le moment où il peut la tester (Lab et jeu). ADR 0160.

## 1. Mesures (2026-12-12 23 h → 2026-12-13 17 h, 100 dernières suites CI)

| Constat | Mesure |
|---|---|
| Suites de `main` en échec | **7 sur 21** terminées ; chaque fois une vraie casse (échec aux 3 essais), pas un test instable |
| Durée de la suite complète sur `main` | médiane 28 min, max 46 min |
| Durée de la suite légère d'une branche | médiane 11 min |
| Délai avant que greg puisse jouer une fusion | Pages ne publiait qu'après la suite complète **verte** : 30 min au mieux, 1 h 30 quand `main` restait rouge (3 fusions de suite sur `main` rouge le 13 au matin) |
| Fusions sur `main` depuis le 10 | 109, et 76 fusions de `main` dans des branches |
| Fichiers les plus touchés par les fusions | `complexe.ts` 47, `room.ts` 43, `tests/maps.test.ts` 32, `session.ts` 29, `world.ts` 25, `style.css` 19 ; les 27 scènes JSON de test 14 fois chacune (montées de `schemaVersion`) |
| Tests instables vus (réussis au rejeu) | `agir-studio:1030`, `loading:132`, `focus:23` (déjà tolérés par 2 rejeux) |

Les casses de `main` venaient de **combinaisons** : un lot change une partie partagée (dock en
3 colonnes de la PR 180 → `robot-gestures` ; Sons → `sounds-editor` ; `texture-webp`) et la suite
légère de sa branche ne choisit pas le test touché (mots du chemin différents), ou la branche n'avait
pas encore le lot de l'autre fil. La suite complète ne tournait qu'après la fusion.

## 2. Ce qui change (lots CF-1 et CF-2, sur `main`)

### CF-1 — Jouer une branche avant sa fusion, et `main` dès son build

- **Aperçu par branche** : <https://glloq.github.io/AGI-R/apercu/> liste les branches poussées dans
  les 4 derniers jours et pas encore fusionnées (12 au plus), avec leur PR, l'heure du build, l'état
  des tests navigateur et deux liens : **Jeu** et **Lab**. Adresse d'une branche :
  `https://glloq.github.io/AGI-R/apercu/<branche avec - à la place de />/` (ex. `claude-project-thread-ql7vr1`).
- L'aperçu est publié **dès que lint, types, tests unitaires et build passent** (≈ 5 min après le
  push), sans attendre les tests navigateur : greg peut tester pendant qu'ils tournent.
- **Stockage séparé** : chaque aperçu préfixe ses clés localStorage et ses bases IndexedDB
  (`src/loading/preview-storage.ts`) ; il ne voit ni ne convertit les brouillons du Lab publié. Le jeu
  publié est construit sans préfixe (le module disparaît à la minification, 0 octet).
- **`main` publiée dès son build**, elle aussi : plus d'attente de la suite complète (≈ 25 min) ni
  de blocage quand un test de `main` casse. Le résultat des tests reste dans l'onglet Actions.
- Mécanique : la CI construit une branche avec `AGI_R_BASE=/AGI-R/apercu/<branche>/` et
  `AGI_R_STORE_PREFIX` (`tools/apercus.mjs env`), puis le job `publish` relance le workflow Pages sur
  `main`, qui assemble le site : dernier build de `main` à la racine, dernier build de chaque branche
  sous `apercu/` (`tools/apercus.mjs site`, artefacts `agi-r-beta` gardés 14 jours). Une branche
  fusionnée (son dernier commit est dans `main`) ou supprimée sort de la liste. Un build d'avant
  CF-1 (chemin racine) est ignoré.

### CF-2 — La suite complète sur la PR, fusionnée avec `main`

- Une PR **prête** (pas brouillon) joue la suite complète sur le commit de fusion de GitHub (branche +
  `main` du moment) à son ouverture et à chaque push. Les casses par combinaison se voient sur la PR,
  plus sur `main`.
- Les pushs d'une branche dont la PR est prête ne relancent pas leur propre suite (job `route`) : une
  suite par push, comme avant. Une PR brouillon garde la suite légère de ses pushs.
- Pour les agents (AGENTS.md) : travailler sans PR ou en brouillon ; ouvrir la PR prête quand le lot
  est fini ; fusionner quand elle est verte. Si `main` a reçu une autre fusion qui touche les mêmes
  parties depuis, fusionner `main` dans la branche et attendre la nouvelle suite.

### CF-2b — `main` n'attend plus la suite de la fusion précédente

Mesuré juste après la fusion de CF-1 : la CI de `main` était en file unique sans annulation ; la
fusion suivante attendait la fin de la suite complète en cours (≈ 30 min) avant même son build, et
une troisième fusion annulait celle en attente. Désormais une nouvelle fusion annule la suite en cours
sur `main` : le `main` le plus récent est construit, publié en ~5 min et testé.

### CF-2c — Des runners libres pour publier

Mesuré à 18 h 40 (Paris) : le compte fait tourner 20 tâches à la fois ; quatre PR prêtes en suite
complète (10 runners chacune) les prenaient toutes, et le déploiement Pages de `main` a attendu
13 min un runner (build du site : 33 s). Les tests navigateur d'une branche ou d'une PR prennent
désormais 6 runners au plus (`max-parallel`), `main` 10 : le build, la publication et le déploiement
trouvent un runner libre. Une suite complète de PR seule passe d'environ 25 à 40 min.

CF-2d : mesuré ensuite, le petit job « publish » (créé en même temps que les tests navigateur) attendait
encore 13 min derrière eux. La demande de publication part maintenant du job `checks`, qui tient
déjà un runner, et le workflow Pages tient en un seul job (assembler, envoyer, déployer) : une seule
attente de runner au lieu de trois.

### CF-3 — Complexe en morceaux (réponse 721 de greg)

`complexe.ts` (47 fusions) et `tests/maps.test.ts` (32) étaient écrits par presque chaque fil. La carte
est maintenant assemblée depuis `src/content/maps/complexe/` : `commun.ts` (plan, constantes, aides,
type `ComplexePart`) et `parties/` (`10-accueil`, `20-salle-rouge`, `30-piece-sombre`, `40-etage-zia`,
`50-zia`, `60-mini-jeux`, `90-ambiance`), pris par `import.meta.glob` dans l'ordre de leur nom ;
`complexe.ts` garde le départ, la batterie, les réglages, les objectifs et les statistiques. Les tests
suivent : `tests/complexe.test.ts` (carte entière), `complexe-accueil`, `complexe-etage-zia`,
`complexe-mini-jeux`, `complexe-sons`, aides dans `tests/complexe-kit.ts` ; `maps.test.ts` garde Noir.
Carte identique vérifiée (mêmes objets, liens, réactions et tracés ; seul l'ordre des listes change).
Un fil qui ajoute une nouveauté écrit sa propre partie et son propre test.

### CF-7 — Le numéro de version dans le coin (greg, 2026-12-13 21 h)

En bas à droite du jeu et du Lab, en tout petit : « AGI-R v<numéro> · <commit> » ; sur un aperçu,
« Aperçu <branche> · v<numéro> · <commit> ». Le numéro compte les commits de la ligne de `main`
(il monte à chaque fusion), écrit au build (`vite.config.ts`, `src/loading/build-stamp.ts`) : rien à
télécharger, ~0,2 ko. greg peut dire quelle version il teste.

## 3. Pistes suivantes (non faites, à valider)


- **CF-4 Scènes de test sans version** : les 27 scènes JSON de `tests/fixtures/scenes/` changent à
  chaque conversion du schéma (14 fois) ; les charger par la migration (version laissée à celle de leur
  écriture) supprime ces conflits.
- **CF-5 = MD-8** : `room.ts` (43) découpé par famille de champs.
- **CF-6 Suite légère plus juste** : ajouter aux mots du chemin les ateliers dont le module modifié
  est importé (graphe d'imports), pour que le dock d'un atelier réveille les tests de cet atelier.

## 4. Questions (640-659)

Voir le compte rendu `docs/status/2026-12-13-cf-1-cf-2.md`.

Suite : docs/159 (la publication de `main` ne fait plus la queue derrière les PR ; remplace CF-2c et la file des publications).
