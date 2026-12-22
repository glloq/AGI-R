import { describe, expect, it } from 'vitest';
// @ts-expect-error tool script without types
import { ASSEMBLE_STEP, choose, covers, indexPage, previewEnv, slug, MAX_PREVIEWS, EARLIER_BUILDS, EARLIER_PREVIEW_BUILDS } from '../tools/apercus.mjs';

const now = Date.parse('2026-12-13T16:00:00Z');
const artifact = (id: number, branch: string, created: string, sha = `sha${id}000000`) =>
  ({ id, name: 'agi-r-beta', expired: false, created_at: created, workflow_run: { id: id * 10, head_branch: branch, head_sha: sha } });

/** Branch previews of the published site (docs/90, ADR 0160). */
describe('aperçus des branches', () => {
  it('une demande est couverte par une publication qui a pris ses builds après elle', () => {
    const job = (started_at: string, conclusion = 'success', step = 'success') => ({ conclusion, steps: [{ name: ASSEMBLE_STEP, conclusion: step, started_at }] });
    const asked = '2026-12-22T19:00:00Z';
    expect(covers([job('2026-12-22T19:01:00Z')], asked)).toBe(true);
    expect(covers([job('2026-12-22T18:59:00Z')], asked)).toBe(false);
    expect(covers([job('2026-12-22T19:01:00Z', 'failure')], asked)).toBe(false);
    // A request that stopped without publishing covers nothing.
    expect(covers([job('2026-12-22T19:01:00Z', 'success', 'skipped')], asked)).toBe(false);
  });

  it('donne un dossier et un stockage propres à chaque branche', () => {
    expect(slug('claude/project-thread-ql7vr1')).toBe('claude-project-thread-ql7vr1');
    expect(slug('feature/Neural_Boot V77')).toBe('feature-neural-boot-v77');
    expect(previewEnv('claude/x')).toEqual({ AGI_R_BASE: '/AGI-R/apercu/claude-x/', AGI_R_STORE_PREFIX: 'apercu-claude-x:' });
  });

  it('garde le dernier build de main et de chaque branche récente non fusionnée', () => {
    const chosen = choose([
      artifact(1, 'main', '2026-12-13T10:00:00Z'),
      artifact(2, 'main', '2026-12-13T15:00:00Z'),
      artifact(3, 'claude/a', '2026-12-13T12:00:00Z'),
      artifact(4, 'claude/a', '2026-12-13T14:00:00Z'),
      artifact(5, 'claude/vieille', '2026-12-08T14:00:00Z'),
      artifact(6, 'claude/fusionnee', '2026-12-13T13:00:00Z'),
      { ...artifact(7, 'claude/b', '2026-12-13T15:30:00Z'), expired: true },
      { ...artifact(8, 'claude/c', '2026-12-13T15:40:00Z'), name: 'e2e-failures-1' },
    ], { now, merged: (branch: string) => branch === 'claude/fusionnee' });
    expect(chosen.main.id).toBe(2);
    expect(chosen.previews.map((p: { branch: string; artifact: { id: number } }) => [p.branch, p.artifact.id])).toEqual([['claude/a', 4]]);
  });

  it('garde les fichiers des builds précédents (un par commit, récents) pour un Lab resté ouvert', () => {
    const mains = Array.from({ length: EARLIER_BUILDS + 3 }, (_, i) => artifact(i + 1, 'main', new Date(now - i * 3_600_000).toISOString()));
    const chosen = choose([
      ...mains,
      artifact(50, 'main', new Date(now - 30 * 60_000).toISOString(), mains[0]!.workflow_run.head_sha),
      artifact(51, 'main', '2026-12-01T10:00:00Z'),
      artifact(60, 'claude/a', '2026-12-13T15:00:00Z'),
      artifact(61, 'claude/a', '2026-12-13T14:00:00Z'),
      artifact(62, 'claude/a', '2026-12-13T13:00:00Z'),
      artifact(63, 'claude/a', '2026-12-13T12:00:00Z'),
    ], { now });
    expect(chosen.main.id).toBe(1);
    // The re-run of the same commit (50) and the old build (51) are not kept.
    expect(chosen.mainEarlier.map((a: { id: number }) => a.id)).toEqual(mains.slice(1, EARLIER_BUILDS + 1).map(a => a.id));
    expect(chosen.previews[0].earlier.map((a: { id: number }) => a.id)).toEqual([61, 62, 63].slice(0, EARLIER_PREVIEW_BUILDS));
  });

  it(`publie au plus ${MAX_PREVIEWS} aperçus, les plus récents d’abord`, () => {
    const list = Array.from({ length: MAX_PREVIEWS + 5 }, (_, i) => artifact(i + 1, `b${i}`, new Date(now - (i + 1) * 60_000).toISOString()));
    const { previews } = choose(list, { now });
    expect(previews).toHaveLength(MAX_PREVIEWS);
    expect(previews[0].branch).toBe('b0');
  });

  it('liste les aperçus avec leur PR, leurs tests et des liens vers le jeu et le Lab', () => {
    const chosen = choose([artifact(1, 'main', '2026-12-13T15:00:00Z'), artifact(2, 'claude/a<b>', '2026-12-13T15:10:00Z')], { now });
    const html = indexPage(chosen, { 'claude/a<b>': { pr: { number: 12, title: 'Lot & test' }, tests: 'success' } });
    expect(html).toContain('href="claude-a-b/"');
    expect(html).toContain('href="claude-a-b/studio/"');
    expect(html).toContain('claude/a&lt;b&gt;');
    expect(html).toContain('#12</a> Lot &amp; test');
    expect(html).toContain('✅ verts');
  });
});
