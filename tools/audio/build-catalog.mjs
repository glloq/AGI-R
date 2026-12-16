/** Build the AGI-R Lab's offline CC0 sounds from the pinned archive.
 * Usage: node tools/audio/build-catalog.mjs <checkout-of-CC0-Public-Domain-Sounds>
 * FFmpeg/libopus required only for rebuilding the checked-in catalogue. No runtime encoder.
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const root = process.argv[2];
if (!root) throw new Error('Donner le dossier des packs sources.');
const revision = 'f2b6264f9ab89fabc266914c3654685d68c5a39b';
if (execFileSync('git', ['-C',root,'rev-parse','HEAD'], {encoding:'utf8'}).trim() !== revision) throw new Error('Révision des fontes différente de la révision qualifiée.');
const mirror = 'https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds';
const out = 'public/sound-catalog';
mkdirSync(out, {recursive:true});
const packs = {
  r1: ['100-CC0-SFX','rubberduck','https://opengameart.org/content/100-cc0-sfx'],
  r2: ['100-cc0-sfx-2','rubberduck','https://opengameart.org/content/100-cc0-sfx-2'],
  impact: ['kenney_impactsounds/Audio','Kenney','https://kenney.nl/assets/impact-sounds'],
  sci: ['sci-fi-sounds/Audio','Kenney','https://kenney.nl/assets/sci-fi-sounds'],
  ui: ['kenney_interfacesounds/Audio','Kenney','https://kenney.nl/assets/interface-sounds'],
  digital: ['kenney_digitalaudio/Audio','Kenney','https://kenney.nl/assets/digital-audio'],
  switch: ['kenney_uiaudio/Audio','Kenney','https://kenney.nl/assets/ui-audio'],
};
// Explicit semantic groups from the original filenames. Only a few takes per group.
// [pack, filename prefix regex, max takes, UCS-AGIR category/subcategory, label, base cue, tags]
const rules = [
 ['r1',/^spring_/,7,'MEC','ressort','Ressort','click','spring ressort'],
 ['r1',/^tools_/,5,'MEC','outil','Outil mécanique','click','tool outil'],
 ['r1',/^metal_/,8,'MAT','metal','Manipulation métallique','thud','metal acier'],
 ['r1',/^machine_/,3,'MAC','machine','Machine','lift','machine moteur'],
 ['r1',/^door_close_/,4,'ACC','porte','Fermeture de porte','door-close','door porte fermeture'],
 ['r1',/^door_open$/,1,'ACC','porte','Ouverture de porte','door-open','door porte ouverture'],
 ['r1',/^door_0/,2,'ACC','porte','Grincement de porte','door-open','door porte grincement'],
 ['r1',/^key_open_/,2,'ACC','verrou','Clé et verrou','unlock','key lock clé'],
 ['r1',/^slam_/,4,'IMP','choc','Claquement','thud','slam choc'],
 ['r1',/^hit_/,3,'IMP','choc','Choc sec','thud','hit choc'],
 ['r1',/^glass_/,3,'MAT','verre','Manipulation du verre','thud','glass verre'],
 ['r1',/^wooden_/,3,'MAT','bois','Manipulation du bois','thud','wood bois'],
 ['r1',/^switch_/,2,'ELE','contact','Interrupteur réel','click','switch relais contact'],
 ['r1',/^bell_/,3,'SIG','signal','Cloche','chime','bell cloche'],
 ['r1',/^gong_/,2,'SIG','signal','Gong','chime','gong signal'],
 ['r2',/^sfx100v2_air_/,3,'PNE','air','Souffle d’air','lift','air souffle pneuma'],
 ['r2',/^sfx100v2_door_/,5,'ACC','porte','Mécanisme de porte','door-open','door porte'],
 ['r2',/^sfx100v2_lock_open_/,1,'ACC','verrou','Ouverture de verrou','unlock','lock verrou'],
 ['r2',/^sfx100v2_loop_machine_/,4,'MAC','machine','Machine en boucle','lift','loop boucle moteur'],
 ['r2',/^sfx100v2_loop_ambient_/,4,'AMB','salle','Ambiance en boucle','chime','loop boucle ambiance'],
 ['r2',/^sfx100v2_loop_construction_site$/,1,'AMB','usine','Ambiance chantier','chime','construction usine'],
 ['r2',/^sfx100v2_loop_water_/,2,'AMB','fluide','Eau en boucle','chime','water boucle fluide'],
 ['r2',/^sfx100v2_metal_hit_/,2,'IMP','metal','Choc métallique réel','thud','metal hit acier'],
 ['r2',/^sfx100v2_metal_0/,5,'MAT','metal','Manipulation métal','thud','metal acier'],
 ['r2',/^sfx100v2_wood_hit_/,3,'IMP','bois','Choc bois réel','thud','wood hit bois'],
 ['r2',/^sfx100v2_stones_/,2,'MAT','mineral','Pierres','thud','stone pierre béton'],
 ['r2',/^sfx100v2_switch_/,2,'ELE','contact','Interrupteur mécanique','click','switch contact'],
 ['impact',/^impactMetal_heavy_/,3,'IMP','metal','Impact métal lourd','thud','metal heavy acier'],
 ['impact',/^impactMetal_medium_/,3,'IMP','metal','Impact métal moyen','thud','metal medium acier'],
 ['impact',/^impactMetal_light_/,3,'IMP','metal','Impact métal léger','thud','metal light acier'],
 ['impact',/^impactPlate_heavy_/,3,'IMP','metal','Impact tôle lourde','thud','plate métal'],
 ['impact',/^impactPlate_light_/,3,'IMP','metal','Impact tôle légère','thud','plate métal'],
 ['impact',/^impactGlass_heavy_/,2,'IMP','verre','Impact verre lourd','thud','glass verre'],
 ['impact',/^impactGlass_light_/,2,'IMP','verre','Impact verre léger','thud','glass verre'],
 ['impact',/^impactWood_heavy_/,2,'IMP','bois','Impact bois lourd','thud','wood bois'],
 ['impact',/^impactWood_light_/,2,'IMP','bois','Impact bois léger','thud','wood bois'],
 ['impact',/^impactTin_medium_/,3,'IMP','metal','Impact fer blanc','thud','tin metal'],
 ['impact',/^impactGeneric_light_/,3,'IMP','choc','Impact générique','thud','generic hit'],
 ['impact',/^impactSoft_medium_/,3,'IMP','souple','Impact souple','thud','soft caoutchouc'],
 ['impact',/^footstep_concrete_/,3,'MAT','mineral','Contact béton','thud','concrete béton'],
 ['impact',/^footstep_carpet_/,3,'MAT','souple','Contact textile','thud','carpet textile'],
 ['impact',/^footstep_wood_/,3,'MAT','bois','Contact bois','thud','wood bois'],
 ['sci',/^doorOpen_/,3,'ACC','sas','Sas futuriste ouverture','door-open','door sas'],
 ['sci',/^doorClose_/,3,'ACC','sas','Sas futuriste fermeture','door-close','door sas'],
 ['sci',/^engineCircular_/,5,'MAC','moteur','Moteur circulaire sci-fi','lift','engine moteur'],
 ['sci',/^spaceEngineSmall_/,4,'ROB','actionneur','Petit moteur sci-fi','lift','engine servo robot'],
 ['sci',/^spaceEngineLow_/,4,'MAC','moteur','Moteur grave sci-fi','lift','engine moteur'],
 ['sci',/^spaceEngineLarge_/,4,'MAC','moteur','Moteur lourd sci-fi','lift','engine moteur'],
 ['sci',/^spaceEngine_/,3,'ROB','actionneur','Propulsion sci-fi','lift','engine robot'],
 ['sci',/^thrusterFire_/,5,'PNE','air','Jet sci-fi','lift','thruster air souffle'],
 ['sci',/^computerNoise_/,4,'DIG','parasite','Calculateur sci-fi','detect','computer glitch calcul'],
 ['sci',/^forceField_/,4,'OPT','energie','Champ énergétique','lamp','forcefield énergie'],
 ['sci',/^laserLarge_/,3,'OPT','laser','Laser puissant','lamp','laser énergie'],
 ['sci',/^laserSmall_/,3,'OPT','laser','Laser léger','lamp','laser optique'],
 ['sci',/^laserRetro_/,3,'OPT','laser','Laser rétro','lamp','laser retro'],
 ['ui',/^click_/,4,'DIG','interface','Clic interface','click','click interface'],
 ['ui',/^error_/,4,'SIG','alerte','Erreur interface','error','error défaut'],
 ['ui',/^confirmation_/,4,'SIG','signal','Confirmation','success','confirm validation'],
 ['ui',/^glitch_/,4,'DIG','parasite','Glitch interface','error','glitch parasite'],
 ['ui',/^switch_/,4,'ELE','contact','Commutation électronique','click','switch relais'],
 ['ui',/^toggle_/,4,'ELE','contact','Basculement électronique','click','toggle commutation'],
 ['ui',/^scratch_/,3,'MEC','frottement','Frottement stylisé','thud','scratch raclement'],
 ['ui',/^tick_/,3,'MEC','cliquet','Cliquet stylisé','click','tick cliquet'],
 ['ui',/^question_/,3,'COM','signal','Interrogation numérique','chime','question communication'],
 ['ui',/^pluck_/,2,'COM','signal','Ponctuation numérique','chime','pluck communication'],
 ['digital',/^phaseJump/,4,'OPT','energie','Saut de phase','lamp','phase énergie'],
 ['digital',/^powerUp/,5,'ELE','energie','Mise sous tension','success','power démarrage'],
 ['digital',/^phaserDown/,3,'ELE','energie','Chute de tension','error','power arrêt'],
 ['digital',/^phaserUp/,3,'ELE','energie','Montée de tension','lamp','power montée'],
 ['digital',/^zap[0-9]/,2,'ELE','arc','Décharge électrique stylisée','error','zap arc'],
 ['digital',/^pepSound/,5,'COM','signal','Vocalisation électronique stylisée','chime','pep robot communication'],
 ['digital',/^lowRandom$/,1,'DIG','parasite','Parasite grave','error','glitch bruit'],
 ['digital',/^lowThreeTone$/,1,'COM','signal','Séquence grave','chime','tone message'],
 ['digital',/^threeTone/,2,'COM','signal','Séquence triple','chime','tone message'],
 ['digital',/^twoTone/,2,'COM','signal','Séquence double','chime','tone message'],
 ['switch',/^switch/,10,'ELE','contact','Interrupteur UI','click','switch contact'],
];
const hash = data => createHash('sha256').update(data).digest('hex');
const probe = file => JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','json',file],{encoding:'utf8'})).format.duration;
const entries = [], assets = {}, originals = new Set(), encoded = new Set();
const licences = {};
for (const [pack, pattern, limit, category, subcategory, label, cue, tags] of rules) {
 const [folder,author,url] = packs[pack];
 const files = readdirSync(join(root,folder)).filter(f=>f.endsWith('.ogg') && pattern.test(basename(f,'.ogg'))).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
 let n=0;
 for (const file of files) {
  if(n>=limit) break;
  const source = join(root,folder,file);
  const original = hash(readFileSync(source));
  if(originals.has(original)) continue;
  const length = Number(probe(source));
  if(!Number.isFinite(length)||length<0.03||length>12) continue;
  const bitrate = ['IMP','MAT','MEC','MAC'].includes(category)?24:16;
  const bytes = execFileSync('ffmpeg',['-v','error','-i',source,'-map_metadata','-1','-ac','1','-ar','24000','-c:a','libopus','-b:a',bitrate+'k','-vbr','on','-application','audio','-fflags','+bitexact','-flags:a','+bitexact','-f','ogg','pipe:1'],{maxBuffer:2_000_000});
  const digest = hash(bytes);
  if(encoded.has(digest)) continue;
  // Decode the exact distributed bytes, verify finite, audible PCM and measure their real duration.
  const pcm = execFileSync('ffmpeg',['-v','error','-i','pipe:0','-ac','1','-ar','16000','-f','f32le','pipe:1'],{input:bytes,maxBuffer:2_000_000});
  let peak=0; for(let i=0;i<pcm.length;i+=4){const x=pcm.readFloatLE(i);if(!Number.isFinite(x))throw new Error('PCM invalide '+file);peak=Math.max(peak,Math.abs(x));}
  if(peak<.01) continue;
  const seconds = Math.round(pcm.length/4/16000*1000)/1000;
  const id = 'a-'+pack+'-'+basename(file,'.ogg').toLowerCase().replace(/[^a-z0-9]+/g,'-');
  const soundId = 'snd-'+digest.slice(0,16);
  const named = label+' '+String(n+1).padStart(2,'0');
  entries.push({id,label:named,category,subcategory,tags:tags.split(' '),kind:'sample',base:cue,seconds,bytes:bytes.length,rate:16000,soundId,sha256:digest,original,author,source:url,proof:url,archive:folder+'/'+file,loopCandidate:file.includes('loop_')});
  (assets[category]??={})[soundId]=bytes.toString('base64');
  licences[pack]={author,source:url,license:'CC0-1.0',archive:mirror+'/tree/'+revision+'/'+folder};
  originals.add(original); encoded.add(digest); n++;
 }
}
for (const [cat, files] of Object.entries(assets)) {
 let seq=1, shard={}, bytes=2;
 function flush() { if (!Object.keys(shard).length) return; writeFileSync(join(out,cat+'-'+seq+'.json'),JSON.stringify(shard)+'\n'); seq++; shard={}; bytes=2; }
 for (const entry of entries.filter(e=>e.category===cat)) {
  const value=files[entry.soundId];
  if (bytes+value.length+48>48000) flush();
  entry.asset=cat+'-'+seq+'.json'; shard[entry.soundId]=value; bytes+=value.length+48;
 }
 flush();
}
writeFileSync(join(out,'samples.json'),JSON.stringify({version:1,revision,licences,entries})+'\n');
console.log(entries.length,'samples',entries.reduce((s,x)=>s+x.bytes,0),'octets Opus',Object.fromEntries(Object.keys(assets).map(c=>[c,entries.filter(e=>e.category===c).length])));
