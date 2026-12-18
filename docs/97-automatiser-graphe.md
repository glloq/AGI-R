# 97 · Automatiser : un seul graphe, capacités à gauche, inspecteur à droite

Date : 2026-12-17. Fil « Améliorer l'onglet Automatiser », questions 920-939. Suite de la refonte de greg (PR 231, `docs/automatiser-orchestrateur/`).

## Retour de greg (920, 2026-12-17)
1. Logique cachée encore à faire.
2. Volets gauche et droit pas utilisés comme partout ailleurs (Construire, Animer).
3. Outils et UI/UX pas adaptés à la construction en nœuds, ni à comprendre comment un objet est relié à une logique.
4. Mauvaise utilisation de l'espace et des fenêtres ; capacités pas comprises intuitivement.
5. Trois fenêtres (Mixte, Réactions, Câblage avancé) qui font la même chose sous trois formes : incompréhensible au premier regard.

Décision 921 (greg) : **un seul graphe**.

## Constat sur Complexe (main 0989de2)
- Les 23 réactions apparaissent trois fois : liste Logique à gauche, liste Réactions au centre, cartes de Mixte. Le câblage est un quatrième dessin (graphe des fils seuls).
- Le volet droit montre le niveau et une miniature 3D, jamais le nœud choisi : il n'y a pas d'inspecteur.
- Logique cachée (absente d'Automatiser) : `trap.on` des dalles (« Interrupteur de la dalle » → 2 dalles), `trap` effondrement, `route` des plateformes mobiles (mode `auto`/`signal` + `on`), `spring` du tremplin, convoyeur (`conveyor.on`), capsule (sortie au départ, recharge), 2e vantail d'une porte du plan, animations jouées dès le début.
- Fausses alertes ZIA (choix et mots-clés) : corrigées par la PR 245.

## Cible (maquette `docs/97-automatiser-graphe/maquette.html`)
- **Gauche, onglets « Capacités | Arborescence | À vérifier »** : Capacités montre, pour l'objet choisi (graphe, vue 3D ou liste par pièce), ce qu'il *signale* (Quand…), ce qu'il *sait faire* (Faire…) et ce qu'il *fait seul* (⚙ intégré). On glisse une capacité dans le graphe pour créer une réaction déjà remplie. Plus une rangée « toujours disponibles » (niveau commence, minuterie, texte, son, ZIA écrit, mémoire).
- **Centre, un seul graphe** filtré par pièce (la pièce de la caméra par défaut), avec la vue 3D repliable au-dessus comme dans Animer. Nœuds : objets (vert), réactions (orange, phrase Quand/Faire lisible dans le nœud), mémoires (violet), ZIA et ses personnages (vert vif), niveau (gris). Trois traits : *tant que* (plein), *quand* (tirets), *intégré* (pointillés). Tirer d'une sortie vers une entrée crée un fil ; on choisit alors « tant que » ou « quand ». Cliquer un nœud éclaire sa chaîne et grise le reste.
- **Droite, inspecteur du nœud** : phrase éditable de la réaction (Quand / Seulement si / Faire, ▶ Essayer), ou pour un objet : ce qui le pilote, ce qu'il pilote, ses capacités, son comportement intégré avec « Régler dans Construire → » et « Remplacer par une réaction ».
- La logique intégrée est **lue** depuis les champs existants (pas de nouveau format, pas de montée de schéma) ; on ne la déplace pas dans les réactions.

## Lots proposés (après validation de la maquette)
- **AUTO-1** Lecture de la logique intégrée dans `level-logic.ts` (trap, route, spring, conveyor, capsule, vantail, autoplay) + tests ; affichée dans la liste actuelle en attendant le graphe.
- **AUTO-2** Volet droit = inspecteur du nœud/objet choisi (réutilise les fiches existantes de reactions-panel).
- **AUTO-3** Volet gauche = Capacités (catalogue des déclencheurs/actions par objet, tiré du catalogue des ports `object-ports.ts`), glisser vers le graphe.
- **AUTO-4** Graphe unique : GraphView étendu aux réactions, mémoires et intégré ; filtre par pièce ; Mixte/Réactions/Câblage retirés de la barre (gardés derrière un menu le temps de la transition).
- **AUTO-5** Complexe adaptée pour tester chaque lot.

## Avancement (2026-12-18)
- Faits et sur main : AUTO-1 (intégré), AUTO-2 (3D + fiche dans le volet droit), AUTO-3 (Capacités), AUTO-4a (Graphe), AUTO-4b (fiche de réaction/mémoire à droite, choix de greg), dialogues de ZIA et déclencheur « statistique atteint ». AUTO-4c (tirer des fils) et AUTO-4d (glisser une capacité) : PR 272 et suivante.

## AUTO-4e — retirer les vues Réactions et Câblage : ce qui manque encore au graphe
Essai du 2026-12-18 : ouvrir l'atelier directement sur le Graphe casse 13 des 24 premiers tests navigateur de l'atelier, parce qu'ils s'appuient sur des outils qui n'existent que dans « Câblage avancé » ou « Réactions ». Avant de retirer ces vues, il faut porter dans le graphe (dans cet ordre) :
1. ✓ (AUTO-4e.1) **Blocs logiques** (palette ET/OU/minuterie/compteur/comparateur…) : glisser un bloc dans le graphe, l'insérer sur un fil.
2. ✓ (AUTO-4e.2) **Réglages d’une règle** (durée, seuil, « N fois », « sinon ») dans le volet droit, comme les réactions (AUTO-4b).
3. ✓ (AUTO-4e.3) **Mémoires, modèles, liens d'état, mouvements** : création depuis le graphe (menu « + Nouveau… » de la barre du graphe ; un mouvement s'enregistre depuis l'action Mouvement d'une fiche, dockée à droite) (bouton « + » ou Capacités) ; la liste de Réactions n'aura alors plus de rôle propre.
4. ✓ (AUTO-4e.6 : Maj+clic, « Dupliquer avec leurs fils » / Ctrl+D, « Isoler » ; copier/coller passe par Ctrl+C / Ctrl+V de Câblage ou de la vue) **Montages** (sélection multiple, dupliquer avec fils, copier/coller, isoler) et ✓ (AUTO-4e.4) **graphe au clavier** (flèches de nœud en nœud, L puis L ou Entrée sur la cible pour tirer un fil, F2 ouvre la fiche, Échap annule).
5. ✓ (AUTO-4e.5, 1re moitié) Ouvrir l'atelier sur le Graphe (puis sur la dernière vue choisie, `graph` dans les préférences) ; les tests des anciennes vues démarrent sur elles (`automationWithoutGraph`, tests/e2e/helpers.ts). ✓ (AUTO-4e.7, 2026-12-18, oui de greg) Onglets retirés : « Réactions » et « Câblage avancé » n'ont un onglet que pendant qu'ils sont ouverts (« En grand » depuis la fiche de droite, ou le test) ; l'atelier est renommé « Orchestrer ».

## Questions ouvertes
- 922 : la vue 3D au-dessus du graphe (comme Animer) ou dans le volet droit (comme aujourd'hui) ?
- 923 : à l'ouverture, filtrer sur la pièce où est la caméra (reco) ou montrer tout le niveau ?
