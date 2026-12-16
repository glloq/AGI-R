# Sons · Composer et modifier depuis UCS-AGIR

Suite de la bibliothèque de 375 recettes 100 % ZzFX sur la branche
`feat/ucs-agir-zzfx-only`. Aucun import obligatoire, aucune modification
du moteur ni du schéma de niveau.

## Parcours auteur

- Lab → Sons → Bibliothèque : raccourcis Catalogue, Composer, Créer ZzFX
  et Importer ; les variantes du niveau sont rangées en ZzFX, compositions,
  importés et variantes réglées. Recherche accent-insensible. Le + d'une
  ligne ouvre un nouveau composé contenant ce son du moteur ou du niveau.
- Catalogue : sélectionner une recette, Écouter, Ajouter au niveau,
  Modifier une copie ou Composer avec ce son. La copie ne change pas la
  recette d'origine.
- Compositeur : ouvrir le panneau Catalogue UCS-AGIR, rechercher/filtrer
  par catégorie, sous-catégorie et favoris, préécouter puis ajouter une
  piste ou remplacer la sélection. Les sons du moteur, du niveau, les
  importés et les pistes locales sont séparés dans leurs listes.
- Sélectionner une piste pour faire apparaître ses cinq réglages : poids
  relatif (volume), hauteur, départ dans le temps, nombre de répétitions,
  intervalle. Les blocs restent déplaçables à la souris ou au clavier.
  Écouter une piste seule, la dupliquer, l'effacer, modifier sa recette
  ZzFX en copie ou créer une nouvelle piste ZzFX. Le mix s'écoute à la
  demande, sans rendu audio hors ligne.
- Designer : les six réglages essentiels (volume, fréquence, forme,
  attaque, tenue, relâchement) sont visibles sans mode expert. Tous les
  autres paramètres, les mutations, les verrous, le code et les favoris
  restent disponibles ; les graines de favoris sont conservées. Charger
  n'importe quelle recette du catalogue sans quitter l'éditeur. Forme
  d'onde, durée, taille et crête dBFS avec avertissement de saturation.
- Annuler ne modifie pas le niveau. Enregistrer effectue une seule
  transaction : la composition et les seuls brouillons nécessaires, sans
  écraser une variante existante. Le décompte des 24 variantes maximum
  est affiché avant enregistrement ; 8 pistes, 32 déclenchements selon
  les limites existantes. Les importations manuelles restent inchangées.

## Architecture / mesure

Catalogue partagé par les trois interfaces, import dynamique, 25 entrées
par page dans le catalogue et 10 dans les sélecteurs compacts. Pas de
chargement des 375 PCM. Préécoute de la seule fermeture de dépendances
de la piste ou du mix ; cache du profil low-spec existant, arrêt de
l'ancienne préécoute. Le designer limite le recalcul visuel à 20 Hz
pendant un glissement et stoppe sa source à la fermeture. Le repère de
lecture de la timeline est également rafraîchi à 20 Hz. Les durées des
buffers et celles des oscillateurs reflètent leurs réglages de lecture.

Mesures build Vite (main 7948947, même base que UCS précédent) :

- JS initial Player : 451,4 ko gzip hors boot, 25,7 ko de Neural Boot
  (identiques à la précision affichée) ; limite 500/30 ko respectée,
  cible 450 ko déjà dépassée sur main.
- Atelier Sons chargé à la demande : 49,17 → 53,47 ko gzip
  (différence +4,30 ko, hors catalogue). CSS 4,79 → 5,14 ko gzip.
- Navigateur de recettes partagé et paresseux : 14,82 ko gzip, CSS 0,63 ko
  gzip. Modal de catalogue : 1,44 ko gzip supplémentaire au clic ;
  les mêmes recettes sont réutilisées par le compositeur et le designer.
  Aucun fichier audio du catalogue dans dist.
- Aucun benchmark matériel FPS/latence. Les 375 recettes restent les
  mêmes ; pas de qualification auditive globale ajoutée.

## Tests

- 399 fichiers de la suite unitaire, 4 317 tests réussis, deux ignorés.
- Après finalisation des dernières retouches UI : 15 tests ciblés
  catalogue, brouillons, timeline, presets ; typecheck via build, lint et
  build terminés. Tests de non-écrasement, fermeture des dépendances,
  export, refus de cycle, limite de 24 variantes et calcul des durées.
- Scénario E2E ajouté : composer depuis le catalogue, ajouter une
  seconde recette, régler le délai, modifier la piste en copie,
  enregistrer/réouvrir, vérifier l'absence de brouillon inutilisé et
  annuler une édition. Scénario existant de regroupement mis à jour.
  Chromium local incomplet ; parcours visuel/in navigateur à valider
  dans la CI et sur l'aperçu. Pas de suite navigateur complète locale.

## Vérification dans Complexe

Ouvrir Sons → Bibliothèque → repérer les compositions existantes, notamment
« Bouton rouge · Relais » ; l'ouvrir, essayer le catalogue, dupliquer ou
modifier une piste puis annuler. Essayer de créer un nouveau son composé
de Relais attraction et d'un autre événement avec deux départs différents.
La logique d'assignation/clips du jeu ne change pas.
