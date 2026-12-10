# ADR 0156 — Recettes et ressources de lecture audio

Date : 2026-12-10. Statut : première tranche du socle audio.

Les anciens contenus utilisent des identifiants de cues dans les signaux, les terminaux, les réactions et les animations. Ces identifiants résolvent une recette interne de couches ordonnées, avec délai, durée et gain. Chaque couche est un oscillateur ou un bruit filtré. La Web Audio API programme les couches sur événement. Aucun changement de schéma de niveau n’est nécessaire à cette étape.

Le lecteur de session possède son contexte, ses deux tampons de bruit déterministes et ses voix. Les tampons sont réutilisés selon la durée à la fréquence du contexte. Les sources et les nœuds de traitement sont déconnectés à la fin de la voix. Le lecteur les arrête explicitement à sa fermeture.

En surcharge, les effets remplacent les voix les plus anciennes au-delà de 32 couches simultanées ou programmées. Douze places séparées protègent les notes d’annonce du trafic des effets. Une nouvelle annonce peut remplacer des notes programmées par une annonce précédente. Les sous-titres préservent les chiffres audibles. Ces limites sont des valeurs initiales qui restent à qualifier avec les futurs profils et des scénarios réalistes.

Les données d’édition, les fichiers externes et les composites viendront avec un schéma validé. La future musique pourra avoir sa propre planification sur l’horloge audio et passer par le même contexte avec un bus distinct.
