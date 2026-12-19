# Banc de voix ZIA : français parlé + ZzFX

Essai autonome sur COMPOUI, sans modification du joueur, du Lab publié ni de la banque de sons.
Deux témoins repris de la passe MARC‑Fr : **ZIA** et **Yeux points 1**. Trois variantes :
**Yeux ronds** (plus sombre, débit posé), **Yeux points 2** (médium mat et direct) et
**Smiley** (plus clair, intonation plus mobile). Les noms sont des cibles d'écoute, non des choix définitifs.

Les trois variantes utilisent une table de 128 échantillons créée par le ZzFX natif d’AGI-R
comme source périodique. Les transitions et résonances restent celles d’une synthèse source-filtre
française, avec une couleur propre à chaque voix : ce n'est pas du ZzFX pur. Le bruit ajouté hors
consonnes est réduit, sans réduire la source de bruit des fricatives et des attaques de P/T/K.
Le profil, les exceptions de prononciation et les six réglages MARC‑Fr restent disponibles.
Les 36 entrées du banc sont conservées ; les fusions du profil France restent inchangées.

Aucun échantillon humain ni dépendance audio supplémentaire n'est embarqué. Le lecteur travaille
sur une phrase à la fois, sans traitement audio continu côté jeu. Le coût in-game est donc nul
tant que ce banc n'est pas intégré ; ce n'est pas un benchmark d'une future intégration.

Depuis la racine du dépôt (Node 24) :

```sh
node tools/compoui/archives-voix/zia-marc/build.mjs
node tools/compoui/archives-voix/zia-marc/test.mjs
```

Ouvrir le fichier généré `AGI-R-voix-ZIA.html` dans le même dossier. Le test utilise Playwright
et un Chromium installé (`CHROMIUM_PATH` permet de choisir le binaire). Il vérifie hors ligne
les 5 voix, 36 entrées et 4 débits, les deux témoins, ainsi que l'absence de requêtes réseau.
Pour juger la compréhension, essayer « Fou, vous. Chou, joue. Pas, tas, cas. »
puis « Bonjour. Vous avez entendu l’alarme ? », sans regarder les mots pendant l'écoute.
Le naturel et la préférence de voix restent à valider à l'oreille.

**Comparer à ×1** fixe le débit et garde la protection des consonnes lorsque l’on change de
personnage, sans écraser son réglage. Les transitions vers une pause des trois variantes
sont amorties sur 7 ms ; aucun changement de durée ni de réglage des deux témoins.

**R plus doux** (coché par défaut en mode cinq voix) atténue seulement le bruit de
friction du R français : plus d'atténuation entre voyelles, moins près d'une consonne
sourde. Le voisement et les durées sont inchangés. Décocher restitue la version
précédente. Les modes historiques ne sont pas modifiés.

**Timbre moins radio** rééquilibre le bas et le médium de la composante voisée avec deux
filtres simples. Le bruit des fricatives et les attaques ne passent pas dans ces filtres.
Le contrôle est indépendant de **R plus doux** et peut être coupé pour une comparaison
à niveau et débit identiques. Les exemples principaux sont des phrases courtes du jeu.

Les 20 phrases test démarrent au clic (ou avec Entrée) sans effacer le texte libre.
Les boutons sont numérotés et le texte reste masqué sauf si on choisit **Voir le texte**.
Leurs transcriptions fixes couvrent les 34 sons distincts de ce profil France (â/a et
un/in sont fusionnés). Les trois phrases de la comparaison timbre restent disponibles
en texte libre et n'imposent aucun traitement supplémentaire au jeu.

**S et CH plus doux** réduit la friction et arrondit sa fin sans changer les durées, les
résonances distinctives ni les attaques de P/T/K. Le S baisse davantage avant un T/K/P
ou en fin de groupe. Dans les 20 phrases × 5 voix, l’audit du bruit aigu seul (rendu
avec grain moins rendu sans grain, même graine et mêmes paramètres) place S puis CH
en tête, devant F et Z ; ce constat ne prétend pas identifier la perception de chaque auditeur.

`node tools/compoui/archives-voix/zia-marc/audit-frication.mjs` refait cette mesure.
Les fichiers `.js.inc` sont des fragments de script classique, lus par `build.mjs` et
testés dans le HTML généré. Ils ne sont volontairement pas traités comme des modules
JavaScript indépendants. Les points d’entrée JavaScript autonomes restent lintés.

Deux passes réversibles dans **Options**, indépendantes :
- **Souffle F et Z** réduit légèrement les deux bruits qui suivent S et CH dans l'audit.
  La vibration du Z et le contraste F/V restent, ainsi que l'attaque du T.
- **Enchaînements plus liés** enlève l'atténuation de début quand deux sons voisés
  s'enchaînent, adoucit la transition du filtre et raccourcit légèrement certains « e »
  faibles et voyelles finales de groupe. Aucune pause ou consonne n'est supprimée.
  C'est un essai de rythme, pas une preuve de correction d'accent.

