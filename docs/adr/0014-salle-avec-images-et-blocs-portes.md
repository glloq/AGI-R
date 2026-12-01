# ADR 0014 — Salle avec ses images en un fichier ; blocs qui tombent, s’empilent et montent en ascenseur

Date : 2026-12-01. Statut : accepté.

## Contexte

Une salle qui utilise des textures importées (`tex-…`) ne se partageait qu’en deux fichiers : le JSON de la salle et le pack de textures GLB, qui contient toutes les textures du navigateur. Ouvrir le JSON seul affichait le motif « texture absente ».

Les blocs poussés restaient sur leur plan horizontal. La salle « Hauteurs » a besoin d’objets qui changent de niveau, sans moteur physique (docs/03 : anciens PC d’abord).

## Décision

1. **Format `agi-r-room-bundle` v1** : `{ format, version, room, images: [{ id, label, data }] }` en JSON, avec les images en base64. Il contient seulement les textures importées que la salle utilise : matériaux de faces, marquages et écrans de calage (`textureIdsOf`). Les images livrées (`img-…`) restent dans le jeu.
2. **Validation complète avant toute écriture** : le schéma du fichier, la salle (`roomSchema`), puis chaque image. Une image doit être utilisée par la salle, peser 8 Mio au plus et être un PNG, un JPEG ou un WebP reconnu par sa signature. Les dimensions sont ensuite vérifiées au décodage (`checkTexture`). Les textures gardent leurs identifiants, donc la salle reste valide. Un fichier groupé est limité à 48 Mio, une salle seule à 1 Mio. Un fichier refusé n’enregistre rien.
3. **Blocs poussés, sans physique** : la position d’un bloc reste une donnée de l’état (3 nombres), comme avant.
   - Un bloc franchit un rebord de 7 cm (`BLOCK_STEP`), par exemple la plateforme d’un ascenseur posée au sol.
   - Poussé au-delà d’un bord, il descend sur le solide le plus haut placé sous lui.
   - Une plaque de poids compte toute la pile posée sur elle.
   - Un ascenseur emporte les blocs posés sur lui et leurs piles (`cargo`, `raise`). Il s’arrête si sa charge heurterait un solide ou le robot.

## Conséquences

- Une salle texturée se partage en un seul fichier et se rouvre à l’identique dans un autre navigateur.
- Le base64 grossit les images d’un tiers. Le pack GLB reste le format pour Blender.
- Les blocs servent maintenant aux énigmes à plusieurs niveaux. Exemple dans « Hauteurs » : le bloc qui tombe de la mezzanine, la caisse montée par l’ascenseur cyclique.
- Les objets portés à la main ne s’empilent pas. Les collisions restent alignées sur les axes : pas d’OBB.
