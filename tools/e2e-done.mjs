// Shards of the browser tests already green on the same code (docs/159, lot PUB-1).
//
// A shard that passes leaves an empty-ish artifact named after what it proved: the files of the tree
// (documentation left out, like the CI's paths-ignore, and the test files it does not play) and the
// exact tests it played. A later run on
// the same files, whatever its branch, leaves that shard out: a push of documentation, main right
// after the merge of an up-to-date pull request, the night after a day without a merge.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const sha = text => createHash('sha256').update(text).digest('hex');
const isDoc = path => path.startsWith('docs/') || path.endsWith('.md');

const isSpec = path => /^tests\/e2e\/[^/]+\.spec\.ts$/.test(path);

/**
 * Fingerprint of the files the tests `ids` (`tests/e2e/x.spec.ts:12`) can see, from the lines of
 * `git ls-tree -r HEAD`: a correction in one test file replays only the shards that play it.
 */
export function fingerprint(tree, ids) {
  const played = new Set(ids.map(id => id.replace(/:\d+$/, '')));
  return sha(tree.split('\n').filter(line => {
    const path = line.slice(line.indexOf('\t') + 1);
    return line && !isDoc(path) && (!isSpec(path) || played.has(path));
  }).sort().join('\n'));
}

/** Name of the marker of a shard: same files and same tests, same name. */
export const markerName = (tree, ids) => `e2e-ok-${sha(`${fingerprint(tree, ids)}\n${[...ids].sort().join('\n')}`).slice(0, 40)}`;

/** A marker counts when it is still there and was left by this repository, never by a fork's run. */
export const isProof = artifacts => artifacts.some(a => !a.expired && a.workflow_run
  && a.workflow_run.head_repository_id === a.workflow_run.repository_id);

export const currentTree = () => execFileSync('git', ['-c', 'core.quotePath=false', 'ls-tree', '-r', 'HEAD'], { encoding: 'utf8', maxBuffer: 64 << 20 });

/** Whether a green run left this marker; when GitHub does not answer, the shard is played. */
export function isDone(name, repo = process.env.GITHUB_REPOSITORY) {
  try {
    return isProof(JSON.parse(execFileSync('gh', ['api', `repos/${repo}/actions/artifacts?name=${name}&per_page=20`], { encoding: 'utf8' })).artifacts);
  } catch (error) {
    console.log(`marqueur ${name} illisible, tests joués : ${error.message}`);
    return false;
  }
}
