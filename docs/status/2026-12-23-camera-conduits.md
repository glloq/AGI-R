# 2026-12-23 : la caméra de R-01 replié reste dans les conduits

Demande de greg : valider que la caméra ne sort pas du conduit en mode compact, en adaptant la taille du conduit ou du robot si besoin.

## Constat (mesuré)
R-01 replié, conduit au volant dans neuf formes de conduit, aller et retour, puis poussé contre les parois :
- **Paroi traversée** : l’œil s’approche à 3 cm d’une paroi, la caméra ne dessinait qu’à partir de 10 cm. La vue s’ouvrait sur la pièce dans toutes les formes de conduit.
- **Toit traversé en descente** : R-01 est posé à la hauteur de sa chenille la plus haute, l’œil 37 cm plus bas sur la pente gardait cette hauteur et arrivait dans le toit (dès 30 cm par mètre).
- **Lampe** : 8 cm devant l’œil, elle passait derrière la paroi touchée.

## Fait
- Limite proche de la caméra à 1,5 cm en vue robot, tête repliée seulement (`FOLDED_NEAR`) ; 10 cm ailleurs, comme avant.
- `World.headDip` : la tête repliée descend avec la rampe sous elle ; caméra, photo, projecteur et lampe la suivent.
- Lampe à 2 cm devant l’œil tête repliée.
- `World.headTilt` : le regard et la lampe s’inclinent avec la pente, en montée comme en descente. L’angle est mesuré de la chenille arrière à l’œil, donc progressif à l’entrée et à la sortie ; il s’ajoute à la visée du joueur, qui reste libre.
- Tailles de R-01 et des conduits inchangées : au plus juste (conduit de 30 cm), il reste 5 cm entre l’œil et le toit.

## Tests
`tests/duct-camera.test.ts` (neuf formes, aller et retour, image 21:9 à 65°) échoue sans le correctif. Suite unitaire entière verte ; images avant/après prises dans le jeu. Jeu : 443,9 → 444,1 ko.

## Limites
Les marches (`stairs`) ne font ni descendre ni s’incliner la tête. Pas de mesure sur matériel réel.
