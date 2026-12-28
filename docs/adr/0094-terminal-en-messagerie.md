# ADR 0094 — Le terminal en messagerie cartoon

Date : 2026-12-06. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Détail : [docs/50](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/50-terminal-messagerie.md).

## Contexte

L'auteur veut un écran de terminal plus joyeux et plus intuitif. Trois pistes ont été maquettées dans le jeu : bonbon, arcade, bande dessinée. Six variantes BD / manga ont suivi, puis six styles cartoon façon messagerie de téléphone en marron et en vert. Le choix final :
- un fond de conversation à points ;
- des bulles aux angles arrondis, vertes à gauche (la console) et jaunes à droite (le robot) ;
- un en-tête vert ou marron.

Il demande aussi que l'en-tête ne garde que le bouton fermer, qu'un clic à côté ferme le terminal, et que le bouton de vue disparaisse.

## Décision

1. **Deux thèmes de plus** : `chat-green` et `chat-brown` (salle v46). La migration ne change que la version.
   - Un programme sans thème reste en phosphore : rien ne change pour les niveaux existants, Ghost Protocol compris.
   - Seuls les terminaux **créés** à partir de maintenant prennent `chat-green` (`NEW_TERMINAL_THEME`, depuis un modèle ou une conversion en mot de passe).
   - La démo des terminaux passe en `chat-green`.
2. **Même DOM pour tous les thèmes**. L'apparence est en CSS seul ; aucune règle de jeu ne dépend du thème.
   - En-tête : voyant, nom, mode et **✕**.
   - Barre du bas : **💡 Indice**, le champ, **Envoyer**.
   - Les thèmes messagerie font du voyant un avatar où le **vrai visage de la console** (`paintFace`) est dessiné dans un petit canevas 2D, seulement quand le visage change.
3. **Plus de bascule de vue** : bouton, touche V et aide « V vue » sont retirés. La vue reste celle du programme et se tourne seule vers l'écran quand une image s'affiche (docs/47 § 13).
4. **Défilement lettre par lettre** : c'est maintenant une case de « Réglages », avec la même clé du navigateur, donc le choix du joueur est gardé. Un clic ou Espace affichent toujours la ligne d'un coup.
5. **Fermer par un clic à côté du texte** (sur la vue 3D) : le clic est pris en phase de capture et arrêté, le jeu ne le voit pas. Le même clic ne choisit donc pas un objet et ne tourne pas la vue. La session se ferme comme avec Échap, et une conversation en cours reprend à la connexion suivante.
6. **La partie 3D sans habillage** : les coins de caméra et l'étiquette de la vue (« R-01 · VUE ARRIÈRE ») sont retirés. On n'y voit que le terminal.
7. **Police** : Fredoka (SIL OFL 1.1, latin, graisses 500 et 700 ; 16,24 + 15,90 kB), dans `src/assets/fonts` avec sa licence. Elle n'est demandée par le navigateur qu'à l'affichage d'un thème messagerie : mesuré, 0 requête avant l'ouverture, 2 après.

## Conséquences

- Pas de rendu en plus et pas de travail par image : fond à points, bulles, ombres décalées et contours sont statiques, sans flou ni animation continue. L'avatar n'est redessiné que lorsque le visage change.
- Les quatre anciens thèmes gardent leur style, avec le nouvel en-tête et la nouvelle barre du bas.
- La saisie reste du texte (`textContent`), jamais du HTML. Les réponses ne sont pas protégées contre l'inspection du navigateur ; rien ne change sur ce point.
- Mesuré par rapport à `main` : CSS principal 58,06 → 65,38 kB (12,73 → 14,14 kB gzip) ; module `terminal-ui` 14,41 → 14,32 kB (5,76 kB gzip) ; plus les deux fichiers de police, chargés seulement à l'affichage d'un thème messagerie.
