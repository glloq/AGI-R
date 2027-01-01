# 199 · Z-PET, le jouet qui parle (Z-PET-1)

Demande de greg (2026-12-27) : intégrer au Lab et au niveau 2 le Z-PET de la branche `feature/z-pet-companion` (`prototypes/z-pet`, modèle R7), avec ses mouvements et ses sons. Décision : ADR 0271.

## 1. Ce qu'il fait

| Moment | Ce qu'il fait |
|---|---|
| R-01 arrive (2,5 m, réglable) | se réveille, dit bonjour, le suit des yeux |
| E | répond, à tour de rôle : joie, curiosité, rire, bavardage, surprise, danse |
| E, 4 fois en 8 s | refuse |
| R-01 reste | parle de lui-même toutes les 20 s, sauf « Ne bavarde pas tout seul » |
| R-01 s'en va | l'appelle, se fatigue, s'endort au bout de 30 s |
| Son entrée est inactive | dort sans un bruit, ne répond plus à E |

Sa sortie est active tant qu'il est réveillé. Rien n'est tiré au hasard : la même partie donne la même chose.

## 2. Ses gestes

Quinze, dans `content/z-pet-gestures.ts` : les dix réactions parlées du prototype (mêmes phrases, mêmes poses, mêmes durées) et cinq muettes (oreilles, regard, clin d'œil, danse, sommeil). Huit articulations (`content/kit-joints.ts`) : deux oreilles, deux paupières, le regard de côté et en hauteur, le bec, la bascule du corps.

## 3. Dans le Lab

- **Construire** : Outils › Interactions › Personnages › « Z-PET », ou le Catalogue. Sa fiche règle la distance, le bavardage, la hauteur de sa voix, son débit et son grain ; « Gestes » choisit ce qu'il fait à chaque moment.
- **Animer** : ses huit articulations ont un curseur, un geste tout fait se pose en clés. ✎ dans sa fiche en fait une animation du niveau : les mouvements viennent de l'animation, la voix reste celle du geste.
- **Meshs** : 12 pièces mobiles avec leur min et leur max, ses gestes à essayer. Une copie publiée reste un Z-PET, bougé par le jeu.
- **Orchestrer** : « Quand il voit R-01 arriver », « est touché », « est touché trop souvent », « voit R-01 partir », se réveille, s'endort ; actions : chaque geste, l'endormir jusqu'à nouvel ordre, le réveiller. Ce qu'il fait seul y est écrit en phrases.
- **Sons** : « Voix du Z-PET » et « Petits moteurs », à écouter, remplacer ou couper.

CLERK et le Z-PET passent par la même liste, `content/puppets.ts` : un personnage de plus est une ligne de plus.

## 4. Sa voix

`audio/z-pet-voice.ts` reprend la synthèse du prototype (profil C, « électronique usée », 8 kHz, 5 bits) et ses servos (style 2). Le son d'un geste est calculé une fois, puis gardé. Il sort par le lecteur de sons du jeu : volume, distance, murs et coupure du son s'appliquent. Volume baissé de 10 dB à la source le 2026-12-27 (greg : « trop fort »).

## 5. Dans Complexe et au niveau 2

*Validé par greg le 2027-01-01 et sorti de Complexe ([docs/178](178-complexe-a-juger.md)) : ce qui suit décrit la carte de test `complexe-valides-accueil`.*

- **Complexe** : au sol de l'accueil, devant la capsule. Son au revoir est une animation d'Animer lancée par une réaction.
- **Niveau 2** : posé dans la réserve facultative par le fil du niveau 2. Pour qu'il se taise pendant que SIMONE joue ses notes, relier son entrée à une condition, ou l'endormir par une réaction.

## 6. Limites

- Un seul objet sonore par Z-PET : un geste coupe le précédent.
- Endormi ou de loin, il se redessine moins souvent (20 et 10 fois par seconde).
- Un geste demandé par une réaction le réveille, sauf s'il est endormi « jusqu'à nouvel ordre ».
