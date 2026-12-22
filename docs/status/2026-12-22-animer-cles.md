# 2026-12-22 : ANIMER-10, poser une clé sans mode « Enregistrer »

Demande de greg : deux clés posées à deux instants ne jouaient rien sans activer « Enregistrer », et
seul « Poser une clé » marchait ; il manquait aussi un moyen simple d'aller à un instant.

- **Cause** : hors « Enregistrer », déplacer un objet changeait la salle ; les deux clés gardaient la même valeur. Le ◆ de la piste écrivait la valeur déjà jouée, sans la pose en attente.
- « Enregistrer » est retiré : avec une animation ouverte, déplacer, tourner ou redimensionner dans Animer prépare une pose. La salle se modifie dans Construire.
- « Poser une clé », Entrée et le ◆ (ou double-clic) d'une piste écrivent la même pose. Sans pose en attente, « Poser une clé » écrit la pose actuelle. Échap ou Ctrl+Z abandonne la pose. « Auto » reste une option.
- **Aller à** : champ à gauche de la règle, instant écrit sur la tête de lecture, trait rouge à tirer sur toute la hauteur. Le glissement ne colle plus à la position de départ. Au-delà de la fin, le message renvoie à la « Durée ».

Pas de schéma, de poids du jeu ni de coût par image changés (Lab seul).
Tests : deux parcours navigateur ajoutés dans `tests/e2e/animation-editor.spec.ts`.
Complexe : inchangée, le bras qui salue (`bras-salue`) suffit pour essayer.
