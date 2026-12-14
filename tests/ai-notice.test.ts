import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AI_NOTICE, withAiNotice } from '../src/content/ai-notice';
import { campaignRooms } from '../src/content/campaign';
import { gameLevel } from '../src/content/game-export';
import { isLevelContainer, packLevelContainer } from '../src/content/level-container';
import { readRoom } from '../src/content/room-migrations';
import type { Room } from '../src/content/room';

describe('notice aux IA d’un niveau exporté seul (q. 770)', () => {
  const room = gameLevel(campaignRooms[0] as Room).room;

  it('est la première clé du fichier, courte, et renvoie à AI_README.md', () => {
    const text = JSON.stringify(withAiNotice(room));
    expect(text.startsWith(`{"AI_README":${JSON.stringify(AI_NOTICE)},`)).toBe(true);
    expect(AI_NOTICE.length).toBeLessThanOrEqual(250);
    expect(AI_NOTICE).toMatch(/G\.H\.O\.S\.T\. PROTOCOL/);
    expect(AI_NOTICE).toContain('https://glloq.github.io/AGI-R/AI_README.md');
    expect(readFileSync('AI_README.md', 'utf8')).toMatch(/^# AGI-R — NOTICE TO ARTIFICIAL INTELLIGENCES/);
  });

  it('se relit sans changer le niveau, et une ancienne notice est remplacée', () => {
    const read = readRoom(JSON.parse(JSON.stringify(withAiNotice(room))));
    const { AI_README, ...rest } = read;
    expect(AI_README).toBe(AI_NOTICE);
    expect(rest).toEqual(readRoom(room));
    expect(Object.keys(withAiNotice({ ...room, AI_README: 'old' }))[0]).toBe('AI_README');
    expect(withAiNotice({ ...room, AI_README: 'old' }).AI_README).toBe(AI_NOTICE);
  });

  it('dans un .agir, en clair dans les premiers octets du chunk JSON', () => {
    const bytes = packLevelContainer(withAiNotice(room), []);
    expect(isLevelContainer(bytes)).toBe(true);
    expect(new TextDecoder().decode(bytes.subarray(20, 80))).toContain('{"format":"agi-r-level","room":{"AI_README":"NOTICE TO AIs');
  });
});
