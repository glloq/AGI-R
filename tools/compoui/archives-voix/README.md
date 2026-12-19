# Voix AGI‑R : dossier de reprise

Ce dossier conserve les essais de voix de décembre 2026 sur la branche COMPOUI. Rien ici n'est importé par le Lab ni par le lecteur. Les démonstrateurs ne sont ni un moteur de synthèse vocale validé ni les voix définitives du jeu.

## Repartir du dernier état

Avec Node 24, depuis la racine du dépôt :

```sh
node tools/compoui/archives-voix/testeurs/09-debit-rapide/build.mjs /tmp/AGI-R-voix.html
```

Ouvrir ensuite le HTML dans le navigateur, même hors ligne. Il contient le générateur et les recettes ZzFX, pas de clips vocaux enregistrés. La prononciation reste approximative ; corriger les phonèmes dans le volet de la page si nécessaire. Les réglages saisis dans un onglet ne sont pas sauvegardés entre deux ouvertures : les valeurs conservées ici sont les préréglages du testeur et les choix du chantier.

Le pré-réglage numérique exact est dans `testeurs/09-debit-rapide/ui.js` (`voices`), la retouche des recettes est dans son `build.mjs`.

| Personnage (repères provisoires) | Direction | Débit demandé | Hauteur de base |
| --- | --- | ---: | ---: |
| ZIA | informatique, nette et rapide | ×3,80 | ≈ ×1,27 |
| Moustachu, yeux ronds | sombre et solennelle, pauses plus longues | ×2,35 | ≈ ×0,73 |
| Moustachu, yeux points 1 | douce et tranquille, peu de souffle | ×2,55 | ≈ ×0,99 |
| Moustachu, yeux points 2 | normale mate et directe | ×3,10 | ≈ ×0,92 |
| Smiley, bouche ZIA | normale claire et plus expressive | ×3,35 | ≈ ×1,10 |

Une seule banque de 36 phonèmes ; A/B retiré du testeur le plus récent, mais conservé dans les sources des étapes précédentes. Les cinq accès sont dans l’en-tête. Débit de ×0,5 à ×10, hauteur indépendante de ×0,2 à ×5, timbre, articulation, grain, pauses et mélodie. Le mode protégé raccourcit moins les consonnes ; le multiplicateur est une cible, pas la vitesse réelle sur toutes les phrases. Les points et les virgules ne produisent pas la même pause. Le « ? » change aussi l’intonation.

## Décisions d’écoute à conserver

- ZzFX en priorité, pour limiter le poids et le calcul final. Pas de bruit d’ambiance nécessaire à l’évaluation des phonèmes. Le test d’ambiance est archivé, pas repris dans l’interface finale.
- V2 : progrès global perçu par Greg ; environ un tiers des sons à retravailler. La V3 cible 12 sons et ne change pas les 24 autres. Voir [V2](../V2.md) et [V3](../V3.md) pour les recettes et les mesures.
- R : le R voisé fixe a été préféré globalement au R rugueux, mais reste perfectible. Le test de R variable selon sa place dans le mot est conservé comme candidat, pas actif dans le testeur final.
- V : une confusion avec le F a motivé une version avec vibration plus précoce et souffle raccourci. Conservée dans le testeur, avec le R voisé fixe.
- « Chou / joue », « cœur / queue », « pas / cas » ont motivé les retouches J / Œ / P / K. Elles sont actives dans le dernier testeur, mais non intégrées au Lab. Le J français est le code `zh`, le C dur est `k`. La comparaison avec les recettes précédentes reste disponible dans la version 02 et les testeurs A/B.
- Les essais distinguant le timbre, la reconnaissance et le rythme ne sont pas des validations de parole. Garder les sous-titres pour tout indice lors d’une éventuelle intégration. Fixer cinq profils après écoute ; ne pas supposer que le débit extrême passe dans le jeu.

## Rejouer les étapes

Les neuf dossiers `testeurs/` conservent le HTML source, le JavaScript et le générateur. Chaque `build.mjs` accepte un chemin HTML en argument. Les seize scripts `planches/` recréent les tests de mots et de phrases, l’articulation, consonnes, nasales, glissantes, voyelles, accentuation, R, V/T, V/F, V2/V3 et le comparatif avec bruit. Chaque script accepte aussi un chemin de sortie :

```sh
node tools/compoui/archives-voix/planches/generer-phrases-v3.mjs /tmp/AGI-R-phrases-V2-V3.html
node tools/compoui/archives-voix/planches/generer-vf.mjs /tmp/AGI-R-V-F.html
```

Les 25 générateurs ont été exécutés localement. Les HTML de planches contiennent leurs propres extraits synthétisés, uniquement à l’ouverture du fichier de test ; aucun WAV ni HTML de sortie n’est commité. Les fiches de tests V2/V3 existantes restent à côté de ce dossier.
