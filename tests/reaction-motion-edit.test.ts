import { describe, expect, it } from 'vitest';
import type { AnimationClip } from '../src/content/animation/schema';
import {
  clipToMotion, hingeOf, hingePoint, keyTimes, moveKeysAt, motionEase, motionNotes, motionToClip, newMotion, poseKeys, removeKeysAt,
  saveMotion, setEase, setSimple, simpleMotion, stretchMotion, type AnimateStep,
} from '../src/content/motion-edit';
import { delayFor, reactionTimeline, withDelay, withStart } from '../src/content/reaction-timeline';
import type { Step } from '../src/content/reactions';

const crate = { id: 'crate', solid: true, size: [1, 2, 1] as const };
const lamp = { id: 'lamp', solid: false, mechanism: { type: 'light' } };

describe('mouvements à clés (docs/46 § 6.4, § 6.5)', () => {
  it('un mouvement simple est deux clés d’une propriété, lu et réglé par des champs', () => {
    const turn = newMotion('turn', crate);
    expect(simpleMotion(turn)).toMatchObject({ kind: 'turn', from: [0, 0, 0], to: [0, 90, 0], seconds: 1, ease: 'ease-in-out' });
    const set = setSimple(turn, { to: [0, 80, 0], seconds: 2, ease: 'bounce' });
    expect(set.tracks[0]!.keys).toEqual([{ t: 0, v: [0, 0, 0] }, { t: 2, v: [0, 80, 0], ease: 'bounce' }]);
    expect(simpleMotion(newMotion('disappear', crate))?.kind).toBe('disappear');
    expect(newMotion('color', lamp).tracks[0]!.property).toBe('light.color');
    expect(newMotion('color', crate).tracks[0]!.property).toBe('material.color');
  });

  it('le geste de la demande : clé de départ, déplacement, clé à 5 s, puis rotation et taille', () => {
    let step: AnimateStep = { do: 'animate', entity: 'crate', tracks: [{ property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }] }] };
    expect(simpleMotion(step)).toBeUndefined();
    step = poseKeys(step, new Map([['motion.offset', [0, 2, 0]], ['transform.rotation', [0, 80, 0]], ['transform.scale', [1.1, 1.1, 1.1]]]), 5, 'ease-in-out')!;
    expect(step.tracks.map(track => track.property)).toEqual(['motion.offset', 'transform.rotation', 'transform.scale']);
    // A property that had no key starts from where the object is: only what changes is animated.
    expect(step.tracks[1]!.keys).toEqual([{ t: 0, v: [0, 0, 0] }, { t: 5, v: [0, 80, 0], ease: 'ease-in-out' }]);
    expect(step.tracks[2]!.keys[0]).toEqual({ t: 0, v: [1, 1, 1] });
    expect(keyTimes(step)).toEqual([0, 5]);
    // A key at the same time is replaced, not doubled.
    step = poseKeys(step, new Map([['motion.offset', [0, 2.5, 0]]]), 5.01)!;
    expect(step.tracks[0]!.keys).toHaveLength(2);
    expect(step.tracks[0]!.keys[1]).toMatchObject({ t: 5, v: [0, 2.5, 0] });
    expect(motionEase(step)).toBe('ease-in-out');
    expect(motionNotes(step, crate)).toHaveLength(2);
  });

  it('étirer, déplacer et retirer des clés', () => {
    const move = newMotion('move', crate);
    expect(stretchMotion(move, 4).tracks[0]!.keys[1]!.t).toBe(4);
    expect(moveKeysAt(move, 1, 3)!.tracks[0]!.keys[1]!.t).toBe(3);
    expect(moveKeysAt(move, 1, 0)).toBeUndefined();
    expect(removeKeysAt(move, 1)!.tracks[0]!.keys).toHaveLength(1);
    expect(removeKeysAt(removeKeysAt(move, 1)!, 0)).toBeUndefined();
    expect(setEase(move, 'linear').tracks[0]!.keys[1]!.ease).toBe('linear');
  });

  it('les limites (32 clés, 6 propriétés) refusent la clé de trop', () => {
    let step: AnimateStep = { do: 'animate', entity: 'crate', tracks: [{ property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }] }] };
    for (let index = 1; index < 32; index++) step = poseKeys(step, new Map([['motion.offset', [0, index / 10, 0]]]), index)!;
    expect(step.tracks[0]!.keys).toHaveLength(32);
    expect(poseKeys(step, new Map([['motion.offset', [0, 9, 0]]]), 40)).toBeUndefined();
  });

  it('charnières nommées', () => {
    expect(hingePoint('left', [2, 1, 1])).toEqual([-1, 0, 0]);
    expect(hingeOf([0, 0.5, 0], [2, 1, 1])).toBe('top');
    expect(hingeOf(undefined, [1, 1, 1])).toBe('center');
    expect(hingeOf([0.3, 0, 0], [1, 1, 1])).toBeUndefined();
  });

  it('passerelles avec « Animer » : copie exacte aller-retour, refus dits', () => {
    const step: AnimateStep = { ...newMotion('turn', crate), pivot: [-0.5, 0, 0] };
    const clip = motionToClip(step, 'ouverture', 'Ouverture');
    const back = clipToMotion(clip);
    expect('motion' in back && back.motion).toEqual({ entity: 'crate', tracks: step.tracks, pivot: [-0.5, 0, 0] });
    const looping: AnimationClip = { ...clip, loop: 'loop' };
    expect(clipToMotion(looping)).toHaveProperty('refusal');
    const two: AnimationClip = { ...clip, tracks: [...clip.tracks, { ...clip.tracks[0]!, id: 'k9', property: 'transform.scale', targets: ['other'] }] as AnimationClip['tracks'] };
    expect(clipToMotion(two)).toEqual({ refusal: 'elle anime plusieurs objets' });
    expect(saveMotion(step, 'ouverture', 'Ouverture')).toEqual({ id: 'ouverture', label: 'Ouverture', tracks: step.tracks, pivot: [-0.5, 0, 0] });
  });
});

