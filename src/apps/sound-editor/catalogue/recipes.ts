import { speech } from './speech';
import { ZZFX_PARAMS, ZZFX_RATE, zzfxLength, type ZzfxParam } from '../../../audio/zzfx';
import type { Cue } from '../../../audio/cues';
import { compactParams, PARAM_INFO, presetOf, PRESET_FAMILIES } from '../zzfx-presets';
import type { Category } from './taxonomy';
import { industrialGroups } from './recipes-industrial';
import { RECIPE_LEVELS } from './recipe-levels';

export type Patch = Partial<Record<ZzfxParam,number>>;
export type Take = readonly [id:string, label:string, patch:Patch];
export type Group = readonly [Category, sub:string, base:Cue, family:string, takes:readonly Take[]];
/** Named sound designs with explicit semantic targets. The existing deterministic ZzFX families
 * provide starting parameters; patches change the envelope/shape/effects for each use, not pitch alone.
 * These are audition candidates, not recordings or claims of physical simulation. */
const groups: readonly Group[] = [
 ['MEC','ressort','click','relais',[
  ['spring-click','Ressort enclenchement',{frequency:1450,shape:1,sustain:.015,release:.12,slide:-4,noise:.15}],
  ['spring-release','Ressort libération',{frequency:750,shape:2,sustain:.035,release:.21,slide:-2,noise:.2}],
  ['spring-vibration','Ressort vibration',{frequency:360,shape:1,sustain:.19,release:.24,modulation:24,tremolo:.5}]]],
 ['MEC','engrenage','click','moteur',[
  ['gear-engage','Engrenage prise',{frequency:180,sustain:.09,release:.07,noise:.5,repeatTime:.025,attack:.005}],
  ['gear-index','Engrenage indexation',{frequency:115,sustain:.22,release:.09,repeatTime:.05,modulation:21}],
  ['gear-grind','Engrenage grippage',{frequency:70,shape:4,sustain:.55,release:.17,noise:1.6,filter:-1000}]]],
 ['MEC','cliquet','click','relais',[
  ['ratchet-single','Cliquet impulsion',{frequency:1100,sustain:.007,release:.045,shape:4}],
  ['ratchet-series','Cliquet rapide',{frequency:1500,sustain:.23,repeatTime:.035,release:.05}],
  ['ratchet-heavy','Cliquet lourd',{frequency:330,sustain:.12,repeatTime:.06,shape:4,release:.1}]]],
 ['MEC','verrou','unlock','relais',[
  ['latch-close','Loquet enclenchement',{frequency:680,sustain:.02,release:.09,shape:4,filter:-2400}],
  ['latch-open','Loquet libération',{frequency:1220,sustain:.014,release:.06,shape:5,slide:3}],
  ['latch-jam','Loquet bloqué',{frequency:200,sustain:.19,release:.12,noise:1,repeatTime:.055}]]],
 ['MAC','moteur','lift','moteur',[
  ['motor-start','Moteur démarrage',{frequency:54,attack:.045,sustain:.46,release:.12,slide:2.8}],
  ['motor-running','Moteur régime établi',{frequency:80,attack:.1,sustain:.9,release:.1,slide:0,modulation:7}],
  ['motor-stop','Moteur arrêt',{frequency:140,attack:.01,sustain:.25,release:.55,slide:-2.1}]]],
 ['MAC','convoyeur','lift','moteur',[
  ['belt-start','Convoyeur mise en route',{frequency:72,attack:.055,sustain:.3,slide:1.4,repeatTime:.08}],
  ['belt-running','Convoyeur régulier',{frequency:92,sustain:.8,release:.12,slide:0,repeatTime:.07,tremolo:.2}],
  ['belt-jam','Convoyeur patinage',{frequency:220,sustain:.43,release:.1,noise:.7,slide:-1.6,tremolo:.6}]]],
 ['MAC','ventilation','lift','souffle',[
  ['fan-start','Ventilateur lancement',{frequency:150,attack:.25,sustain:.35,release:.15,filter:-1300}],
  ['fan-running','Ventilateur ronronnement',{frequency:90,attack:.18,sustain:.95,release:.15,filter:-900,tremolo:.13}],
  ['fan-stop','Ventilateur ralentissement',{frequency:130,attack:.02,sustain:.18,release:.8,filter:-1000,slide:-1.7}]]],
 ['MAC','pompe','lift','moteur',[
  ['pump-prime','Pompe amorçage',{frequency:60,sustain:.4,repeatTime:.14,noise:.55,slide:1.3}],
  ['pump-pulse','Pompe pulsations',{frequency:48,sustain:.85,repeatTime:.19,slide:0,modulation:12}],
  ['pump-dry','Pompe à vide',{frequency:250,sustain:.32,noise:.8,release:.15,repeatTime:.055}]]],
 ['ELE','contact','click','relais',[
  ['relay-pick','Relais attraction',{frequency:1000,sustain:.009,release:.028,shape:4,noise:.6}],
  ['relay-drop','Relais retombée',{frequency:530,sustain:.012,release:.045,shape:5,slide:-2}],
  ['relay-bounce','Relais rebonds',{frequency:1300,sustain:.12,repeatTime:.024,release:.045}]]],
 ['ELE','energie','lamp','electrique',[
  ['power-on','Alimentation allumage',{frequency:75,attack:.06,sustain:.3,slide:3,release:.12}],
  ['power-hold','Alimentation régime',{frequency:100,attack:.12,sustain:.8,slide:0,modulation:20}],
  ['power-off','Alimentation extinction',{frequency:200,attack:.005,sustain:.1,release:.5,slide:-3}]]],
 ['ELE','arc','error','electrique',[
  ['spark','Étincelle brève',{frequency:1400,shape:4,attack:0,sustain:.015,release:.08,noise:1.6}],
  ['arc','Arc électrique',{frequency:220,shape:5,sustain:.37,release:.12,modulation:40,noise:1}],
  ['arc-intermittent','Arc intermittent',{frequency:380,sustain:.5,repeatTime:.075,tremolo:.7,noise:1.4}]]],
 ['ELE','transformateur','lamp','electrique',[
  ['trafo-hum','Transformateur ronflement',{frequency:50,attack:.1,sustain:.9,release:.18,modulation:3,tremolo:.2}],
  ['trafo-load','Transformateur charge',{frequency:100,sustain:.55,slide:.4,modulation:9,attack:.06}],
  ['trafo-fault','Transformateur saturation',{frequency:63,sustain:.3,modulation:36,bitCrush:.6,noise:.7}]]],
 ['ELE','defaut','error','defaut',[
  ['short','Court-circuit bref',{frequency:400,shape:4,sustain:.055,release:.2,noise:1.8}],
  ['overload','Surcharge électrique',{frequency:180,sustain:.65,repeatTime:.07,modulation:45,bitCrush:.55}],
  ['brownout','Chute de tension',{frequency:500,sustain:.2,release:.2,slide:-5,bitCrush:.4}]]],
 ['PNE','air','lift','souffle',[
  ['air-pulse','Impulsion d’air',{frequency:420,sustain:.055,release:.09,attack:.005,filter:1400}],
  ['air-leak','Fuite d’air',{frequency:650,attack:.08,sustain:.85,release:.1,filter:2100}],
  ['air-exhaust','Échappement d’air',{frequency:350,sustain:.23,release:.39,filter:600,slide:-1}]]],
 ['PNE','verin','lift','souffle',[
  ['cyl-extend','Vérin sortie',{frequency:400,attack:.028,sustain:.3,release:.14,filter:800}],
  ['cyl-retract','Vérin rentrée',{frequency:720,attack:.015,sustain:.19,release:.17,filter:1500}],
  ['cyl-end','Vérin fin de course',{frequency:170,shape:4,sustain:.037,release:.11,noise:1.2,filter:-900}]]],
 ['PNE','vanne','click','relais',[
  ['valve-open','Électrovanne ouverture',{frequency:950,sustain:.022,release:.08,shape:4,noise:.6}],
  ['valve-close','Électrovanne fermeture',{frequency:590,sustain:.009,release:.06,shape:5}],
  ['valve-stuck','Électrovanne bloquée',{frequency:170,sustain:.19,repeatTime:.045,noise:.8}]]],
 ['PNE','hydraulique','lift','moteur',[
  ['hydraulic-load','Hydraulique montée pression',{frequency:55,attack:.14,sustain:.55,slide:1.2}],
  ['hydraulic-ram','Hydraulique déplacement',{frequency:75,attack:.08,sustain:.7,slide:0,noise:.4}],
  ['hydraulic-release','Hydraulique décompression',{frequency:190,sustain:.18,release:.42,shape:4,noise:1.2}]]],
 ['ROB','actionneur','lift','moteur',[
  ['servo-index','Servo positionnement',{frequency:260,attack:.015,sustain:.15,release:.07,slide:1.5}],
  ['servo-sweep','Servo déplacement',{frequency:170,attack:.03,sustain:.4,release:.1,slide:.7}],
  ['servo-stall','Servo blocage',{frequency:110,sustain:.25,repeatTime:.045,noise:.6,modulation:35}]]],
 ['ROB','pince','click','relais',[
  ['grip-open','Pince ouverture',{frequency:960,sustain:.02,release:.075,slide:2,shape:1}],
  ['grip-close','Pince fermeture',{frequency:480,sustain:.022,release:.09,shape:4,noise:.4}],
  ['grip-fail','Pince prise impossible',{frequency:190,sustain:.18,repeatTime:.055,shape:5}]]],
 ['ROB','chenille','lift','moteur',[
  ['tracks-start','Chenilles mise en mouvement',{frequency:60,attack:.04,sustain:.35,repeatTime:.09,slide:1.1}],
  ['tracks-roll','Chenilles roulement',{frequency:46,sustain:.8,repeatTime:.065,slide:0,noise:.55}],
  ['tracks-slip','Chenilles patinage',{frequency:180,sustain:.36,release:.14,noise:.95,slide:-.8}]]],
 ['ROB','articulation','lift','moteur',[
  ['joint-light','Articulation légère',{frequency:380,attack:.015,sustain:.15,release:.09,slide:1.2}],
  ['joint-heavy','Articulation lourde',{frequency:95,attack:.09,sustain:.48,release:.2,modulation:5}],
  ['joint-limit','Articulation butée',{frequency:140,shape:4,sustain:.04,release:.16,noise:1.2}]]],
 ['ACC','porte','door-open','moteur',[
  ['door-slide-open','Porte coulissante ouverture',{frequency:100,attack:.07,sustain:.55,release:.1,slide:.8}],
  ['door-slide-close','Porte coulissante fermeture',{frequency:80,attack:.035,sustain:.52,release:.16,slide:-.5}],
  ['door-obstruction','Porte obstacle',{frequency:180,sustain:.18,repeatTime:.06,noise:.8,slide:-2}]]],
 ['ACC','verrou','unlock','relais',[
  ['bolt-lock','Pêne verrouillage',{frequency:220,shape:4,sustain:.025,release:.12,filter:-1700}],
  ['bolt-unlock','Pêne déverrouillage',{frequency:850,shape:5,sustain:.03,release:.045,slide:2}],
  ['bolt-retry','Verrou tentative répétée',{frequency:480,sustain:.21,repeatTime:.09,release:.07}]]],
 ['ACC','sas','door-open','souffle',[
  ['airlock-seal','Sas joint pressurisé',{frequency:340,attack:.07,sustain:.36,release:.18,filter:1000}],
  ['airlock-equalize','Sas équilibrage pression',{frequency:430,attack:.1,sustain:.6,release:.27,filter:1200}],
  ['airlock-release','Sas décompression',{frequency:210,sustain:.14,release:.34,noise:1.6,filter:600}]]],
 ['IMP','metal','thud','impact',[
  ['metal-tap','Métal heurt léger',{frequency:220,shape:4,sustain:.014,release:.12,filter:-2400}],
  ['metal-heavy','Métal heurt lourd',{frequency:65,sustain:.05,release:.45,filter:-950}],
  ['metal-ring','Métal résonance',{frequency:480,shape:1,sustain:.02,release:.5,noise:.35}]]],
 ['IMP','choc','thud','impact',[
  ['hard-tap','Choc dur bref',{frequency:120,sustain:.008,release:.09,noise:.6}],
  ['hard-crash','Choc dur violent',{frequency:55,sustain:.08,release:.4,noise:1.2}],
  ['hard-multiple','Choc rebonds',{frequency:85,sustain:.25,repeatTime:.07,release:.19}]]],
 ['IMP','souple','thud','impact',[
  ['soft-tap','Choc souple léger',{frequency:95,shape:1,sustain:.02,release:.08,filter:-450}],
  ['soft-heavy','Choc souple lourd',{frequency:45,sustain:.07,release:.23,filter:-350}],
  ['soft-drop','Chute amortie',{frequency:70,sustain:.025,release:.16,attack:.008,filter:-600}]]],
 ['IMP','chute','thud','impact',[
  ['drop-small','Petite chute',{frequency:190,sustain:.015,release:.14,noise:.5}],
  ['drop-cube','Cube au sol',{frequency:110,sustain:.045,release:.27,noise:1}],
  ['drop-stack','Chute en cascade',{frequency:90,sustain:.32,repeatTime:.08,release:.28,noise:1.3}]]],
 ['MAT','roulement','lift','moteur',[
  ['roll-metal','Roulement métal',{frequency:95,sustain:.9,slide:0,repeatTime:.05,noise:.5}],
  ['roll-concrete','Roulement béton',{frequency:65,sustain:.8,slide:0,shape:4,noise:1.1,filter:-1200}],
  ['roll-rubber','Roulement caoutchouc',{frequency:50,sustain:.9,slide:0,filter:-450,noise:.3}]]],
 ['MAT','frottement','thud','souffle',[
  ['scrape-metal','Raclement métal',{frequency:900,sustain:.27,release:.13,filter:1900,modulation:14}],
  ['scrape-concrete','Raclement béton',{frequency:280,sustain:.44,release:.17,noise:1.7,filter:-1700}],
  ['scrape-rubber','Frottement caoutchouc',{frequency:140,sustain:.25,release:.14,filter:-650}]]],
 ['MAT','verre','thud','bip',[
  ['glass-tap','Verre contact',{frequency:1400,shape:0,sustain:.006,release:.19}],
  ['glass-ring','Verre résonance',{frequency:1850,shape:1,sustain:.02,release:.45}],
  ['glass-break','Verre éclats stylisés',{frequency:2400,shape:4,sustain:.11,release:.21,noise:1.1}]]],
 ['DIG','interface','click','bip',[
  ['ui-click','Terminal clic',{frequency:960,sustain:.015,release:.035,shape:1}],
  ['ui-next','Terminal sélection',{frequency:720,sustain:.06,release:.05,pitchJump:260,pitchJumpTime:.025}],
  ['ui-back','Terminal retour',{frequency:820,sustain:.06,release:.07,slide:-2}]]],
 ['DIG','calcul','detect','defaut',[
  ['compute-read','Calcul lecture',{frequency:900,sustain:.18,repeatTime:.03,bitCrush:.15}],
  ['compute-process','Calcul traitement',{frequency:430,sustain:.45,repeatTime:.045,modulation:22}],
  ['compute-done','Calcul terminé',{frequency:660,shape:1,sustain:.11,pitchJump:330,pitchJumpTime:.055,release:.1}]]],
 ['DIG','memoire','insert','bip',[
  ['memory-read','Mémoire lecture',{frequency:1100,sustain:.11,repeatTime:.035,shape:5}],
  ['memory-write','Mémoire écriture',{frequency:320,sustain:.19,repeatTime:.06,shape:2,bitCrush:.15}],
  ['memory-fail','Mémoire erreur',{frequency:180,sustain:.13,repeatTime:.042,shape:5,bitCrush:.45}]]],
 ['DIG','transmission','detect','defaut',[
  ['data-sync','Transmission synchro',{frequency:1000,sustain:.23,repeatTime:.05,bitCrush:.2}],
  ['data-transfer','Transmission transfert',{frequency:650,sustain:.5,repeatTime:.025,modulation:33}],
  ['data-lost','Transmission perdue',{frequency:850,sustain:.16,slide:-5,bitCrush:.65,release:.15}]]],
 ['DIG','bios','chime','bip',[
  ['bios-check','ZOIS test',{frequency:760,sustain:.075,repeatTime:.04,release:.055}],
  ['bios-ready','ZOIS prêt',{frequency:880,shape:1,sustain:.17,pitchJump:440,pitchJumpTime:.08,release:.2}],
  ['bios-shutdown','ZOIS extinction',{frequency:1300,sustain:.14,slide:-6,release:.28}]]],
 ['SIG','alerte','error','alarme',[
  ['alert-warning','Alerte avertissement',{frequency:550,sustain:.25,repeatTime:.14,release:.1}],
  ['alert-danger','Alerte urgence',{frequency:900,sustain:.7,repeatTime:.12,pitchJump:350,pitchJumpTime:.045}],
  ['alert-evacuate','Alerte évacuation',{frequency:700,sustain:.9,slide:3,repeatTime:.3}]]],
 ['SIG','validation','success','bip',[
  ['valid-short','Validation simple',{frequency:920,shape:0,sustain:.06,release:.12}],
  ['valid-two','Validation double',{frequency:660,shape:1,sustain:.18,pitchJump:400,pitchJumpTime:.085,release:.15}],
  ['valid-complete','Validation niveau',{frequency:440,shape:1,sustain:.36,pitchJump:660,pitchJumpTime:.17,delay:.09,release:.3}]]],
 ['SIG','erreur','error','defaut',[
  ['error-short','Refus simple',{frequency:225,sustain:.12,shape:5,bitCrush:.12,release:.09}],
  ['error-repeat','Refus répété',{frequency:190,sustain:.32,repeatTime:.15,shape:2,release:.1}],
  ['error-critical','Défaut critique',{frequency:160,sustain:.65,repeatTime:.08,modulation:37,bitCrush:.5}]]],
 ['SIG','attente','chime','bip',[
  ['wait-tick','Attente tic',{frequency:440,sustain:.016,release:.065,shape:0}],
  ['wait-count','Compte à rebours',{frequency:660,sustain:.15,repeatTime:.09,shape:1,release:.08}],
  ['wait-timeout','Temps écoulé',{frequency:390,sustain:.3,slide:-3,release:.2}]]],
 ['OPT','laser','lamp','laser',[
  ['laser-pulse','Laser impulsion',{frequency:1000,sustain:.025,release:.12,slide:-6}],
  ['laser-charge','Laser chargement',{frequency:500,attack:.12,sustain:.22,slide:5.5,release:.09}],
  ['laser-cut','Laser extinction',{frequency:1250,sustain:.045,slide:-8,release:.13}]]],
 ['OPT','scanner','detect','bip',[
  ['scan-start','Scanner activation',{frequency:560,sustain:.11,slide:3.3,release:.07}],
  ['scan-sweep','Scanner balayage',{frequency:750,sustain:.35,repeatTime:.09,slide:2,release:.12}],
  ['scan-detect','Scanner détection',{frequency:1200,sustain:.08,pitchJump:300,pitchJumpTime:.04,release:.09}]]],
 ['OPT','projecteur','lamp','electrique',[
  ['projection-start','Projecteur allumage',{frequency:95,attack:.045,sustain:.2,slide:2,release:.1}],
  ['projection-hold','Projecteur vibration',{frequency:110,attack:.1,sustain:.8,slide:0,modulation:15,tremolo:.13}],
  ['projection-off','Projecteur extinction',{frequency:230,sustain:.075,release:.4,slide:-4}]]],
 ['OPT','energie','lamp','electrique',[
  ['energy-charge','Énergie accumulation',{frequency:160,attack:.25,sustain:.45,slide:4,release:.13}],
  ['energy-discharge','Énergie décharge',{frequency:680,sustain:.13,slide:-7,noise:.65,release:.32}],
  ['energy-pulse','Énergie pulsation',{frequency:240,sustain:.7,repeatTime:.22,modulation:11,tremolo:.5}]]],
 ['AMB','usine','chime','moteur',[
  ['amb-distant','Usine moteur lointain',{volume:.5,frequency:42,attack:.3,sustain:1,release:.35,slide:0,filter:-240}],
  ['amb-vent','Usine ventilation distante',{volume:.5,frequency:75,attack:.25,sustain:1,release:.3,shape:4,filter:-400,noise:.3}],
  ['amb-vibe','Usine vibration sourde',{volume:.45,frequency:55,attack:.2,sustain:1,release:.35,modulation:4,slide:0}]]],
 ['AMB','vibration','chime','moteur',[
  ['hum-low','Vibration basse',{volume:.4,frequency:38,attack:.2,sustain:1,release:.3,slide:0,shape:1}],
  ['hum-pulse','Vibration pulsée',{volume:.4,frequency:65,attack:.2,sustain:1,release:.25,tremolo:.6,slide:0}],
  ['hum-fault','Vibration irrégulière',{volume:.55,frequency:88,attack:.14,sustain:.8,release:.27,modulation:17,noise:.5}]]],
 ['COM','radio','chime','defaut',[
  ['radio-open','Radio ouverture canal',{frequency:900,shape:4,sustain:.1,release:.09,noise:1,filter:850}],
  ['radio-data','Radio trame numérique',{frequency:880,sustain:.33,repeatTime:.04,bitCrush:.55,modulation:30}],
  ['radio-close','Radio coupure canal',{frequency:430,shape:4,sustain:.045,release:.075,filter:1100,noise:.9}]]],
 ['COM','vocalisation','chime','bip',[
  ['robot-hello','Robot salutation stylisée',{frequency:510,sustain:.19,pitchJump:230,pitchJumpTime:.08,shape:1,release:.1}],
  ['robot-question','Robot interrogation stylisée',{frequency:400,sustain:.22,slide:3.5,modulation:7,release:.12}],
  ['robot-no','Robot désaccord stylisé',{frequency:370,sustain:.19,slide:-3,shape:2,repeatTime:.095,release:.1}]]],
 ['COM','zia','chime','bip',[
  ['zia-message','ZIA nouveau message',{frequency:740,sustain:.15,pitchJump:370,pitchJumpTime:.065,shape:1,release:.18}],
  ['zia-think','ZIA réflexion',{frequency:530,sustain:.35,repeatTime:.11,modulation:8,release:.12}],
  ['zia-fault','ZIA perturbation',{frequency:650,sustain:.23,bitCrush:.4,slide:-4,repeatTime:.05,release:.12}]]],
];

