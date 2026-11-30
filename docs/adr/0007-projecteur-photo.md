# 0007 — Projecteur photo à focale fixe

## Décision

La photo du R‑01 est projetée par un spot dont la carte de lumière (`SpotLight.map`) est une diapositive carrée : la photo au centre, du noir autour. Le noir n’émet aucune lumière. Le cône passe par les coins de l’image.

**Focale fixe.** Rapport de projection 1,5 : sur toute surface du cône, l’image mesure la distance divisée par 1,5. Elle n’est jamais limitée par l’objet visé. Elle déborde sur ce qui est derrière, l’objet porte une ombre, et la luminosité décroît avec le carré de la distance.

**Indices codés.** Les trames du moiré et du chiffre masqué restent dans la face du lecteur, avec un plan dédié : leur lisibilité fait partie du contrat de l’énigme. La validation d’un lecteur est géométrique (`read-photo`), jamais lue sur les pixels.

**Coût.** Une lumière à ombre n’existe que pendant la projection. Sa carte d’ombre (512 px en économique, 1 024 px sinon) n’est recalculée que si le projecteur bouge. Les programmes pour la lampe, le projecteur et les deux ensemble sont compilés après le premier rendu.

## Conséquences

L’ancienne projection par face (plan additif borné) disparaît pour les photos ordinaires. Une photo sombre projette peu de lumière, comme un vrai projecteur. Le temps GPU de la carte d’ombre du projecteur n’est pas mesuré sur matériel ancien.
