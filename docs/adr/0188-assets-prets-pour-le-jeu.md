# 0188 — Assets du kit prêts pour le jeu : boîtes mesurées, En jeu repris du kit

Décision du 19 décembre 2026 (docs/116, fil « Simplifier et préparer les assets 3D »).

Les boîtes de collision des meubles sous lesquels R-01 passe sont **mesurées une fois** sur les
constructeurs du jeu (`tools/model-audit/under.mjs`) et écrites en parts de la boîte
(`src/content/kit-colliders.ts`), au plus 6 boîtes (8 pour deux meubles). Elles restent côté
Studio (`kitCollidersFor`) : le jeu lit seulement les `colliders` enregistrés dans le niveau. Le
poids du jeu ne bouge pas (472,7 ko).

Un objet du kit ouvert seul dans Meshs prend son état « en jeu » du kit (`kitGameSetup`) : même
solidité, même rôle, mêmes boîtes que s'il était posé depuis le catalogue.

Un objet sans matériau physique sonne selon la finition de son modèle (`entityFamily`) au lieu du
béton ; son matériau, s'il en a un, passe toujours avant.

Écarté : calculer les boîtes au chargement à partir du maillage (coût au chargement, et le jeu ne
charge pas les constructeurs du décor avant la salle) ; donner un matériau physique à chaque objet
posé (refusé par le schéma pour un objet non solide, et cela changerait l'adhérence sans le dire).

Revenir en arrière : retirer une entrée de `underColliders` rend la boîte entière à ce meuble pour
les prochains posés ; les niveaux enregistrés ne changent pas.
