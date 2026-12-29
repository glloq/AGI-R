# 29 décembre 2026 — Percussions pour Bascule et Luciole

Base 2937a2b9. Dans tools/music-midi/MidiCompoCouche, ouvrir les lecteurs HTML autonomes ou importer les MIDI dans Sons. Bascule-Entrainante (90 bpm à la noire pointée) et Luciole-Normale (80) gardent trois mélodies et ajoutent une piste de percussions sur le canal 10. Les réglages de densité sont fixés par morceau. Chaque lecteur permet les solos et exporte le mélange actif. Aucun changement du catalogue ou du runtime.

Contrôles locaux par Node et lecture des événements MIDI. 16 mesures en 6/8, 23 040 ticks par piste à 480 PPQ, son synthétisé sans valeur non finie. Le rendu General MIDI du canal 10 reste à vérifier dans le Lab, ainsi que l’écoute dans Firefox.