# O02c — Câblage avancé, sous-nœuds et séquences industrielles

Date : 2026-12-15. Départ a526f290dbea19ec7753c8c448b98494f9f562a3. Révision UI/UX 0.8. Étude autonome ; aucun changement du Lab, du schéma Room ou du joueur. G0 et G1 non franchis ; G2 en attente de validation auteur.

## 1. Livrables et reproductibilité

- [Prototype O02c](prototypes/AGIR-Automatiser-O02c.html), 56 891 octets (55,56 Kio), Git blob attendu `067b6cb0b0d8bb44f55f680ac21c15909234983c`. HTML/CSS/JS autonome sans dépendance, sans serveur.
- [Tests de maquette](prototypes/test_o02c.py), Git blob attendu `7f6ccf7224adeb7d5cc359008f7d25024b85e84a`. Python est utilisé uniquement pour le banc de vérification Playwright, jamais pour le prototype ou le jeu. Exécuter depuis le dossier prototypes :
```bash
python -m pip install playwright
python -m playwright install chromium
python test_o02c.py
# Ou avec un Chromium déjà disponible :
CHROMIUM_PATH=/usr/bin/chromium python test_o02c.py
```
Le script a été exécuté localement sur le fichier exact, Chromium via page.set_content, 1366×768 sauf tests de résolution, avec assertions sur interactions et état interne. `node --check` du script JS extrait réussi. Aucune exception JS signalée dans les trois campagnes. Les tests de copie de mémoire positionnent deux nœuds via helper de fixture, puis utilisent le câblage et les dialogues de l'UI. Les captures sont produites en dossier temporaire. Aucun test de production exécuté.
- O02b reste la référence pour les réactions contextuelles, robot, caméra et ZIA. O02c est une maquette spécialisée complémentaire, pas une fusion complète des deux, pas un remplacement de V15 ou du Lab.

## 2. Câblage : interactions et sémantique
| Besoin | Présent et éprouvé dans O02c | Limite |
|---|---|---|
| Fils | clic sortie puis entrée, glisser directement, Bézier, sélection de branche et déconnexion | SVG/DOM de maquette ; conserver Canvas GraphView en production |
| Typage | bool cercle vert / nombre carré bleu, titres et filtrage | catalogue de 9 types illustratifs ; pas le registre complet ni les ports natifs |
| Palette | sélection de sortie filtre les blocs et raccorde la première entrée compatible du bloc choisi | sélection explicite d'entrée si plusieurs compatibles à étudier ; pas d'insertion sur fil natif |
| Conflit | confirmer remplacement d'une entrée occupée, annuler sans mutation | validation simplifiée, pas toutes règles Room |
| Boucle | refuse un cycle dirigé dans cette fixture | ne sait pas les boucles retardées autorisées par signalOrder ; ne pas reproduire cette restriction dans le Lab |
| Sélection | Maj+clic, rectangle Maj+glisser, déplacement de sélection | pas encore alignement/distribution, routage manuel, grille magnétique |
| Vue | pan, zoom centré, Cadrer, zoom/pan conservés par vue et réouverture | état en mémoire seulement, pas de persistance |
| Annuler/rétablir | transactions de câblage, groupe, positions et édition séquence | réinitialise la simulation ; historique limité à 40 snapshots de maquette, réutiliser historique natif |
| Navigation | Auteur, Système, Arbre, Plan schématique et Signaux | feuilles fixes ; table des liens uniquement ; pas de vrai plan, index complet ni bus inter-World |

Fixture initiale : 8 nœuds et 5 fils, présence → ET A, valeur → comparateur ≥3 → ET B, sortie ET vers porte et voyant atelier (deux destinations). Bouton auxiliaire et convoyeur libres. La porte reflète la consigne dans la simulation ; pas d'animation physique ni de collision. Convoyeur.out représente présence et non marche, mais pas de mécanique de convoyage dans cette maquette. La bascule RS est un état simplifié de simulation. Ne pas déduire d'un résultat de maquette que chaque type a exactement cette sémantique native.

## 3. Sous-nœuds
Candidat validé logiciellement sur fixture : projection éditoriale et calcul de frontière. Le groupe de comparateur + ET expose deux entrées (nombre et booléen), une sortie avec deux destinations, et conserve les cinq liens natifs du modèle de maquette. Seuls quatre fils sont visibles dans la vue repliée, le cinquième est interne. Ouvrir le modal liste les connexions et propose ouvrir l'onglet ; l'onglet édite les mêmes membres, affiche leurs connexions internes et permet de localiser les dépendances externes. Le modal est un aperçu, pas encore un éditeur complet. Une sortie interne supplémentaire peut être exposée explicitement sans créer de lien. Un fil déjà raccordé reste visible. Débrancher une branche ne retire pas les autres. Le dégroupage ne modifie aucun lien. Le déplacement d'un groupe modifie uniquement les coordonnées de présentation.

| Option | Analyse | Direction |
|---|---|---|
| Cadre simple | économique et lisible pour petits montages mais ne réduit pas le graphe | conserver |
| Sous-nœud de projection | compacité, navigation et ports réels ; calcul de bord et identité à vérifier | privilégié |
| Nouveau module exécutable | nécessite contrat runtime, paramètres et état par instance | différé |
Limites : pas d'imbrication, pas de regroupement chevauchant, pas de modal d'édition interne ni de création/renommage libre de feuille. Les ports de bord sont calculés ; ordre par position verticale de source pour limiter croisements dans la fixture. À intégrer à l'algorithme de placement natif sans créer un moteur de dessin parallèle. L'échange de vue et la suppression du groupe restent distincts de la suppression d'une logique.

