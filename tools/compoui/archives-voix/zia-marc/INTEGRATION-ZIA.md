# Pilote ZIA, sans voix intégrée à ce stade

## Mesure du banc

Reproduction : construire le HTML avec `node build.mjs`, puis
`node audit-budget-voix.mjs`. Chromium hors ligne, GPU inutilisé,
CPU normal et ralenti ×4 (émulation CDP, **pas** le vieux PC de Greg).
Déclenchement de la synthèse, normalisation et paquet WAV chronométrés ensemble.
Pas de décodage, d'attente de lecture WebAudio ni de rendu 3D compté.
144 rendus par condition après cinq premiers clics sur cinq chargements de
page. Ordre témoin/variantes alterné ; ne pas déduire une accélération des
variantes des écarts de temps (chauffe et bruit du cloud).

| Débit de parole | CPU | Répliques courtes avec sélection, médiane / P95 | Durée audio max. | PCM Float32 max. |
|---|---:|---:|---:|---:|
| ×2,5 | normal | 4,0 / 6,0 ms | 0,755 s | 65,1 Kio |
| ×2,5 | ralenti ×4 | 20,3 / 44,7 ms | 0,755 s | 65,1 Kio |
| ×1 | normal | 9,3 / 27,5 ms | 1,520 s | 131,0 Kio |
| ×1 | ralenti ×4 | 40,6 / 91,9 ms | 1,520 s | 131,0 Kio |

Échantillon : 32 lectures par ligne du tableau. Pour la même courte réplique
à débit ×2,5, premier rendu CPU ralenti : 75–239 ms (5 essais). Le long
enchaînement, 7,062 s audio à ×1, a culminé à 323 ms sur le CPU ralenti
(4 lectures) et 608,3 Kio PCM. Le P95 ignore certains pics : une lecture
courte à ×2,5 avec variantes a atteint 194 ms dans ce test. Ne pas
générer ce son de façon synchrone sur le fil qui dessine la scène.
Les buffers témoin/variante ont exactement le même nombre d'échantillons.
À 22 050 Hz mono Float32, le payload d'une seconde vaut 86,1 Kio ;
aucune mesure ici des copies ni du RSS du navigateur. Le testeur HTML
complet (interface incluse) pèse 125 723 octets, 42 555 octets gzip.
Ce ne sont pas les octets ajoutés au jeu, qui n'importe pas le testeur.

## Plan d'intégration proposé

1. **Une salle et une voix**, trois à cinq répliques courtes sous-titrées et
   vérifiées à l'oreille. Utiliser les phonèmes relus par l'auteur pour
   les indices au début. Les textes créés à la volée restent en mode
   sous-titré seul si la lecture est incertaine. Ne pas déplacer la logique
   de dialogue, de portée, des choix ou de progression.
2. **Lancer sur une nouvelle livraison ZIA**, pas dans les boucles de
   dessin de l'interface : conserver `ZiaRuntime` comme source de
   `ZiaPost`, en respectant `via`, la sortie choisie et la portée existante.
   Accrocher dans le coordonnateur d'exécution qui consomme le post livré ;
   numéro de post associé à l'instance du niveau pour empêcher relecture
   dès qu'un écran ou un sous-titre redessine. Pas de relecture de l'historique.
3. **Synthèse hors du fil principal** dans un Web Worker chargé à la demande.
   Une requête en cours, transférer un seul `Float32Array` (sans WAV,
   sans copie au passage du Worker), créer et jouer un seul buffer mono via
   la sortie audio existante. Les répliques connues peuvent être préparées
   pendant le chargement de leur salle, jamais tout le niveau d'un coup.
   Si le son n'est pas prêt à temps ou la voix désactivée, le sous-titre
   reste disponible. Annuler la lecture si salle changée ou portée perdue.
4. **Réutiliser le cache PCM plutôt qu'ajouter un cache parallèle** :
   `PcmCache.obtainAsync` mutualise une génération identique ; clés par
   version de synthèse + phonèmes + voix + options, portée `room`.
   Commencer avec un sous-budget voix de **512 Kio dans les 2 Mio PCM
   d'Ultra Low**, pas en plus. À 22 050 Hz, c'est ~5,94 s mono sans surcharge.
   Limiter à une voix en lecture et contrôler les stats bytes, peak,
   hits, evictions et overBudget. Libérer/transférer les buffers sans les
   stocker deux fois et laisser les sons d'énigme prioritaires.
5. **Comparer voix coupée/allumée sur le vieux PC**, même salle, résolution,
   caméra et action. Mesurer temps d'image P95, clic→son à froid et en cache,
   cache maximum, dialogue simultané avec un indice sonore. Critère pilote
   proposé : aucun son d'indice perdu, pas de nouveau pic récurrent au-delà
   du budget d'image (50 ms à 20 FPS, 33,3 ms à 30 FPS) et surcoût P95 d'image
   ≤1 ms à scène identique. Ce sont des cibles, pas des résultats mesurés.

Les 46 entrées sont 36 identifiants canoniques et dix variantes de contexte
expérimentales. Le moteur du jeu et `main` ne sont pas concernés par les essais
et aucune voix n'est activée par défaut.
