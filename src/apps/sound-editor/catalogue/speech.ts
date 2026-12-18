// Lab only. Plain ZzFX arrays also consumed by the offline listening bench.
const oral = 'Voyelles orales', nasal = 'Voyelles nasales', glide = 'Semi-voyelles', consonant = 'Consonnes';
function target(id: string, ipa: string, example: string, subcategory: string, frequency: number,
  filter: number, sustain: number, release: number, shape = 2, noise = 0, slide = 0, curve = 1) {
  const attack = subcategory === consonant ? .002 : .008;
  const volume = shape === 4 ? .33 : .47;
  const zzfx = [volume, 0, frequency, attack, sustain, release, shape, curve, slide, 0, 0, 0, 0, noise, 0, 0, 0, 1, 0, 0, filter];
  return { id: 'fr-' + id, label: `/${ipa}/ · ${example}`, subcategory, zzfx, seed: 107 };
}

// A single low-pass approximates brightness. No independent formants or nasal zeros.
const vowel = (id: string, ipa: string, example: string, cutoff: number, curve: number, nose = false) =>
  target(id, ipa, example, nose ? nasal : oral, 138, -cutoff, nose ? .16 : .14, .035,
    2, nose ? .05 : 0, -.035, curve);
const burst = (id: string, ipa: string, example: string, filter: number, ms: number) =>
  target(id, ipa, example, consonant, 120, filter, ms / 2000, ms / 2000, 4);
const voiced = (id: string, ipa: string, example: string, filter: number, ms: number, noise: number) =>
  target(id, ipa, example, consonant, 126, filter, ms / 1000, .014, 2, noise);

export const speech = [
  vowel('i','i','i · lit',1150,1), vowel('u','y','u · lune',875,1), vowel('ou','u','ou · roue',380,1),
  vowel('e','e','é · été',1040,.85), vowel('eu','ø','eu · feu',770,.85), vowel('o','o','eau · beau',430,.85),
  vowel('ai','ɛ','è · père',940,.7), vowel('oeu','œ','œu · cœur',700,.7), vowel('or','ɔ','o · bol',540,.7),
  vowel('a','a','a · patte',725,1), vowel('aa','ɑ','â · pâte',580,.6), vowel('schwa','ə','e · le',740,1.3),
  vowel('in','ɛ̃','in · pain',820,.8,true), vowel('an','ɑ̃','an · banc',520,.75,true),
  vowel('on','ɔ̃','on · pont',390,.9,true), vowel('un','œ̃','un · brun',660,.95,true),
  target('j','j','y · yeux',glide,160,-1300,.05,.025,2,0,-.55),
  target('hui','ɥ','ui · huit',glide,145,-900,.045,.025,2,0,.5),
  target('w','w','ou · oui',glide,115,-480,.055,.025,2,0,.8),
  burst('p','p','p · pas',-475,21), voiced('b','b','b · bas',-620,19,.4),
  burst('t','t','t · tas',2350,24), voiced('d','d','d · dos',-2900,22,.55),
  burst('k','k','c · cas',1175,30), voiced('g','ɡ','g · gare',-1500,28,.5),
  burst('f','f','f · fil',680,82), voiced('v','v','v · ville',-1850,78,.7),
  burst('s','s','s · sac',2600,90), voiced('z','z','z · zéro',-3600,88,.8),
  burst('ch','ʃ','ch · chat',1450,105), voiced('zh','ʒ','j · jeu',-2300,96,.75),
  voiced('m','m','m · main',-360,82,.05), voiced('n','n','n · nez',-630,78,.05),
  voiced('gn','ɲ','gn · agneau',-880,97,.1), voiced('l','l','l · lac',-1350,74,0),
  voiced('r','ʁ','r · rue',-1050,86,1.2),
];