## 4. Copie / remappage
La maquette permet la copie de groupes constitués de blocs logiques (ET/NON/comparateur/RS), pas d'objets physiques. Nouveaux IDs pour membres et état de bascule ; liens internes remappés ; chaque entrée externe peut garder sa source, être réaffectée à une source de même type ou laissée libre. Les sorties externes ne sont pas copiées par défaut ; sélection explicite de destinations compatibles libres. Validation du candidat complet : pas de double destination sur une entrée, pas de boucle, limites 500 entités/150 liens du modèle illustratif. Refus sans mutation du modèle. Les paramètres et l'état de test ne sont pas confondus : la copie ne réutilise pas l'état mémorisé courant. Tests : conflit de deux sorties vers même entrée refusé ; nouvelle destination convoyeur.in libre ; liens d'origine inchangés ; annulation ; deux bascules alimentées par des sources différentes, états indépendants.
Ne pas assimiler cette copie au remappage natif complet : pas de dépendances clips, mémoires de réaction, messages, terminaux, ressources audio ou cross-World. Reprendre duplicateMontage/retargetReaction et catalogue O01b pour l'intégration. Pas de bibliothèque de modules partagés ni mise à jour rétroactive automatique.

## 5. Séquence industrielle et test temporel
Cinq étapes : attente pièce → sortie vérin → fermeture pince → rentrée vérin → libération. Chaque étape comporte une action, un capteur attendu et un délai maximal, modifiables ; déplacement, ajout, retrait et renommage d'étape. Le banc de simulation avance manuellement de 1 seconde, sans boucle permanente. Timeout et arrêt conservent les commandes émises, réarmement de fixture remet capteurs et commandes à zéro. Modification de séquence interdite pendant exécution, undo/redo réarme. Chronogramme à la demande : 7 pistes (2 commandes + 5 capteurs), 40 échantillons maximum aux pas manuels ; trace textuelle 40 entrées maximum. Le chronogramme est une photographie des échantillons et non une mesure entre deux pas.

Premier dessin : formulaires d'édition de chaque étape en permanence, seulement deux étapes entièrement visibles à 1366×768 avec banc ouvert (capture inspectée). Révision finale : résumé compact de chaque étape dans le centre, édition dans inspecteur sélectionné. Les cinq étapes sont entièrement visibles à 1366×768 avec banc ouvert (assertion sur rectangles DOM et capture inspectée). La lecture séquentielle ne doit pas obliger à scroller pour comprendre le cycle simple. Le mode « étape active » doit conserver état et progression sans déplier automatiquement toutes les étapes.
Cette séquence est un modèle d'étude ergonomique ; pas de nouveau GRAFCET natif. O10 devra établir la correspondance avec actions, conditions, wait/until, mémoire, timeout, relance et annulation déjà supportés, et étudier les extensions nécessaires. Pas de garde de sécurité physique ni de commande de matériel réel.

## 6. Preuves de maquette
| Campagne | Résultat observé |
|---|---|
| Graph / navigation | simulation ET+seuil ; groupe/dégroupe conserve liens et sorties ; fan-out ; ouverture modal et onglet ; zoom conservé après changement et fermeture ; undo/redo |
| Fils | refus type et cycle ; annulation remplacement ; confirmation remplacement ; drag-and-drop ; palette filtrée et ajout lié ; sélection d'une branche et retrait isolé |
| Sélection | Maj+clic, rectangle, déplacement réel de nœud, annulation position |
| Signaux | liste de 7 liens après ajout et localisation de destination |
| Copie | sortie supplémentaire, refus double destination, remappage d'une sortie libre, conservation original, undo, mémoires de bascule indépendantes |
| Cycle | 5 transitions nominales, délai dépassé à 5 s d'attente vérin, commande conservée, arrêt, réarmement, modification timeout et undo |
| Trace | 3 échantillons affichés sur chronogramme après 2 pas, fermeture sans arrêter cycle |
| Vue | 5 résolutions sans débordement horizontal document, Focus et 5 étapes entièrement visibles |
Ces assertions ont réussi sur prototype final ; ne sont pas des PASS S01–S45 du runtime. Aucun benchmark CPU/RAM du Lab, aucune mesure de temps auteur, aucune qualification accessibilité complète.

| Résolution | Stage hors banc | Débordement horizontal document |
|---|---:|---:|
| 1366×768 | 846×600 px | 0 |
| 1440×900 | 920×732 px | 0 |
| 1920×1080 | 1400×912 px | 0 |
| 800×600 | 390×361 px | 0 |
| 390×844 | 390×520 px (empilé) | 0 |
Mode Focus : 1366×600 px à 1366×768. À 800 px, le panneau est étroit et le cadrage explicite nécessaire ; mobile non qualifié pour créer des circuits. Pas de mesure de latence ou d'échelle ; prototype reconstruit le DOM et les fils à la demande et redessine les fils pendant les déplacements. Le coût de 500 entités/150 fils, virtualisation et cadence native restent à étudier.

## 7. Conclusion et garde d'intégration
Retenir comme **hypothèses de cible** : approche O02b pour intention/fiche/mixte et O02c pour éditeur graphique, sous-nœuds, séquences compactes et diagnostic. Ne pas fusionner les deux simulateurs HTML dans AGI-R. Préparer une seule interface de Lab au-dessus de Room, GraphView, levelLogic, editor.commit et des ateliers propriétaires. 
Prochaine étape O02d : revue de consolidation et validation auteur sur tâches représentatives ; mesurer les gestes complets et temps/erreurs avec contexte initial identique, baseline Lab et qualification O00. Définir les lots minimaux d'intégration O03/O04, puis les fonctions avancées O05–O12. Si G0/G1 restent ouverts, préparer les spécifications et les tests, pas de code de production. Les références du prototype ne prouvent aucun port nouveau, et le comportement de la maquette ne doit pas être repris au détriment de la sémantique native.