**Fond moins bourdonnant** adoucit légèrement les hautes harmoniques de la source voisée
avant les filtres de la parole, indépendamment du souffle de S/CH, F/Z et R. Aucun effet
n'est ajouté aux pauses ni à la branche du bruit voulu des consonnes. Sur cinq phrases
tenues de côté × cinq voix, le bruit pseudo-aléatoire aigu au milieu des voyelles était
18,5 dB sous leur composante voisée aiguë (médiane). L’essai à 3 600 Hz abaisse de 1,2 dB
la bande voisée 2,8–6,8 kHz aux jonctions, pour environ 0,07 dB de variation du corps
(350–2 100 Hz). Ce sont des mesures, pas une preuve d’absence d’effet radio à l’oreille.
`node tools/compoui/archives-voix/zia-marc/audit-bed.mjs` refait le comparatif.

**Niveaux équilibrés** réduit les écarts entre voyelles avec une table de gains propre à
chaque timbre, calculée hors ligne. Correction bornée (−3,2 à +2,6 dB), appliquée
uniquement à la branche voisée des voyelles avec raccords de 7 ms ; pas de compresseur,
de nouveau buffer ni de modification des durées. Les consonnes et les pauses sont
identiques échantillon par échantillon lorsque seul ce réglage change.

Sur huit phrases non utilisées au réglage, jouées par cinq voix à ×1, l’écart médian
entre les 10e et 90e centiles de niveau des voyelles passe de 11,6 à 6,7 dB, sans prétendre
mesurer la sonie perçue ni aplatir l’accentuation. Refaire le contrôle avec
`node tools/compoui/archives-voix/zia-marc/audit-levels.mjs`.

**Voix électronique** : option réversible, propre au préréglage sélectionné. La plage
naturelle conserve son plafond de 305 Hz (même si le curseur montrait ×5). L'option
électronique passe à une loi de hauteur directe, jusqu'à environ 900 Hz, et affiche la
fondamentale nominale. À ×5, le préréglage ZIA vise 765 Hz sans modifier le débit.
**Couleur synthé** mélange des harmoniques synchrones uniquement à l’excitation voisée.
Ni bitcrush, ni bruit additionnel, ni nouveau traitement temps réel. Les extrêmes sont
des effets de personnage : la compréhension doit s’évaluer à l’écoute.

## Banc de 64 entrées au maximum

36 identifiants canoniques, 28 places au maximum pour des variantes contextuelles.
Le profil France conserve ses deux fusions. Les variantes sont testables une par une
sans créer de nouvelles pistes, sans fichier audio et sans changer de débit ; les
trois premières entrées sont des essais de fin de groupe AN/IN/ON, désactivées par défaut.
Bornes et doublons contrôlés par le registre ; à 64, les ajouts seront refusés.

La séparation des résonances orales et de la composante nasale suit une piste
acoustique motivée par [Carignan, J. Phonetics, 2014](https://www.sciencedirect.com/science/article/abs/pii/S0095447014000527).
Les gains et seuils précis restent des hypothèses de synthèse, pas des mesures du
corpus ou une preuve que l’accent est corrigé. Les entrées sélectionnées seront
conservées à part ; variantes non probantes ou douteuses clairement marquées.

Les réglages AN/IN/ON de fin de groupe ont été révisés après comparaison de
contrastes. Le banc compte 40 entrées : EU fermé avant occlusive est le quatrième
candidat. Les réglages optionnels restent désactivés dans la lecture normale.
`VARIANTES.md` donne les résultats, témoins, limites et commandes de reproduction.

À 41 entrées, le cinquième candidat isole la réduction du souffle du R entre
voyelles, sans toucher les autres R. Il reste désactivé dans la lecture normale.

À 44 entrées, le banc comprend trois candidats B/D/G avant voyelle,
conservés pour écoute comparative. P/T/K et la lecture normale sont inchangés.

À 46 entrées, V et J ont chacun un essai à bruit central réduit devant voyelle.
Les témoins F et CH, ainsi que l'attaque et la sortie des sons, servent au contrôle.

« Liaisons ciblées » est une option séparée pour le texte libre. Les phonèmes
manuels et les phrases d'exemple restent intacts. Le banc reste à 46/64.

« Écoute à l’aveugle » compare des répliques inédites de jeu à niveau et débit
comparables, sans toucher la lecture normale. La sélection est détaillée dans
`VARIANTES.md` et vérifiée par `audit-ecoute.mjs`.

Budget et plan du pilote : [INTEGRATION-ZIA.md](INTEGRATION-ZIA.md).
Rejouer les mesures avec `audit-budget-voix.mjs` après construction du banc.

Les finales « -tion(s) » du texte libre utilisent les phonèmes existants ;
le T est conservé dans « question », « gestion » et les exceptions documentées.