export interface RecipeEntry {
 readonly id:string; readonly label:string; readonly category:Category; readonly subcategory:string;
 readonly tags:readonly string[]; readonly kind:'zzfx'; readonly base:Cue; readonly seconds:number; readonly bytes:number;
 readonly zzfx:readonly (number|null)[]; readonly seed:number;
}
function stableSeed(id:string) { let hash=2166136261; for(const c of id) hash=Math.imul(hash^c.charCodeAt(0),16777619); return hash>>>0; }
export function buildRecipes(): RecipeEntry[] {
 const recipes: RecipeEntry[] = [...groups,...industrialGroups].flatMap(([category,subcategory,base,family,takes]) => takes.map(([id,label,patch]) => {
   const seed=stableSeed(id);
   const target=PRESET_FAMILIES.find(item=>item.id===family);
   if(!target) throw new Error('Famille ZzFX inconnue : '+family);
   const values=presetOf(target,seed);
   values[0]=.6; values[1]=0;
   for(const name of ZZFX_PARAMS) {
     const next=patch[name];
     if(next!==undefined) values[ZZFX_PARAMS.indexOf(name)]=Math.max(PARAM_INFO[name].min,Math.min(PARAM_INFO[name].max,next));
   }
   values[0]=Math.min(values[0]!,RECIPE_LEVELS[id]??2);
   const zzfx=compactParams(values);
   return {id:'z-'+id,label,category,subcategory,tags:[family,...id.split('-')],kind:'zzfx',base,seconds:zzfxLength(zzfx)/ZZFX_RATE,bytes:JSON.stringify({zzfx,seed}).length,zzfx,seed};
 }));
 for (const { id, label, subcategory, zzfx, seed } of speech) {
   recipes.push({ id: 'z-' + id, label, subcategory, category: 'PAR', kind: 'zzfx', base: 'chime',
     tags: ['phonème', label.normalize('NFD').replace(/œ/g,'oe')], zzfx, seed,
     seconds: zzfxLength(zzfx)/ZZFX_RATE, bytes: JSON.stringify({zzfx,seed}).length });
 }
 return recipes;
}