describe('chronologie d’une réaction (docs/46 § 6.3)', () => {
  const steps: Step[] = [
    { do: 'set', entity: 'grille', input: 'in', value: true },
    { do: 'behave', entity: 'voyant', behaviour: 'blink', property: 'material.emission', params: {}, for: 2, start: 'with' },
    { do: 'sound', cue: 'unlock', start: 'with', delay: 0.5 },
    { do: 'shot', of: 'grille', framing: 'wide', seconds: 1.5 },
    { do: 'say', text: 'La grille est ouverte.', seconds: 3 },
    { do: 'wait-until', until: { mode: 'all', terms: [{ entity: 'grille', is: true }] } },
    { do: 'repeat', times: 3, steps: [{ do: 'wait', seconds: 0.5 }] },
  ];
  it('place chaque action comme l’exécuteur la joue', () => {
    const timeline = reactionTimeline(steps);
    const at = (index: number) => timeline.items.find(item => item.path[0] === index)!;
    expect(at(0)).toMatchObject({ start: 0, duration: 0, lane: 'object', entity: 'grille' });
    expect(at(1)).toMatchObject({ start: 0, duration: 2, entity: 'voyant' });
    expect(at(2)).toMatchObject({ start: 0.5, lane: 'sound' });
    // The group lasts as its longest action: the shot starts at 2 s.
    expect(at(3)).toMatchObject({ start: 2, duration: 1.5, lane: 'camera' });
    expect(at(4)).toMatchObject({ start: 3.5, duration: 3, lane: 'text' });
    // « Attendre que » cannot be known: drawn elastic, what follows is placed after a nominal second.
    expect(at(5)).toMatchObject({ start: 3.5, duration: undefined });
    expect(timeline.elastic).toBe(true);
    const inner = timeline.items.find(item => item.path.join('.') === '6.steps.0')!;
    expect(inner).toMatchObject({ start: 4.5, band: 'répéter ×3' });
    expect(timeline.length).toBeGreaterThanOrEqual(6);
  });
  it('glisser une barre réécrit son décalage', () => {
    const timeline = reactionTimeline(steps);
    const sound = timeline.items.find(item => item.path[0] === 2)!;
    expect(delayFor(sound, 1.23)).toBe(1.2);
    expect(delayFor(sound, -1)).toBeUndefined();
    expect(withDelay(sound.step, undefined)).not.toHaveProperty('delay');
    expect(withStart(sound.step, 'after')).not.toHaveProperty('start');
    expect(withStart(steps[0]!, 'with')).toHaveProperty('start', 'with');
  });
});

describe('passerelles de la fiche (docs/46 § 6.7, § 6.9)', async () => {
  const { motionsLabRoom } = await import('./fixtures/scenes/motions-lab');
  const { roomSchema } = await import('../src/content/room-migrations');
  const { refineInAnimer, saveAsMotion, simplifyPlay, motionUsers } = await import('../src/apps/automation-editor/saved-motions');
  const { reactionClips } = await import('../src/content/reaction-clips');
  const room = motionsLabRoom();
  const reaction = room.reactions![0]!;
  const gate = reaction.do[0] as AnimateStep;

  it('« Affiner » puis « Simplifier » : aller-retour sans perte, salle valide à chaque pas', () => {
    const refined = refineInAnimer(room, reaction, gate);
    const steps = [...refined.played, ...reaction.do.slice(1)];
    const there = roomSchema.parse({ ...room, animations: refined.animations, reactions: [{ ...reaction, do: steps }, ...room.reactions!.slice(1)] });
    expect(there.reactions![0]!.do.slice(0, 2).map(step => step.do)).toEqual(['play', 'wait-clip']);
    const back = simplifyPlay(there, there.reactions![0]!.do, 0);
    expect('steps' in back && back.steps[0]).toEqual(gate);
    expect('steps' in back && back.steps).toHaveLength(reaction.do.length);
  });

  it('« Jouer » sans attendre devient une action avec laquelle la suivante part', () => {
    const refined = refineInAnimer(room, reaction, gate);
    const there = { ...room, animations: refined.animations };
    const steps = [refined.played[0]!, { do: 'sound', cue: 'click' } as const];
    const back = simplifyPlay(there, steps, 0);
    expect('steps' in back && back.steps[1]).toEqual({ do: 'sound', cue: 'click', start: 'with' });
    expect(simplifyPlay(there, [{ do: 'wait', seconds: 1 }], 0)).toHaveProperty('refusal');
  });

  it('« Enregistrer comme mouvement » : la ligne joue le mouvement enregistré, même clip à l’image', () => {
    const made = saveAsMotion(room, gate);
    if ('refusal' in made) throw new Error(made.refusal);
    const there = roomSchema.parse({ ...room, motions: [...room.motions!, made.motion], reactions: [{ ...reaction, do: [made.played, ...reaction.do.slice(1)] }, ...room.reactions!.slice(1)] });
    expect(motionUsers(there, made.motion.id)).toHaveLength(1);
    const before = reactionClips(room).clips[0]!.tracks;
    const after = reactionClips(there).clips[0]!.tracks;
    expect(after).toEqual(before);
  });
});
