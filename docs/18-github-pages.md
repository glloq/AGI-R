# Tester sur GitHub Pages

Constat du 2026-11-30 : `https://glloq.github.io/AGI-R/` sert le commit `6ff285a`, la dernière fusion dans `main`. Les lots E1 à E5 (édition 3D, rotation, matériaux, textures, marquages) existent seulement sur la branche `claude/zen-heisenberg-xhasfb`. Ils ne sont donc pas en ligne.

## Pourquoi le site ne montre pas tout

1. **Seul `main` est publié.** Le workflow « GitHub Pages » ne se lance qu’après un CI réussi sur un push vers `main`. Une branche de travail n’est jamais publiée.
2. **Deux publications concurrentes.** Dans les réglages Pages, la source est encore « Deploy from a branch ». À chaque push sur `main`, GitHub lance donc aussi « pages build and deployment » (Jekyll). Ce build publie les fichiers bruts du dépôt : `index.html` y charge `/src/main.ts`, du TypeScript non compilé, à la mauvaise adresse, et la page reste vide. Notre workflow publie ensuite le build Vite (`dist/`), et c’est la dernière publication qui reste en ligne. Si le CI échoue, seule la publication Jekyll a lieu et le site est cassé jusqu’au prochain CI réussi.
3. **Un CI instable bloque la publication.** Deux commits de la branche (`f802d8d`, `fc6e873`) ont échoué en CI sur des tests e2e pilotés au clavier. La fonction de test `face` attendait au plus 3,5 s *réelles* pendant que la simulation avançait sur une horloge figée. Sur les runners GitHub, plus lents, ce délai ne suffisait pas. La fonction compte désormais en temps simulé, et les cinq scénarios de conduite ont un budget de 120 s.
4. **Cache.** Pages sert les fichiers avec un cache d’environ 10 minutes. Après une publication, recharger sans cache (Ctrl+F5).

## Comment corriger et tester

- **Réglage à faire une fois** (par le propriétaire du dépôt) : *Settings → Pages → Build and deployment → Source : « GitHub Actions »*. La publication Jekyll disparaît et seul le build Vite testé est servi.
- **Publier une branche** : fusionner dans `main` ; le CI, puis Pages, publient en 10 à 15 minutes.
- **Tester une branche sans toucher `main`** :
  - *Artefact du CI* : chaque CI réussi joint `agi-r-beta` (le dossier `dist/`) à son exécution, dans l’onglet Actions. Le build attend l’adresse `/AGI-R/`. Décompresser l’archive dans un dossier `AGI-R`, lancer `python3 -m http.server 8000` dans son dossier parent, puis ouvrir `http://localhost:8000/AGI-R/`.
  - *Publication manuelle* : le workflow Pages accepte « Run workflow » sur une branche choisie, une fois ce fichier présent sur `main`. L’environnement `github-pages` doit autoriser cette branche (*Settings → Environments → github-pages → Deployment branches*). La branche remplace alors le site de `main` jusqu’à la publication suivante.
  - *En local* : `npm ci`, puis `npm run dev`, ou bien `npm run build` et `npm run preview`.

## Ce qui change sur github.io

Le site est statique : aucune fonction ne dépend d’un serveur. Les limites viennent du navigateur.

| Fonction | Sur github.io |
|---|---|
| Sandbox, Studio, Player, édition 3D, matériaux, marquages | Identiques au local. |
| Textures importées, pack de kit actif, brouillon Studio, sauvegarde de campagne | Stockés dans IndexedDB : propres à ce navigateur et à cet appareil, jamais partagés. Pour transmettre des textures, utiliser le pack de textures GLB. En navigation privée, le stockage peut être refusé ou effacé : les surfaces affichent alors le motif « texture absente » et le pack de kit reste inactif. |
| Origine partagée | Tous les sites `glloq.github.io/*` partagent la même origine. Les bases portent des noms propres au jeu (`agi-r-assets`, etc.), mais un autre projet de ce compte pourrait les lire ou les effacer. |
| Import de textures | Calcule l’empreinte avec `crypto.subtle`, disponible seulement en HTTPS ou sur `localhost`. Sur github.io, cela fonctionne. Une adresse locale en `http://192.168…`, ouverte depuis un autre appareil, ferait échouer l’import. |
| Aller-retour Blender | Le site exporte et réimporte les GLB. La retouche se fait dans votre Blender, et les scripts `tools/blender/*.py` s’exécutent sur votre machine. |
| WebGL 2 | Obligatoire. Sans WebGL 2 (vieux pilote, accélération désactivée), un message l’indique. Le rendu logiciel fonctionne mais il est lent. |
