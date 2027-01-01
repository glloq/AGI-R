# 166 — Des nœuds de logique qui se lisent dans l'onglet ZIA (lots ZN)

Demande de greg (2026-12-23) : une vue globale qui montre ce que fait chaque nœud ; des cas, et si,
sinon si, sinon, do while ; un nœud des mots écrits par le joueur qui mène droit aux réponses, au
hasard ou non ; tout lire en minuscules sans accents ; attente, émotion, début, fin ; une forme
reconnaissable par nœud. Puis : « idéalement une node par type de message ? téléphone, réseau
faible, hors réseau (via HP), notification sinon ».

## ZN-1 — Le moteur

| Nœud | Ce qu'il fait |
|---|---|
| Téléphone, Notification, Haut-parleur | Un outil par canal ; c'est le même nœud Message (`say`), son canal se change à droite |
| Selon le réseau (`net`) | Sorties bon réseau (niveaux 3 et 2), réseau faible (1), hors réseau (0) ; créé avec ses trois messages reliés |
| Si / sinon (`if`) | Comme avant ; « + Sinon si » en fait des Cas |
| Cas (`cases`) | 1 à 6 conditions lues dans l'ordre, la première vraie l'emporte, sinon « sinon ». « Remplir les cas selon… » : humeur, affection, mémoire |
| Boucle (`loop`) | Un nombre de fois ; tant que (vérifié avant) ; une fois puis tant que (do while). Créée avec un message qui revient à elle |
| Mots reconnus (`typed`) | Question facultative (vide : elle écoute) ; groupes de mots et familles ; un de ces mots, tous, dans l'ordre, code exact |

- **Plusieurs réponses** : toute sortie peut mener à plusieurs nœuds (`also`), l'un est pris au hasard
  (jamais deux fois de suite le même) ou chacun son tour (`vary`). Dans le graphe, glisser une seconde
  fois la sortie d'une réponse du joueur sur un autre nœud l'ajoute ; à droite, liste des suites.
- **Lecture des mots** : minuscules, sans accents ni ponctuation, `œ` lu `oe`, pluriels tolérés. Les
  mots sont rangés sous cette forme ; « Essayer une phrase » dit quelle sortie elle prend.
- **Une boucle ne bloque jamais** : plafond de tours obligatoire (99 au plus), et tout circuit sans
  attente ni question, même dessiné à la main, respire 1 s entre deux tours. Quitter une boucle par un
  autre chemin garde le compte de ses tours si on y revient.
- Tours, repos et tirages sont dans la sauvegarde. Champs et nœuds ajoutés, tous facultatifs : pas de
  montée de schéma. La place des nœuds dans le graphe n'est plus dans le jeu exporté.
- Orchestrer compte les mémoires lues par les conditions des dialogues.

## ZN-2 — Le graphe

- Une silhouette, une couleur et un signe par sorte (`dialogue-shapes.ts`), les mêmes sur les outils :
  bulle = parle, fiche à encoche ou coin plié = répond, pointe = décide, pile = répète, sablier =
  attend, pilule = ressent, demi-pilule = début ou fin.
- Chaque nœud écrit ses réglages (`dialogue-node-view.ts`) : texte, humeur, condition en toutes
  lettres, mots écoutés par sortie, 🎲 et nombre de réponses. Un oubli s'y voit aussi (boucle dont aucun
  tour ne revient, groupe sans mot). L'infobulle donne le texte entier.
- Sous 60 % de zoom, le nœud ne garde que son signe et l'essentiel, en grand.
- Les flèches qui reviennent passent sous les nœuds, en pointillé ; deux nœuds ne se couvrent plus.
- L'essai de la conversation laisse choisir le réseau et quelles conditions sont vraies.

## Où le voir

*Validé par greg le 2027-01-01 et sorti de Complexe ([docs/178](178-complexe-a-juger.md)) : ce qui suit décrit la carte de test `complexe-valides-accueil`.*

Complexe, `parties/99-zia-logique.ts` : dialogue « Devine ma couleur ». En jeu, téléphone (C), écrire
« jeu ».
