# 89 — Audio v2 : atelier de création, moteur joueur léger, compilation à l'export

Date : 2026-12-13. Branche `feat/audio-v2-optimized` (pas de fusion sur `main` : demande de greg).
ADR : [0158](adr/0158-import-sons-opus.md) (import et Opus), [0159](adr/0159-architecture-audio-v2.md) (architecture).
Questions à greg : 620 à 639.

## 1. Ce qui existait (audit, scène de référence A)

- Sons synthétisés en couches (ADR 0156, SO-V5), variantes de la bibliothèque du niveau, sons continus
  des objets (SO-U6), mélodies des haut-parleurs (SO-M), transmission par les murs (SO-U9/U10).
- Défauts relevés et mesurés sur la scène **« Z Industries — Acoustic Lab »**
  (`src/content/maps/acoustic-lab.ts`, ouverte dans le Lab comme les autres cartes ; banc `npm run bench:audio`) :
  - les boucles en fondu dépassaient le plafond : **9 voix** pour un plafond de 4 ;
  - les mises à jour allouaient des objets ;
  - un contexte audio par lecteur (Lab, aperçus, mini-jeux) ;
  - le coût des boucles n'était pas compté ;
  - l'export perdait gain, portée et transmission des objets en `soundLoop` (corrigé par le fil Sons) ;
  - les budgets du Lab ne suivaient pas les plafonds du jeu.

## 2. Architecture (ADR 0159)

| Partie | Fichier | Rôle | Dans le jeu |
|---|---|---|---|
| Profils | `content/audio-profiles.ts` | Ultra Low 2 Mio / 8 effets / 2 boucles · Low Spec 4 / 16 / 4 · Balanced 8 / 24 / 6 · Standard 16 / 32 / 8 | oui |
| Priorités | `audio/priorities.ts` | P0 (indice, jamais coupé) à P5 (décor) ; écart mini entre deux mêmes sons selon la priorité ; rafales limitées | oui |
| Contexte | `audio/context.ts` | un seul `AudioContext` par page, rendu par le dernier utilisateur | oui |
| Banque | `content/sound-bank.ts` | sortes `synth` / `zzfx` / `sample` / `composite` ; références vérifiées, cycles, profondeur ≤ 3, 8 pistes, 32 sons joués par composé | oui (validation) |
| Cache PCM | `audio/pcm-cache.ts` | tampons générés ou décodés, dédupliqués, bornés par le profil, portées commun / salle / transition, jamais un tampon qui joue | oui |
| ZzFX | `audio/zzfx.ts` | générateur seul (MIT), graine déterministe, 22 050 Hz | **à la demande** |
| Décodage | `audio/sample-decode.ts` | fichiers importés décodés une fois, rééchantillonnés à leur fréquence | **à la demande** |
| Écoute des boucles | `audio/loop-hearing.ts` | trajets refaits si R-01 bouge de 25 cm ou si une porte change | oui |
| Compilateur | `content/sound-compile.ts`, `content/sound-export.ts` | export : seulement ce qui s'entend, doublons réunis, rapport | **non** (Studio) |
| Atelier | `apps/sound-editor/*` | Lab | **non** |

Le jeu n'atteint ni le compilateur ni l'atelier (`tests/architecture.test.ts`).

## 3. Lots

