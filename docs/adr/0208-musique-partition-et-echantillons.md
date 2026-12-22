# 0208 — Musique : une partition compacte jouée sur des échantillons fabriqués par ZzFX

Décision du 22 décembre 2026 (docs/136, lot MUSIQUE-1, demande de greg).

Une musique est un champ facultatif d'un haut-parleur : quatre pistes de notes dans un texte compact. Le Lab lit le fichier MIDI ; le jeu n'en connaît pas le format. ZzFX fabrique chaque instrument une seule fois, à quelques hauteurs, et une note relit l'échantillon le plus proche à la bonne vitesse.

Le moteur est un module à part, chargé seulement par un niveau qui a une musique. Ses échantillons vont dans la mémoire audio commune du profil, avec une version plus légère pour les plus vieux PC et le mode Éco.

Écarté : ZzFX à chaque note (tout un son à calculer pendant le jeu) ; des oscillateurs par note comme les mélodies `tune` (plus de nœuds pour un son plus pauvre) ; une banque SoundFont (plusieurs mégaoctets) ; un fichier MIDI gardé dans le niveau (un lecteur de plus dans le jeu). Les mélodies `tune` restent : elles sont liées aux claviers à code.
