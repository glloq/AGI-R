import { describe, expect, it } from 'vitest';
import { ADVISOR_DEFAULTS, AUTO_PROFILE_DAYS, initialProfile, ProfileAdvisor, profileRecord, storedProfile, VIEW_SHRINK } from '../src/core/profile-advisor';

/** Feeds `seconds` of frames `interval` ms apart; true when « Économique » was advised. */
function draw(advisor: ProfileAdvisor, interval: number, seconds: number, rate = 20) {
  let advised = false;
  for (let elapsed = 0; elapsed < seconds * 1000; elapsed += interval) advised = advisor.sample(interval, rate) || advised;
  return advised;
}

describe('profil graphique d’un premier lancement', () => {
  it('une machine qui tient 20 images par seconde garde « Normal », puis n’est plus observée', () => {
    const advisor = new ProfileAdvisor();
    expect(draw(advisor, 50, 30)).toBe(false);
    expect(advisor.done).toBe(true);
    // Later slowness (a heavy room, another program) is not a first-launch verdict.
    expect(draw(advisor, 90, 30)).toBe(false);
  });

  it('une machine à 13 images par seconde reçoit « Économique » une seule fois, après la fenêtre', () => {
    const advisor = new ProfileAdvisor();
    const { settle, window } = ADVISOR_DEFAULTS;
    let advisedAt: number | undefined;
    let count = 0;
    for (let elapsed = 0; elapsed < 30_000; elapsed += 77) {
      if (!advisor.sample(77, 20)) continue;
      advisedAt ??= elapsed;
      count++;
    }
    expect(count).toBe(1);
    expect(advisedAt).toBeGreaterThanOrEqual(settle + window - 77);
    expect(advisedAt).toBeLessThan(settle + window + 2 * 77);
    expect(advisor.done).toBe(true);
  });

  it('ignore le démarrage, les pauses et les à-coups isolés', () => {
    const advisor = new ProfileAdvisor();
    // Slow first frames (shaders, buffers) then a steady rate: no advice.
    expect(draw(advisor, 120, 1.4)).toBe(false);
    expect(draw(advisor, 50, 4)).toBe(false);
    // A hitch every second among good frames stays far from three quarters of the time.
    for (let second = 0; second < 12; second++) {
      expect(advisor.sample(400, 20)).toBe(false);
      expect(draw(advisor, 50, 0.6)).toBe(false);
    }
    // Rest, a hidden tab, a room load: not a rate, never counted.
    const paused = new ProfileAdvisor({ settle: 0 });
    for (let index = 0; index < 100; index++) expect(paused.sample(2000, 20)).toBe(false);
    expect(paused.sample(0, 20)).toBe(false);
    expect(paused.sample(Number.NaN, 20)).toBe(false);
    expect(paused.done).toBe(false);
  });

  it('juge par rapport à la cadence visée : 30 images par seconde en Qualité', () => {
    // 40 ms holds 20 images per second but not 30.
    expect(draw(new ProfileAdvisor(), 40, 20, 20)).toBe(false);
    expect(draw(new ProfileAdvisor(), 40, 20, 30)).toBe(true);
  });

  it('une lenteur passagère au début ne suffit pas : trois quarts de la fenêtre', () => {
    const advisor = new ProfileAdvisor({ settle: 0 });
    // Half of the first window slow, half fine: kept; the next windows are fine.
    expect(draw(advisor, 80, 2.4)).toBe(false);
    expect(draw(advisor, 50, 20)).toBe(false);
    expect(advisor.done).toBe(true);
  });

  it('le choix gardé : celui du joueur n’expire pas, celui d’une mesure est oublié après une semaine', () => {
    const now = 1_800_000_000_000;
    const day = 86_400_000;
    expect(storedProfile(profileRecord('fluid', 'manual', now), now + 400 * day)).toEqual({ profile: 'fluid', source: 'manual' });
    expect(storedProfile(profileRecord('eco', 'auto-measured', now), now + (AUTO_PROFILE_DAYS - 1) * day)).toEqual({ profile: 'eco', source: 'auto-measured' });
    expect(storedProfile(profileRecord('eco', 'auto-measured', now), now + AUTO_PROFILE_DAYS * day)).toBeUndefined();
    // A clock set back, a damaged or foreign value: no choice.
    expect(storedProfile(profileRecord('eco', 'auto-measured', now), now - day)).toBeUndefined();
    for (const raw of [null, '', 'eco', '{', '[]', 'null', '{"version":2,"profile":"eco","source":"manual","at":1}', '{"version":1,"profile":"ultra","source":"manual","at":1}', '{"version":1,"profile":"eco","source":"auto-software","at":1}', '{"version":1,"profile":"eco","source":"auto-measured"}']) {
      expect(storedProfile(raw, now), String(raw)).toBeUndefined();
    }
  });

  it('un choix mesuré vaut pour une vue de cette taille : oublié sur une vue nettement plus petite', () => {
    const now = 1_800_000_000_000;
    const fullHd = 1920 * 1080;
    const measured = profileRecord('eco', 'auto-measured', now, fullHd);
    expect(JSON.parse(measured)).toEqual({ version: 1, profile: 'eco', source: 'auto-measured', at: now, pixels: fullHd });
    const kept = { profile: 'eco', source: 'auto-measured' };
    // Same view, a larger one, a slightly smaller one: the machine is not faster there.
    for (const pixels of [fullHd, 2560 * 1440, 1600 * 900, Math.ceil(fullHd / VIEW_SHRINK)]) expect(storedProfile(measured, now, pixels), String(pixels)).toEqual(kept);
    // A notably smaller view (1280×720 is 2.25 times fewer pixels): watched again from « Normal ».
    expect(storedProfile(measured, now, 1280 * 720)).toBeUndefined();
    // No view known (the Lab only reads the player's own choice) or an old record without pixels: the age alone decides.
    expect(storedProfile(measured, now)).toEqual(kept);
    expect(storedProfile(profileRecord('eco', 'auto-measured', now), now, 640 * 360)).toEqual(kept);
    // The player's own choice has no view size.
    expect(JSON.parse(profileRecord('normal', 'manual', now, fullHd))).toEqual({ version: 1, profile: 'normal', source: 'manual', at: now });
    expect(storedProfile(profileRecord('normal', 'manual', now, fullHd), now, 320 * 200)).toEqual({ profile: 'normal', source: 'manual' });
  });

  it('profil de départ : le choix gardé, sinon Économique en rendu logiciel, sinon Normal', () => {
    expect(initialProfile({ profile: 'normal', source: 'manual' }, true)).toEqual({ profile: 'normal', source: 'manual' });
    expect(initialProfile({ profile: 'eco', source: 'auto-measured' }, false)).toEqual({ profile: 'eco', source: 'auto-measured' });
    expect(initialProfile(undefined, true)).toEqual({ profile: 'eco', source: 'auto-software' });
    expect(initialProfile(undefined, false)).toEqual({ profile: 'normal', source: 'default' });
    // Renderer name hidden by the browser: unknown is not « software ».
    expect(initialProfile(undefined, undefined)).toEqual({ profile: 'normal', source: 'default' });
  });
});