| Lot | Contenu | État |
|---|---|---|
| A1 | Plafonds des profils, fondus comptés, écart des sons, contexte partagé, coût des boucles, budgets du Lab alignés | implémenté, testé, mesuré |
| A2 | Banque versionnée (sortes, références, cycles), cache PCM, priorités P0–P5, note du carnet pour un son-indice (`soundClue`) | implémenté, testé, mesuré |
| A3 | ZzFX : générateur, concepteur (familles, mutations légère / moyenne / forte, verrous, 4 variantes, favoris, forme d'onde, code ZzFX) | implémenté, testé, mesuré |
| A4 | Import WAV / MP3 / FLAC / OGG / Opus : découpe des silences, normalisation, fondus, boucle, avant/après, Opus VBR 12 à 80 kbit/s en Ogg (WebCodecs, sinon MediaRecorder, sinon WAV), relecture vérifiée, licences, originaux gardés (IndexedDB), doublons | implémenté, testé (Chromium) |
| A5 | Composants industriels : moteur, convoyeur, vérin, ventilation, relais, articulation, impact (matériaux physiques) ; trois phases `soundEvents` (démarrage, marche en boucle, arrêt) ; hauteur de la marche d'un convoyeur selon sa vitesse | implémenté, testé |
| Ligne de temps | « Composer un son » : pistes (sons du moteur, ZzFX, importés) glissées, volume, hauteur, répétitions (`repeat`, `every`) | implémenté, testé |
| A6 | Compilateur de l'export : doublons réunis, sons et fichiers non joués retirés, crédits gardés si la licence l'exige, rapport niveau et campagne | implémenté, testé, mesuré |
| A7 | Trajets mis en cache, hystérésis des boucles, recherche de tampon seulement au changement | implémenté, testé, mesuré |
| A8 | Atelier en espaces : Sources et Ajouter (le plan sonore), Bibliothèque (recherche, sortes, favoris), Création, Diagnostic, « Optimiser le niveau » (avant/après, annulable) | implémenté, testé |

Aucun lot n'est **qualifié sur matériel** : pas de vieux PC ni de Firefox dans ce conteneur.

## 4. Mesures (banc Node, contexte audio simulé, 40 sources continues, 790 mises à jour)

| Étape | Médiane µs/màj | P95 | P99 | Voix de boucle (plafond) | Nœuds créés | Son déclenché µs |
|---|---|---|---|---|---|---|
| A (référence) | 24,6 | 96,2 | 164 | **9** (4) | 761 | 3,3 |
| A1 | 19,8 | 61,9 | 111,6 | 4 (4) | 761 | 3,5 |
| B (+ ZzFX) | 19,2 | 62 | 112,3 | 4 (4) | 761 | 3,8 |
| E (+ boucles de banque, compilation) | 22,9 | 83 | 149,4 | 4 (4) | 509 | 4,9 |
| F (+ A7) | **7,2** | 57,6 | 123 | 4 (4) | **313** | 3,6 |

Notes sur les mesures :
- **Mémoire retenue** après ramasse-miettes : 0 octet par mise à jour (étape F).
- Les octets « par mise à jour » des étapes A à E comptaient les déchets du banc lui-même : ils ne sont plus publiés.
- **ZzFX** : 5 sons préparés en 23 à 26 ms au départ du niveau (348 Kio de PCM), puis 3,5 à 6,4 µs par lecture depuis le cache, sans nouvelle génération.
- Les étapes C (cache seul) et D (imports Opus) ne sont pas mesurées à part. Le cache est dans B ; le décodage d'Opus demande un navigateur (le test navigateur relit un import de 1 s).
- Les mises à jour se font 5 fois par seconde : au pire (P99) 123 µs, soit 0,6 ms par seconde. C'est sous la cible de 0,5 ms par image.

**Compilation** (campagne + Complexe + Acoustic Lab, 9 niveaux) :
- 141 ms au total.
- Partie son : 27,1 → 26,7 Ko.
- La campagne n'a encore ni son ZzFX ni fichier importé : rien à partager entre niveaux.

**Poids du jeu** (JS initial gz, sans le boot) : 433,3 ko sur `main` contre **438,5 ko** sur la branche, soit **+5,2 ko**. La cible du brief était de moins de 5 Kio ; elle est dépassée de 0,1 Kio. Voir `tools/budget-notes/audio-v2.md`.

## 5. Limites et suite

- **Banque commune de campagne** : mesurée (`campaignSoundReport.shared`), pas faite. Il faudrait :
  - un fichier de sons partagé dans le paquet de jeu ;
  - une lecture par le chargeur ;
  - une validation des niveaux qui y renvoient.
  
  À faire quand une campagne aura des fichiers importés communs.
- **Phases d'une porte ou d'un vérin** : le démarrage joue à l'ouverture, l'arrêt à la fermeture. Fin de course, blocage et panne ne sont pas des événements du moteur : non faits.
- **Impact par matériau** : le composant « Impact » prend les matériaux physiques. La poussée d'une caisse ne choisit pas encore son impact selon le matériau touché.
- **États détaillé / simplifié / virtuel** : faits en deux états. Une boucle entendue est détaillée. Une boucle hors du top-k, ou sous le seuil, est virtuelle (sans nœud), avec hystérésis. Pas d'état « simplifié » : il n'était pas utile au banc.
- **Safari** : pas d'encodeur Opus testé, repli WAV. Firefox non testé.
- **Original gardé** : dans l'IndexedDB du navigateur seulement, pas dans le niveau.

## 6. Où tester

- **Lab, atelier Sons** :
  - onglets Création (Composer, ZzFX, Importer), Bibliothèque (recherche, ★), Diagnostic (Optimiser le niveau) ;
  - un objet à mécanisme, puis « Créer un son de machine ».
- **Complexe** :
  - la cage du tank (coin nord-ouest de l'accueil) : le tapis du milieu démarre quand R-01 approche, ronronne puis s'arrête ;
  - le bouton de la salle rouge : double clic + relais, un son composé sur la ligne de temps.
- **Acoustic Lab** : 20 convoyeurs et 5 vérins en sons de machine, 40 sources continues, l'énigme sonore de l'alarme.

## A9 : sons des matières (roulement et chocs)

Demande de greg (2026-12-13 21 h 47). Réponses aux questions 620 à 624 : oui à tout ; le roulement change de hauteur en pente ; travail dans la branche audio v2.

- **Familles plutôt que textures.** Chaque surface et chaque objet appartient à l'une des 7 familles du roulement : béton, métal, grille, carrelage, bois, moquette, caoutchouc (`content/material-sounds.ts`). Pour un objet, on prend la matière de ses faces, sinon sa matière physique, sinon le béton. Le moteur donne à chaque famille un son de choc (`audio/impacts.ts` : bruit filtré et tonalité brève, sans fichier ni tampon) et un roulement (MS-4).
- **Réglage facultatif.** `settings.materialSounds[famille].{roll, impact}` est un champ optionnel, sans montée de schéma. Seule une ligne changée est écrite. L'export garde les sons nommés, et la fusion des doublons les renomme.
- **Chocs.** Le monde note ce que le robot a heurté (`World.bumpedEntity`, sonde de 8 cm sur un choc seulement). La session joue le choc de la famille, ou le son du niveau pour cette famille (`data-knock`).
- **Roulement.** En montée il est plus grave, en descente plus aigu, jusqu'à une demi-octave (`climbPitch`). La montée est mesurée par la hauteur gagnée par mètre parcouru. Un son de la bibliothèque peut remplacer le roulement d'une famille : il est joué en boucle, à un volume et une hauteur qui suivent la vitesse (`rollingSound`).
- **Lab.**
  - Onglet « Matières » : une ligne par famille, avec Choc et Roulement, « Son du moteur » ou un son de la bibliothèque, ▶ Écouter, et le nombre d'objets de la famille dans le niveau.
  - Bouton « Bruit au sol » du plan : les pièces sont teintées par la famille de leur sol, les tapis sont rayés, les rampes hachurées, et les objets qui cognent ont un point. Une légende des familles présentes s'affiche.
- **Plan commun.** Le fil du plan 2D déplace le coin étage/zoom de Sons dans `apps/plan/plan-corner.ts` et crée `plan-layers.ts`. « Bruit au sol » y deviendra une couche.
- **Chocs des caisses** (greg, 22 h 44 : « oui »). Une caisse qui se pose après une chute, ou qu'un solide arrête alors qu'elle glisse à 0,6 m/s ou plus, cogne avec sa propre famille. Le son est joué à l'endroit de la caisse : volume selon la vitesse (plein à 3 m/s), portée de 10 m par défaut, étouffé à travers un mur. Côté moteur : `PushBlocks.knocks`, puis `World.blockKnocks`, au plus 8 par image ; c'est de la présentation, jamais sauvegardée ni rejouée. Dans le jeu : `data-block-knock`.
- **Complexe.** Les cartons de la pièce sombre sont posés sur la palette : il faut les pousser hors de la palette pour les entendre tomber. Une caisse de plus aurait fait passer le scénario de l'accueil au-delà de 100 objets dessinés en « PC modeste ».
- **Limites.**
  - Une caisse poussée lentement jusqu'au mur ne cogne pas : seul un arrêt brusque fait du bruit.
  - Les objets saisis et posés par la pince (G) ne tombent pas : ils sont posés.
  - Les murs bâtis par le plan prennent la famille de leur finition.
