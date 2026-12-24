# Jeu : interface, chargement, son

- **Contenu** : `src/apps` (partie jeu), `src/loading` (dont le Neural Boot), `src/audio`, `src/game.ts`, `src/game-runtime.ts`.
- **Mesuré** (2026-12-11, 3e2c1fa) : 29,4 ko gz initiaux ; `apps/session.ts` 11,5, `apps/icons.ts` 3,0, `apps/player.ts` 2,2, `audio/sound-player.ts` 1,3.
- **Neural Boot** (NB-1, 2026-12-12, branche feature/neural-boot-v77) : 23,4 ko gz pour l'entrée du jeu (moteur V77 extrait, styles, balisage), seule chose avant la première image (25,2 ko avec l'aide de préchargement et la lecture des réglages) ; pas d'`await` de haut niveau dans `game.ts` (+12,5 ko par éclatement des morceaux) ; le reste est importé juste après. Coût par image 0,7 ms (÷1) à 4,6 ms (÷6), 8 i/s en 320×180 pendant le chargement ; tout est libéré au transfert. Mesures : `docs/status/2026-12-12-nb-1.md`, banc `tools/boot-bench.mjs`.
- **Déjà fait (ne pas refaire)** : commandes de la vue robot chargées à la première vue robot (−3 ko, VR-2) ; touches PC à la demande.
- **SO-V5** (2026-12-12) : enveloppes par couche, passe-bande, variation par lecture dans `audio/sound-player.ts`, +0,2 ko gz pour le jeu (415,5 → 415,7 ko). Aucun nœud audio de plus par voix ; libellés et courbe restent dans l'atelier Sons, chargé à la demande.
- **SO-U9** (2026-12-12) : son assourdi derrière un mur. **Un seul** filtre passe-bas (700 Hz) pour tout le lecteur, créé au premier son assourdi, jamais un par voix ; un son direct ne passe par aucun nœud de plus. Le trajet reste calculé une fois par déclenchement ; pour un décor en plusieurs boîtes (cage d'escalier, garde-corps), ses boîtes ne sont testées que si le trajet touche leur boîte commune. +0,4 ko gz pour le jeu (415,7 → 416,1 ko).
- **SO-U10** (2026-12-12) : planchers entre étages dans la règle d'écoute. Les dalles rejoignent la liste des obstacles faite une fois par niveau (Complexe : 82 → 106) ; un trajet reste calculé une fois par déclenchement, 5 à 6 µs mesurés pour 106 obstacles (Node, machine de développement). +0,1 ko gz pour le jeu (416,1 → 416,2 ko).
- **SO-U11** (2026-12-12) : dans la règle d'écoute, les pièces hautes d'un décor composé (cage d'escalier, garde-corps) sont calculées une fois par décor et gardées, plus à chaque trajet. Sert surtout aux zones de l'atelier Sons (des milliers de trajets) ; en jeu, un trajet par déclenchement comme avant. +0,1 ko gz pour le jeu (416,2 → 416,3 ko).
- **NL-3** (2026-12-13) : les six icônes du jeu dans `apps/icons-play.ts`, la table des 71 icônes du Lab hors du jeu : 428,3 → 427,0 ko gz.
- **Pistes restantes** : OP-2, modules d'édition sortis de la session du jeu (~2 ko, reporté car mêlé à `view.ts`) ; photo et optique (~12 ko) seulement pour les niveaux qui en ont (imbriquées dans `world.ts`, gros chantier).
- **Revu le** : 2026-12-13.
- **SO-M1** (2026-12-13) : mélodies des haut-parleurs (instrument, gamme, tempo, durées, accompagnement, écho). 1 à 3 oscillateurs par note (48 au plus pour une mélodie, accompagnement compris), créés au déclenchement comme avant ; **un seul** écho (un délai et deux gains) par sortie, créé à la première mélodie qui en demande, réutilisé ensuite. Sans réglage, exactement les nœuds d'avant. +1,1 ko gz pour le jeu (427,5 → 428,6 ko sur main f4f2f81, note `tools/budget-notes/so-m.md`).
- **SO-M5, SO-M6** (2026-12-13) : au-delà de 12 notes, une mélodie est programmée 2,5 s à l'avance (une minuterie par mélodie longue, annulée à l'arrêt) ; le vibrato de la flûte et du son doux est **un seul** oscillateur lent et son gain pour tout le lecteur, relié au `detune` des notes qui ondulent.
- **SO-U6** (2026-12-13) : sons continus des objets. Suivis 5 fois par seconde (pas à chaque image), 4 voix au plus (bruit en boucle partagé par voix, filtre, gain de respiration et son oscillateur lent, oscillateur grave facultatif) ; une voix sortie de portée s'éteint en fondu puis est libérée. Sans `soundLoop` dans le niveau, rien n'est créé.
- **Audio v2** (2026-12-13, branche `feat/audio-v2-optimized`, docs/89, ADR 0158-0159) : +5,2 ko gz pour le jeu (433,3 → 438,5 ko, note `tools/budget-notes/audio-v2.md`). Un seul contexte audio par page ; plafonds du profil (Low Spec : 16 effets, 4 boucles, 4 Mio de PCM) ; cache PCM borné ; ZzFX et décodage des fichiers à la demande. Boucles : trajets refaits seulement si R-01 bouge de 25 cm ou si une porte change, hystérésis ; banc : médiane 24,6 → 7,2 µs par mise à jour (40 sources), nœuds créés 761 → 313, 0 octet retenu par mise à jour.
- **OPTIM-2a** (2026-12-20, docs/119, ADR 0191) : lecteur de sons (11,9 ko gz) en import dynamique, demandé au départ du jeu en parallèle du niveau, remplaçant muet avant son arrivée : jeu 473,0 → 463,6 ko.
- **OPTIM-2b, 2c** (2026-12-20) : borne d'arcade en lot de décor 31 (−1,7 ko) ; jeu construit à part du Lab (−25,5 ko) : **436,4 ko**.
- **MUSIQUE-1** (2026-12-22, docs/136, ADR 0208) : musiques à quatre pistes des haut-parleurs, +0,9 ko gz au démarrage (438,6 → 439,5 ko) ; moteur et instruments (4,3 ko gz) à la demande. Une note = une source et un gain, 16 voix (8 en Éco), instruments fabriqués une fois : 1 à 1,6 Mio dans la mémoire audio du profil, 0,7 au plus sur « PC ancien ».
- **TACTILE-1** (2026-12-22, docs/142, ADR 0214) : boutons d’action sur les objets, +0,5 ko gz au démarrage (446,9 → 447,4 ko), leur affichage à la demande. Liste refaite seulement quand elle change, positions en transformation CSS après une image dessinée ; aucun appel de dessin.
- **TACTILE-2** (2026-12-22, docs/142) : commandes du téléphone à la demande, seulement sur écran tactile ; +0,5 ko gz au démarrage (447,4 → 447,9 ko), CSS +1,0 ko gz ; proposition du plein écran, engrenage et vues rapprochées, encore +1,9 ko (449,8 ko avant ARC) ; HTML et transformations CSS, aucun appel de dessin.

- **ARC-00** (2026-12-21, base 4a3dcb81). `budget:game` passe de 435,2 à 435,3 ko gzip hors boot (+0,1 ko, 29 → 30 fichiers). Boot stable à 25,5 ko. À la demande dans le jeu, fenêtre 3,07 → 3,39 ko, arcade 4,67 → 4,71 ko, grilles 1,99 → 2,09 ko. Les grilles restent en mémoire dans une WeakMap par monde, jusqu’à 64 couples écran/jeu par monde. La fiche du Lab observe son retrait du DOM pendant « Jouer ici » et « Essayer », chargement compris. Aucun ajout au rendu 3D.
- **ARC-01** (2026-12-21, base ARC-00 synchronisée 47948cc0). Jeu hors boot 436,0 → 436,7 ko gzip (+0,7). Boot local stable à 25,5 ko. Classifier à la demande (2,38 ko). Cache des fonds limité à 4 Mio de pixels RGBA. [Mesures et limites](../status/2026-12-21-arc-01.md).
- **ARC-02 Classifier** (2026-12-21, base 78971ae3). Hors boot 436,7 ko gzip avant et après. Moteur arcade à la demande 4,88 → 5,05 ko, Classifier 2,38 → 2,39 ko. En dix secondes de réflexion à 60 Hz simulés, 300 → 0 rendus du jeu. [Protocole](../status/2026-12-21-arc-02-classifier.md).
- **ARC-06 Diagnostic** (2026-12-21, base 5da758f0). Jeu initial hors boot 436,7 → 436,8 ko gzip. Fenêtre à la demande 3,52 → 3,58 ko. Black Box 1,97 ko et Fault Finder 1,71 ko chargés séparément. [Rapport](../status/2026-12-21-arc-06-diagnostic.md).
- **ARC-06 Production** (2026-12-21, base dcbcbd9e). Jeu initial hors boot 436,8 → 437,0 ko gzip. Fenêtre à la demande 3,58 → 3,68 ko. Microcode 2,41 ko, Synchronizer 1,65 ko et Factory Flow 1,89 ko, séparément. [Rapport](../status/2026-12-21-arc-06-production.md).
- **ARC-02 G0** (2026-12-21, base 79009947). Initial local 437,0 → 436,9 ko gzip hors boot. À la demande, moteur arcade +0,13 ko, Molettes +0,32 ko, grilles +0,12 ko et Labyrinthe +0,21 ko. [Mesures et captures](../status/2026-12-21-arc-02-g0.md).
- **ARC-02 G1 Mémoire** (2026-12-22, base 5e5e02de). Initial local inchangé à 436,9 ko gzip hors boot. Modules différés en ko gzip, moteur 5,77 → 5,82, Paires 1,28 → 1,81, Séquence 1,31 → 1,66 et Cibles 0,76 → 1,55. [Recette et captures](../status/2026-12-22-arc-02-g1-memoire.md).
- **ARC-02 G1 Action** (2026-12-22, base b57a91f8). Initial local 436,9 → 437,0 ko gzip hors boot. Modules différés en ko gzip, Serpent 0,99 → 1,26, Briques 1,06 → 1,38, Esquive 0,87 → 1,15 et Tir 0,87 → 1,46. [Rapport](../status/2026-12-22-arc-02-g1-action.md).

### ARC-02 · G2 industrie

Par rapport à db7dd8a4, le JS initial reste à 437,0 ko gzip hors boot (+25,5). Mesures Vite game, budget:game et budget:parts. À la demande en ko gzip, Caisses passe de 1,40 à 1,77, Détecteur de 1,68 à 2,03, Traversée de 1,06 à 1,41, Tunnel de 0,99 à 1,28 et Rythme de 0,94 à 1,20. Les cinq partagent industrial (0,28) et le runner arcade passe de 5,82 à 5,84. Aucun nouveau moteur en veille.

### Lab · châssis G0 et G2

Build Vite game local à 437,6 ko gzip hors démarrage (+0,6 par rapport à ARC-02 G2), 25,5 ko pour le démarrage. Le module arcade-shell (0,68 ko gzip) réutilise GLTFLoader à la demande. Sources neutres G0 et G2 de 27 232 et 25 960 octets (3 807 et 3 313 octets via gzip -c). Mise en cache des octets du modèle demandé uniquement. Deux objets sans texture par GLB, aucun rafraîchissement ajouté au repos.

### Faisceaux et Inspection CMS

Vite game local hors démarrage à 437,7 ko gzip, soit +0,1 par rapport au lot des coques. Modules chargés à la demande en ko gzip, Faisceaux 0,74, Inspection CMS 0,94 et partie commune 0,78. Les deux jeux utilisent le mode sur entrée, sans boucle pendant la réflexion.

### 2026-12-22 · Banc de relais

Par rapport à #419, le JS initial du jeu reste à 437,7 ko gzip hors démarrage, à la précision du budget. Le module relay-bench de 1,66 ko gzip est chargé à la demande. Quatre scénarios et six sorties au maximum, sans recherche de solution dans le jeu. Horloge simulée à 60 Hz et Canvas factice dans classifier-runner.test.ts, dix secondes en jeu sans entrée donnent zéro dessin, zéro mise à jour de statut et zéro RAF en attente. Le témoin Raquettes donne 300 dessins et 300 mises à jour.

### Intégration Arcade sur a71c0607

JS initial du jeu hors boot de 445,9 à 447,6 ko gzip. Boot stable à 25,6. [Périmètre et justification](../../tools/budget-notes/arc-validation.md).
- **LOGIQUE-1** (2026-12-23, docs/164) : table à composants, jeu initial 443,9 → 444,1 ko gz hors boot. Le jeu (~6 ko gz) et le modèle (lot 38) à la demande ; dessin seulement quand quelque chose change, aucune boucle.
- **CIRCUIT-2** (2026-12-23, docs/164) : résultat et tiroir écrits par l'auteur ; la recherche de solution se charge avec le jeu de la table, et ne tourne en jeu que pour une table déjà résolue dans une partie reprise.
- **CIRCUIT-3** (2026-12-23, docs/164) : montage du joueur sur la table 3D, jeu initial 422,2 → 422,5 ko gz hors boot ; géométrie refaite à la fermeture de la fenêtre, aucun dessin de plus.
- **MIDI-VIOLONCELLE** (2026-12-24) : pas de banque ni de nœud audio supplémentaire par note. Un échantillon PCM de violoncelle par hauteur de référence employée est produit à la demande ; pour la note MIDI 48, environ 61 Kio en Normal et 34 Kio en Éco (mono Float32, estimés à partir de la durée du tampon, hors surcoûts du navigateur).
