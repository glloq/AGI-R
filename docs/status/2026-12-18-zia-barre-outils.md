# 2026-12-18 — Onglet ZIA : distribution condensée et barre d'outils des dialogues

Demande de greg (2026-12-18 10 h 48) : « ajouter les boutons pour créer un dialogue plus facilement… une tool bar en haut ? » et « gagner de la hauteur avec la sélection des ZIA au-dessus, condenser au max (dans le volet gauche ou en réglage) ».

## Fait
- **Distribution** (`cast-bar.ts`) : plus de bandeau en haut de la page ; une rangée de 5 petits visages en tête du volet gauche (nombre d'écrans en pastille), une ligne « Nom · rôle · N écrans » pour celle choisie, puis le pli « Écrans et qui ils montrent ». Gain : ~120 px de hauteur pour le graphe. L'IA choisie est celle d'un nouveau dialogue (et l'inverse : changer l'IA du nouveau dialogue change la sélection).
- **Barre d'outils** (`dialogue-editor.ts`) au-dessus du graphe : un bouton par nœud avec son signe (💬 Message, ☰ Choix, ⌨ Texte, ⏱ Attente, ☺ Humeur, ◉ Visage, ⑂ Condition, ■ Fin ; ajouté après le nœud choisi et relié), puis ⤢ tout voir, 🗑 retirer le nœud choisi, ▶ essayer la conversation. Les mots se cachent si la colonne est étroite (signes seuls).
- **« ＋ Dialogue »** et le choix de l'IA au bout de la rangée d'onglets, comme un onglet de plus (Meshs).
- Le volet gauche ne garde que la liste des dialogues ; le graphe prend toute la hauteur restante.

## Tests
- `npm run typecheck`, `npm run lint` : OK.
- e2e `zia-*.spec.ts` + `terminal-editor.spec.ts` : 23/23 ; nouveau test « distribution condensée… barre d'outils » (`zia-dialogues.spec.ts`).
- Aucun changement du jeu (Lab seulement) : poids du jeu inchangé.

## Où tester
- Lab › ZIA › Dialogues : la distribution en haut à gauche, cliquer un visage puis « ＋ Dialogue ».
- Choisir un nœud, cliquer ⏱ Attente dans la barre : le nœud arrive relié après lui ; 🗑 le retire.
- ⤢ recadre le graphe ; ▶ revient à l'essai de la conversation à droite.
