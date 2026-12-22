# 40 — Guide des animations : onze modes d'emploi

Date : 2026-12-03 ; fenêtre du mode réorganisée le 2026-12-04. Pour les auteurs de niveaux. Aucune ligne de code n'est nécessaire. L'architecture et les limites sont dans [39 Atelier d'animation](39-atelier-animation.md).

**Plus court, depuis le 2026-12-05** ([ADR 0082](adr/0082-mouvements-des-reactions-mise-en-oeuvre.md)). Un geste simple n'a plus besoin d'« Animer » :
- **un objet qui bouge quand le joueur fait quelque chose** (une grille qui monte, une trappe qui tourne, une lampe en fondu) : une action Mouvement dans une réaction d'« Automatiser », réglée par ses champs ou par des **clés posées dans la vue** ([docs/42](42-guide-automatiser.md#faire-bouger-filmer-faire-agir-r-01-v35)) ;
- **un effet en boucle** (néon, gyrophare, ventilateur) : la section **Ambiance** de l'inspecteur de « Construire », « toujours » ou « tant que » un autre objet est allumé ;
- **un plan de caméra ou R-01 qui agit** au moment d'une réaction : les actions « Montrer… » et « Faire agir R-01 », avec « Prendre la main ».

Règle simple : *un geste → une action de réaction ; une chorégraphie (plusieurs objets, courbes, clés intermédiaires) → « Animer »*. On passe de l'un à l'autre par « Affiner dans « Animer » » et « Simplifier en action ». Les animations faites ici restent telles quelles.

Les captures viennent du test de navigateur `tests/e2e/animation-editor.spec.ts` (Chromium, rendu logiciel). Pour les refaire :

```bash
AGI_R_ANIM_SHOTS=docs/assets/animer AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/e2e/animation-editor.spec.ts --trace off
```

## Avant de commencer

Ouvrez AGI-R Lab, chargez une salle, passez en édition (**Éditer**), puis cliquez sur **Animer** dans la barre du haut. Le bouton n'existe qu'en édition : pendant que le niveau joue, la barre ne garde qu'**Éditer**. Le Studio garde la même salle et le même historique : **Annuler** et **Rétablir** défont aussi les animations.

La fenêtre se réorganise pour l'animation : le catalogue et l'inspecteur d'objet s'effacent, la vue 3D devient un aperçu, la timeline prend la place. Cliquez **Construire** (ou recliquez **Animer**) pour retrouver l'éditeur tel qu'il était, vue comprise.

![La fenêtre du mode « Animer »](assets/animer/06-fenetre.jpg)

![Mode « Animer » : onglet Comportements](assets/animer/01-comportements.jpg)

| Zone | À quoi elle sert |
|---|---|
| À gauche, sur toute la hauteur | La **bibliothèque** : les animations de la salle rangées par usage, chacun avec son **+** ; puis les caméras, les aides visuelles, l'import et l'export. L'onglet **Arborescence** reste là pour sélectionner un objet |
| En haut, au centre | L'**aperçu**. Il se cadre sur ce que l'animation ouverte anime ; le sélecteur dans son coin change de vue (voir plus bas). L'aperçu ne change rien à la salle |
| En haut, à droite | Les **réglages** de la clé, de la piste ou de l'animation choisie |
| En bas | Le panneau « Animer » : une barre de lecture, une barre avec les cinq onglets — **Comportements**, **Timeline**, **Robot**, **Logique**, **Diagnostic** — et les clés de pose, puis une **ligne d'état** qui dit ce que le dernier geste a fait et, à droite, ce que le niveau coûte. La poignée au-dessus du panneau règle sa hauteur |

**Les cinq usages.** Le **+** d'un groupe crée une animation prête pour lui. Vous n'avez rien à ranger : une animation se place d'elle-même selon ce qu'elle contient.

| Groupe | Pour quoi | Le « + » vous donne |
|---|---|---|
| **Ambiance** | Ce qui vit seul dès le début : néons, ventilateurs, décor | Une animation en boucle qui démarre avec le niveau. Sélectionnez un objet, choisissez un comportement : il va dedans |
| **Mécanismes** | Ce qui attend un signal : portes, plateformes, réactions | Une animation qui attend. Donnez-lui un comportement ou des poses, puis reliez-la dans **Logique** (§ 7) |
| **Séquences** | Ce qui s'enchaîne : sons, signaux, attentes, autres animations | Une animation avec sa piste d'événements (§ 6) |
| **Cinématiques** | Ce qui prend la caméra ou les commandes | Une animation avec sa piste « Caméra » et une première caméra (§ 8) |
| **Robot** | Ce que fait R-01 | Une animation avec sa piste « Robot », ouverte sur l'onglet **Robot** (§ 11) |

**Les vues de l'aperçu.**

| Vue | Quand la choisir |
|---|---|
| **Cadrer l'animation** | Par défaut : l'objet animé et tout son trajet tiennent dans l'aperçu. Elle se replace quand vous ouvrez une autre animation |
| **Dessus** | Pour un trajet au sol : convoyeur, plateforme, déplacement du robot |
| **Libre** | La vue reste où vous la mettez |
| **Caméra de l'animation** | L'image que verra le joueur pendant une cinématique ; chaque caméra de la salle est aussi dans la liste |
| **Robot** | La vue suit le robot pendant la lecture |

Le bouton à côté du sélecteur replace la vue. Dans toutes les vues sauf « Caméra », vous pouvez tourner et zoomer comme dans l'éditeur.

Trois règles à garder en tête :

1. **L'aperçu ne touche pas à la salle.** « Arrêter » rend chaque objet à sa place.
2. **Visuel ou fonctionnel.** Une rotation, une couleur, une lueur ne changent que l'image. Un objet *solide* qui se déplace, une *lumière allumée*, un *convoyeur* et un *signal* comptent pour le jeu. L'inspecteur le dit pour chaque propriété.
3. **Un indice ne doit dépendre que du fonctionnel.** Si le joueur doit voir une chose pour réussir, allumez une vraie lumière (« Lumière allumée »), pas seulement une lueur.

Raccourcis : Espace (lire/pause), Début et Fin (aller au début, à la fin), Entrée (poser la clé en attente), Échap (abandonner la pose), Suppr (supprimer les clés choisies), Ctrl+C / Ctrl+V / Ctrl+D (copier, coller, dupliquer), flèches gauche/droite (décaler les clés choisies), Ctrl+molette (zoom de la timeline).

---

## 1. Animer un néon

But : un tube qui grésille, comme dans ANIM-01.

1. Sélectionnez le tube (un décor, ou une lumière) dans la vue.
2. Onglet **Comportements** → famille *Éclairage* → **Néon défectueux**.
3. Une animation est créée, s'ouvre et **se joue aussitôt** ; elle tourne en boucle et démarre avec le niveau. La ligne d'état le confirme.
4. Juste à droite de la liste, sous **Réglages**, ajustez **Fréquence des pannes**, **Niveau en panne** et **Variante** (un autre tirage, toujours le même d'une partie à l'autre). L'aperçu continue de jouer avec la nouvelle valeur. Les mêmes réglages sont dans l'inspecteur.
5. **Arrêter** rend l'objet à son état ; **Lire** (Espace) relance.

Deux repères dans la liste :
- La **couleur** à gauche de chaque comportement donne son coût : vert *économe* (quelques images par seconde), jaune *modéré*, orange *continu* (la vue est redessinée sans arrêt tant qu'il joue), bleu *ponctuel* (plus rien après la fin). L'info-bulle le dit en toutes lettres.
- Un comportement **grisé** ne convient pas à l'objet choisi ; son info-bulle dit pourquoi.

Si l'objet est une **lampe** et que la vue est en lumière de travail, la vue passe en « Lampes allumées » pour que l'effet se voie. Ce réglage (bibliothèque → *Aides visuelles* → **Éclairage de la vue**) ne change que la vue d'édition, pas le niveau.

À savoir :
- Sur un décor, le néon fait varier l'**émission** : une lueur, sans lumière ni ombre de plus. C'est le moins cher.
- Sur une lumière, il fait varier l'**intensité**. C'est décoratif : les ombres ne sont pas recalculées et les capteurs de lumière ne voient rien changer.
- Pour allumer vraiment (capteur, marquage révélé), ajoutez une piste **Lumière allumée** avec deux clés (voir § 4).
- Plusieurs tubes sélectionnés partagent la piste. Le réglage **Décalage entre les cibles** de la piste (pas fixe, progressif, alterné, tiré au sort) évite qu'ils grésillent ensemble.

## 2. Configurer un ventilateur

1. Sélectionnez les pales (un décor sans mécanisme).
2. **Comportements** → *Rotation* → **Ventilateur**.
3. Sous **Réglages**, à droite de la liste : **Axe** (X, Y ou Z) et **Vitesse** en degrés par seconde ; une vitesse négative inverse le sens.
4. Si les pales ne tournent pas autour de leur centre, réglez le **Pivot** de la piste (décalage en mètres depuis le centre de l'objet). L'aide visuelle « pivots » le montre dans la vue.

À savoir : la rotation est **visuelle**. Un ventilateur ne pousse rien et sa collision ne tourne pas. Pour un ventilateur qui s'arrête sur un signal, voir § 7.

## 3. Créer un convoyeur

Deux cas, à ne pas confondre.

**Un tapis de décor** (rien n'est transporté) : sélectionnez la bande, **Comportements** → *Matière* → **Défilement de texture**. Seule la texture avance ; l'objet doit avoir une matière texturée.

**Un convoyeur qui transporte** (ANIM-02) :

1. Catalogue du Studio → **Convoyeur**. Posez-le, réglez sa taille et sa **vitesse**.
2. Reliez un interrupteur à son entrée de marche (`in`) ; un autre à l'entrée de sens inverse (`reverse`) si besoin ; un nombre, par exemple un sélecteur suivi d'un bloc de calcul, à l'entrée de vitesse (`speed`, en mètres par seconde).
3. Posez un bloc poussable dessus : il avance avec le tapis, comme le robot.
4. La sortie du convoyeur dit si quelque chose est dessus. Une **plaque de poids** au bout détecte l'arrivée de la caisse.

Le tapis du convoyeur défile exactement de la distance simulée : ce que vous voyez est ce que le jeu calcule.

## 4. Capturer une pose

But : animer un objet en le plaçant à la main, instant par instant.

1. Ouvrez ou créez une animation (**+** d'un usage dans la bibliothèque, ou **+** de la barre de lecture pour une animation vide). Réglez sa durée dans les réglages, à droite de l'aperçu.
2. Placez la tête de lecture : cliquez ou glissez sur la règle, tirez le trait rouge n'importe où dans la timeline, ou tapez l'instant dans **Aller à**, à gauche de la règle.
3. Déplacez, tournez ou redimensionnez l'objet dans la vue. Pour tourner : outil **Tourner**, puis un clic sur un des trois anneaux (rouge X, vert Y, bleu Z) tourne la pose du pas réglé dans « Rotation » ; Maj+clic tourne dans l'autre sens, la touche R tourne autour de la verticale. La vue est cerclée et la ligne d'état annonce la **pose en attente** (Échap ou Ctrl+Z l'abandonne).
4. **Poser une clé** (Entrée), ou **◆** sur la piste : les deux écrivent la même clé. La piste est créée si elle n'existe pas.
5. Avancez la tête de lecture, changez la pose, posez une clé. Recommencez.

Il n'y a pas de mode à activer : dès qu'une animation est ouverte, manipuler un objet dans **Animer** prépare une pose et ne change pas la salle. Pour déplacer l'objet dans la salle elle-même, passez dans **Construire**. Sans rien déplacer, « Poser une clé » écrit la pose actuelle de l'objet choisi (une clé de départ, une pause).

![Une pose attend sa clé](assets/animer/02-pose-en-attente.jpg)

La case **Auto** pose la clé à chaque manipulation, sans confirmation. Elle est désactivée par défaut, pour qu'un geste malheureux n'écrive rien.

Dans la timeline, les clés se choisissent (clic, Maj+clic, Ctrl+A), se glissent, se copient, s'inversent et s'étirent. L'inspecteur règle la valeur exacte et l'**interpolation** d'une clé (linéaire, amortie, par palier, rebond…). Sous les réglages de la piste, ses **courbes** montrent la valeur dans le temps : glissez le point d'une clé vers le haut ou le bas pour changer sa valeur (Ctrl : plus fin ; ↑ ↓ au clavier ; Échap pour renoncer).

![Timeline : deux pistes et leurs clés](assets/animer/03-timeline.jpg)

À côté du choix « Arrivée à cette clé », la courbe de l'interpolation est dessinée : le temps va vers la droite, la valeur monte. Les deux traits fins sont la valeur de départ et la valeur d'arrivée ; une courbe qui passe au-dessus du trait du haut (« Élastique ») dépasse la valeur avant d'y revenir.

![Une clé choisie : son interpolation et sa courbe](assets/animer/09-courbe-interpolation.jpg)

Limites : les anneaux tournent par pas (1° au plus fin) ; un angle exact se saisit dans l'inspecteur. Quand une animation est ouverte, les anneaux ne tournent jamais la salle elle-même. Rotation et échelle sont visuelles.

## 5. Animer un bras robotique

But : un bras à plusieurs segments, comme dans ANIM-03.

1. Construisez le bras avec des pièces séparées : socle, tourelle, bras, avant-bras, pince.
2. Dans l'arbre de scène, **attachez** chaque pièce à la précédente (la tourelle au socle, le bras à la tourelle…). Un objet attaché suit la rotation et le déplacement de son parent.
3. Mode **Animer**, bibliothèque → **+** de « Mécanismes » (ou « Ambiance » si le bras bouge seul). Pour chaque articulation : sélectionnez la pièce, **Timeline** → *Ajouter une piste* → **Rotation**, puis réglez le **Pivot** de la piste sur l'axe de l'articulation.
4. Posez les clés de chaque piste (capture de pose, ou valeurs dans l'inspecteur). Les pistes d'une même animation sont synchrones par construction.
5. Pour une pièce saisie puis déposée : deux objets (la pièce sur la pince, la pièce sur la table) et une piste **Visible** sur chacun, avec des clés par palier.

Ouvrez la scène **ANIM-03** dans le Studio pour lire un exemple complet.

Avec un modèle importé de Blender ([37](37-modeles-importes.md)) : la piste **Pièce articulée** pilote une pièce ou un clip du modèle, de 0 (repos) à 1 (bout de course).

Limite : le bras est une image. Il ne pousse rien et ne bloque pas le robot au-delà de la boîte de chaque pièce posée. Ce qu'il « fait » pour le jeu passe par des signaux (§ 6).

## 6. Synchroniser plusieurs mécanismes

Trois moyens, du plus simple au plus souple.

**Dans une animation** : toutes les pistes partagent la même tête de lecture. Un tapis, une presse et des voyants animés par trois pistes d'une même animation ne peuvent pas se décaler. Pour y ajouter un comportement prêt à l'emploi : onglet **Comportements**, réglez « Le comportement va dans » sur **L'animation ouverte**, puis cliquez le comportement. Il devient une piste de plus et démarre, boucle et s'arrête avec l'animation.

**Entre animations** : piste **Événements** (*Ajouter une piste* → *Séquence*).
- *Lancer*, *arrêter*, *mettre en pause*, *reprendre* ou *remettre au début* une autre animation à un instant donné ; *jouer un son* ; *réaction du robot*.
- *Attendre un signal* : l'animation s'arrête à cet instant jusqu'à ce que le signal soit vrai (ou faux). Un délai optionnel décide de continuer ou d'arrêter.
- *Attendre la fin d'une animation* : l'animation reprend quand l'autre est terminée.
- **Sous-séquence** : joue une autre animation à l'intérieur de celle-ci, plus ou moins vite, plusieurs fois.

**Avec le reste du niveau** : piste **Signal**. Elle donne un nom à un canal (« presse », « terminé ») et des clés oui/non ou des nombres. Un bloc **État d'animation** ou **Valeur d'animation** le lit et le donne au graphe de signaux : une vraie porte s'ouvre, un compteur avance.

La scène **ANIM-04** enchaîne les trois : attente d'un interrupteur de sécurité, lancement du tapis et de la signalisation, attente de la fin du tapis, presse, porte.

**Écrite depuis « Automatiser ».** Quand la séquence ne fait que commander des objets — allumer, attendre, ouvrir, compter —, l'atelier « Automatiser » l'écrit à votre place : « Quand… alors **une suite d'actions…** » pose la séquence, une piste de signal par entrée commandée, les blocs **État d'animation** qui les lisent et la règle qui la lance ([guide](42-guide-automatiser.md#enchaîner-des-actions--une-suite-dactions)). Vous la retrouvez ici parmi les séquences, sous le nom de la suite, avec une piste de signal par entrée commandée (elle porte le nom de l'objet) et, s'il y a des attentes de signal, des sons ou d'autres animations, une piste « Étapes ». Vous pouvez la retoucher ici — lui ajouter un mouvement, déplacer une clé — : elle joue ce que vous écrivez, mais « Automatiser » ne la reconnaît alors plus comme une suite et ne propose plus de la modifier en étapes. Scène d'essai : `?scene=suites`.

## 7. Déclencher une animation par un signal

1. Ouvrez l'animation.
2. Onglet **Logique** → **Ajouter un contrôleur**. Un bloc « Animation » est ajouté à la salle, **en coulisses** : il compte pour la logique, mais il n'est dessiné ni en jeu ni dans la vue (l'œil de l'arborescence le montre).
3. Sur la ligne **Démarrer**, choisissez la source : un bouton, une plaque, un capteur, un bloc logique. Si l'animation démarrait avec le niveau, **Démarre avec le niveau** est décoché du même geste (sinon elle jouerait déjà) ; la ligne d'état le signale et **Annuler** défait les deux.
4. Au besoin, reliez aussi **Arrêter** et **Remettre au début**. **Autres commandes** déplie Pause, Autoriser, Sens inverse, Vitesse et Avancement.

![Onglet Logique : un contrôleur relié à un interrupteur](assets/animer/04-logique.jpg)

Deux modes :
- **Déclenchée par des impulsions** : chaque passage de faux à vrai de « Démarrer » lance l'animation.
- **Suit le signal « Démarrer »** : l'animation avance tant que le signal est vrai et revient quand il est faux. C'est le bon réglage pour une barrière ou un volet commandés par un interrupteur.

Pour essayer sans jouer : le bouton à côté de chaque entrée **force** le signal dans l'aperçu. Rien n'est écrit dans la salle, et tout est relâché en quittant le mode.

Le contrôleur a une sortie (vrai tant que l'animation joue) : reliez-la à une lampe témoin si vous voulez.

**En phrases.** L'onglet commence par un encadré, « En phrases, comme dans « Automatiser » » : les règles de l'animation ouverte, telles que l'atelier « Automatiser » les écrit. D'abord celles qui la **commandent** (« Quand « Mise sous tension » est actif : Lancer « Séquence d'allumage » »), puis, en pointillé, celles qui la **lisent** (« Quand « Séquence d'allumage » est terminée : … »), y compris à travers des portes. C'est une relecture : les cartes en dessous restent l'endroit où l'on relie d'ici.

Pour voir **tout** le câblage de la salle d'un coup, pour combiner plusieurs déclencheurs (ET, OU) ou pour enchaîner (« quand cette animation est terminée, lancer celle-là »), passez par l'atelier **Automatiser** ([guide](42-guide-automatiser.md)) : cliquez une phrase de l'encadré (le graphe s'ouvre sur le bloc que la règle commande) ou **Voir dans « Automatiser »** (sur le contrôleur de l'animation). Sa phrase « Quand… alors Lancer « mon animation » » crée le même contrôleur que le bouton ci-dessus ; dans le graphe, c'est un nœud avec ses entrées « démarrer » et « arrêter », et son menu (clic droit) ramène ici par **Ouvrir « … » dans « Animer »**.

### Blocs logiques : en scène ou en coulisses

Une porte ET, une mémoire, un contrôleur d'animation sont des objets de la salle, parce que c'est entre objets que passent les signaux. Par défaut un bloc posé depuis le catalogue est **en scène** : le joueur voit un petit module, dont le voyant s'allume pour les mémoires, les délais, les séquences et les blocs d'animation.

- **Pour le retirer de l'image** : sélectionnez-le, inspecteur → *Présence en jeu* → cochez **En coulisses**. Il calcule exactement comme avant, mais le jeu ne le dessine plus et le robot ne peut ni le viser ni le saisir. Le Studio le cache à l'ouverture de la salle ; l'œil de l'arborescence, ou « Tout montrer » (Alt+H), l'affiche pour le régler.
- **Pour en faire un élément d'énigme** : laissez-le en scène et placez-le là où le joueur doit le lire. Une rangée de mémoires dont les voyants disent lesquelles sont prises, une séquence dont on suit l'avancement, un module caché derrière une trappe qui explique ce qui commande une porte. Une porte ET, OU ou NON n'a pas de voyant : reliez sa sortie à un « Voyant » si le joueur doit la voir.
- **Règle simple** : si le joueur n'a rien à apprendre du bloc, mettez-le en coulisses.

Seuls les blocs de logique pure peuvent aller en coulisses. Un bouton, un capteur, une lampe restent toujours en scène.

## 8. Construire une cinématique

1. **Caméras.** Placez la vue de l'éditeur là où la caméra doit être, puis bibliothèque → **Caméra depuis la vue**. Recommencez pour chaque plan. Une caméra prise depuis la vue d'ensemble est souvent **hors de la salle** : la bibliothèque l'indique, car en jeu elle verrait les murs de dehors. Dans l'inspecteur : champ, roulis, **Suit du regard** (un objet ou le robot), **Tourne autour de sa cible**.
2. **Animation.** Bibliothèque → **+** de « Cinématiques » : l'animation arrive avec sa piste « Caméra », la première caméra de la salle (créée depuis la vue s'il n'y en avait pas), le déplacement verrouillé et le passage autorisé. Dans ses réglages, **Cinématique** : choisissez ce qui est verrouillé pendant la lecture (déplacement, ou tout), et si le joueur peut la **passer** (touche Entrée).
3. **Plans.** La piste « Caméra » est déjà là (sinon *Ajouter une piste* → **Caméra (plans)**). Chaque plan a un instant, une caméra et une transition ; « par palier » fait une coupe franche. La vue **Caméra de l'animation** de l'aperçu montre l'image par l'œil de la cinématique.
4. **Robot** (facultatif). Onglet **Robot** (§ 11) : aller à un point, se tourner, regarder, allumer sa lampe, sauter, actionner un objet, saisir, réagir. R-01 roule vraiment, en ligne droite vers le point demandé : il est arrêté par un mur, l'animation l'attend, et s'il n'arrive pas elle continue ou s'arrête après le délai réglé. Il ne cherche pas de chemin : donnez-lui des points qu'il peut atteindre l'un après l'autre.
5. **Déclenchement** : comme toute animation (§ 7), ou « Démarre avec le niveau » pour une introduction.

À savoir :
- Une cinématique qui fait agir le robot ou qui attend un signal **ne peut pas être passée** : le Studio le refuse et dit pourquoi.
- Il n'y a qu'une caméra dans le jeu. Une cinématique ne coûte aucun rendu de plus.
- Dans l'aperçu, le robot est une doublure qui suit le trajet demandé. **Tester** montre le vrai robot, avec ses blocages.

Exemple : scène **ANIM-05** (un survol passable, et une visite où R-01 va actionner un interrupteur).

*Autre voie, sans cette animation* : une réaction qui filme (« Montrer un objet », « Montrer R-01 ») et « Prend la main » ([docs/42](42-guide-automatiser.md#faire-bouger-filmer-faire-agir-r-01-v35)). Les plans y sont calculés depuis l'objet montré, sans caméra à poser ; ils se placent là où aucun mur ni meuble solide ne cache l'objet, et une telle cinématique ne se passe pas encore. Scène **Mouvements** (`?scene=mouvements`), réaction « Présentation ».

## 9. Tester et diagnostiquer une séquence

**Dans l'aperçu** (mode Animer) : l'animation ouverte joue seule ; le bouton à bascule en forme de maillon, à droite de la barre des onglets, passe en *aperçu synchronisé* et joue avec elle celles qui démarrent avec le niveau. **Tick suivant** avance d'un trentième de seconde. Le sélecteur de vitesse (× 0,1 à × 4) ralentit ou accélère.

**Dans le vrai jeu** : cliquez **Tester**. La vue reprend toute la largeur, le panneau reste ouvert dessous sur le niveau qui joue ; **Éditer** ramène à l'atelier.

![Test du niveau : état des animations, signaux forcés, journal](assets/animer/05-test.jpg)

- **Animations du niveau en cours** : état de chacune (en cours, en pause, en attente, terminée, bloquée).
- **Pause**, **Tick suivant**, ralenti et accéléré. Les pas de simulation gardent leur durée : le niveau se comporte comme en jeu, seulement plus lentement.
- **Signaux forcés** : imposez la sortie d'un bouton ou d'un capteur pour voir la suite. Ils sont marqués et se relâchent d'un clic.
- **Journal** : départs, fins, attentes, blocages, avec l'instant. Il se filtre.
- **Recommencer** relance le niveau depuis son état initial.

**Onglet Diagnostic** (en édition) :
- *À corriger ou à savoir* : ce qui ne casse rien mais ne fait pas ce que vous croyez, chaque remarque avec le geste qui la règle. Leur nombre s'affiche sur l'onglet, même quand un autre volet est ouvert.
  - « Rien ne lance cette animation » : **Démarrer avec le niveau** la fait partir seule, **La relier à un signal** ouvre le volet où un bouton ou un capteur la commande.
  - « Elle a un contrôleur, mais rien n'arrive sur « Démarrer » » : **Relier « Démarrer »**.
  - « Elle n'a aucune piste » (ou seulement des pistes désactivées) : **Ouvrir**.
  - « Cet objet est solide et tourne (ou change de taille, ou disparaît) à l'image seulement » : l'obstacle reste où la salle le pose. Sans gêne pour un objet qui tourne sur lui-même ; pour ouvrir un passage, animez son **Déplacement**, qui est simulé, ou posez une porte du catalogue. **Ouvrir la piste** y mène ; la même remarque est écrite dans l'inspecteur de la piste.
- *Conflits* : deux pistes qui écrivent la même propriété du même objet, et la règle qui les départage. Dans la timeline, ces pistes portent un **!** orange : l'info-bulle dit qui d'autre écrit, le clic ouvre ce diagnostic.
- *Compteurs* : animations et pistes, pas simulés (dont ceux au repos), évaluations au dernier pas, événements déclenchés, visuels animés (écrits ou inchangés à la dernière image).

![Diagnostic : deux remarques, chacune avec son geste](assets/animer/08-diagnostic-conseils.jpg)

Si une animation ne part pas : regardez d'abord « À corriger ou à savoir », puis **Autoriser** (un lien faux bloque tout), puis la colonne « Remarques » de son état. Elle dit ce que l'animation attend, avec le nom de l'objet (« attend « Bouton vert » (actionnez-le, ou forcez ce signal) »), si un obstacle bloque un solide qu'elle déplace, ou pourquoi elle s'est arrêtée (délai d'attente dépassé, action du robot refusée, groupe exclusif occupé).

**Supprimer.** Une animation que rien d'autre ne cite part d'un clic sur sa corbeille. Si des blocs de signal la commandent ou la lisent, ou si d'autres animations la lancent, une question s'ouvre sous le bouton et liste ce qui partira avec elle ; « Annuler » a le focus, Échap renonce. Même chose pour une caméra dont des plans se servent. Dans tous les cas, Ctrl+Z ramène tout.

![Supprimer une animation commandée par un bloc : la question, sur place](assets/animer/10-confirmation.jpg)

## 10. Réutiliser une animation dans un autre niveau

**Dans la même salle**, sur d'autres objets : ouvrez l'animation, sélectionnez les nouveaux objets dans la vue, bibliothèque → **Réutiliser** → *Copier pour la sélection*. Une copie est créée ; ses cibles sont remplacées, dans l'ordre, par les objets sélectionnés.

**Vers une autre salle** :

1. Bibliothèque → **Exporter cette animation…** (elle et ce qu'elle utilise : sous-séquences, caméras, gestes de R‑01 qu'elle joue) ou **Exporter la bibliothèque…** (tout, gestes compris). Vous obtenez un fichier `.json` de type `agi-r-animations` (version 2 ; un fichier de version 1, sans gestes, se lit toujours). Un geste seul s'exporte depuis Robot › Gestes (bouton ⤓ du geste).
2. Dans l'autre salle : mode Animer → sélectionnez les objets qui doivent recevoir l'animation → **Importer…**.
3. Une piste dont la cible existe sous le même identifiant la garde. Sinon elle est reportée sur la sélection. Une piste sans cible possible est écartée, et le Studio dit lesquelles.

Les identifiants en double sont renommés ; une action « Geste » suit son geste renommé. Une action vers un geste absent du fichier et de la salle est retirée et signalée. L'import est refusé si la salle dépassait 64 animations ou 16 caméras ; au‑delà de 16 gestes, les gestes en trop ne sont pas importés et le Studio les nomme. Robot › Gestes › **Importer…** lit le même fichier et choisit le premier geste importé.

Les contrôleurs et leurs liens ne voyagent pas avec l'animation : ils appartiennent à la salle. Refaites-les dans l'onglet Logique (§ 7).

---

## 11. Faire agir le robot

But : R-01 va quelque part, regarde, réagit, actionne un objet, sans que le joueur le pilote.

1. Bibliothèque → **+** de « Robot ». L'animation s'ouvre sur l'onglet **Robot**, avec une première action (une réaction) à 0 s.
2. Placez la tête de lecture à l'instant voulu (un clic dans la timeline, ou le champ des secondes), puis cliquez une action de la palette : elle se place à cet instant.
3. Réglez-la sur sa ligne. Pour **Aller à un point**, trois raccourcis : **Dans la vue** (puis un clic sur le sol ou un objet), **Centre de la vue** (le point du sol que l'aperçu regarde ; la vue « Dessus » aide à viser) et **Objet sélectionné** (R-01 va à la place de l'objet, et s'arrête devant s'il est solide). Pour **Regarder**, **Viser** : la ligne de visée suit le pointeur, un clic la fixe. Pour **Actionner**, **Dans la vue** puis un clic sur l'objet (seuls les objets qui s'actionnent sont pris).
4. **Dans la vue, le trajet** (aide « Trajectoires ») : un trait mauve du départ à chaque destination, avec un piquet ; une flèche au sol pour chaque « Se tourner » ; une ligne de visée pour chaque « Regarder » ; un trait de l'œil à l'objet pour chaque « Actionner », vert à portée, rouge trop loin. Glissez un piquet pour déplacer la destination, la pointe d'une flèche pour tourner le cap (Ctrl : au degré) ; Échap pendant le glisser rend la valeur. Un « Actionner » trop loin est aussi dit dans **Diagnostic**, avec **Approcher** qui ajoute l'« Aller à » qui manque. Un « Aller à » qui passerait tout droit à travers un objet fixe devient rouge à partir de l'objet, avec une croix là où R‑01 le heurterait : **Diagnostic** le dit, et **Contourner** ajoute des points de passage autour (Ctrl+Z pour revenir). Pour un trajet compliqué, le plus simple est de **piloter R‑01** : testez le niveau, cliquez « Enregistrer le trajet » dans Diagnostic, conduisez au clavier (et actionnez, saisissez, allumez la lampe, sautez, bougez la tête comme en jeu), puis « Arrêter et écrire ». Le trajet devient des « Aller à », et vos actions sont écrites là où vous les avez faites, à la tête de lecture. Une animation lancée par un bouton ou une séquence ne trouve pas forcément R‑01 au départ de la salle : réglez son **Départ supposé** en haut du volet Robot (X, Z et cap, le point visé, ou « Devant l'objet » sélectionné). Le trajet, les remarques et l'aperçu en partent ; le jeu, lui, part toujours de là où est R‑01. Pour l'essayer pour de vrai, testez le niveau et cliquez « Depuis le départ supposé » dans Diagnostic : R‑01 y est posé, puis appuyez sur le bouton qui lance l'animation (ou forcez son signal).
5. **Commandes du joueur** : laissez-les libres, verrouillez le déplacement, ou tout, pendant que l'animation joue.
6. Lisez l'aperçu en vue **Robot** ou **Dessus** : une doublure va droit à ses points. **Tester** montre le vrai robot, arrêté par les murs.
7. Déclenchez l'animation comme une autre (§ 7).

![Onglet Robot : les actions de R-01, dans l'ordre](assets/animer/07-robot.jpg)

À savoir :
- Une animation a une seule piste « Robot », de 32 actions au plus. Les mêmes actions se voient dans la timeline.
- R-01 ne cherche pas de chemin : donnez-lui des points qu'il peut atteindre l'un après l'autre.
- Le trajet dessiné part du point de départ de la salle, cap 0° : c'est celui du début du niveau. Une animation lancée plus tard fait partir R-01 d'où il se trouve.
- Une animation qui fait agir le robot ne peut pas être passée par le joueur.

## Garder un niveau léger

- Regardez le **budget du niveau**, à droite de la ligne d'état : le nombre d'images par seconde que les animations demandent une fois le niveau lancé (20 au plus). « Niveau au repos » veut dire que la vue ne redessine rien tant que le joueur ne bouge pas. Les animations qui attendent un signal ne sont pas comptées.
- Regardez la **couleur** des comportements : vert et bleu ne coûtent presque rien, orange redessine la vue en continu. Un niveau peut en porter plusieurs, mais gardez les « continus » pour ce que le joueur regarde.
- Préférez une **lueur** (émission) à une lumière, et une **texture qui défile** à une géométrie qui bouge.
- Une animation **finie** qui tient sa pose ne coûte plus rien. Une boucle coûte tant qu'elle tourne.
- Un **clignotement** ne redessine l'image qu'à ses changements ; une pulsation douce la redessine en continu.
- Plusieurs objets sur **une piste** (jusqu'à 32) valent mieux que 32 pistes.
- Un décor animé n'est plus regroupé avec les décors fixes : il coûte un appel de dessin. Animez ce qui se voit.
- L'onglet Diagnostic et la scène **ANIM-06** (0 à 500 animations d'un bouton) donnent des chiffres sur votre machine. Les mesures de référence sont dans [39 § 12](39-atelier-animation.md).
