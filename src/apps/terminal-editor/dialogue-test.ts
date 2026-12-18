import { aiCast, type AiCastId } from '../../content/ai-cast';
import { consoleFaces } from '../../content/console-faces';
import { DIALOGUE_CHANNELS, type Dialogue } from '../../content/dialogues';
import { ZIA_MOODS, type ZiaReply } from '../../content/zia';
import { ziaSays } from '../../content/zia-lines';
import type { ZiaKeywords } from '../../content/zia-keywords';
import { Dialogues, DIALOGUE_SILENT, type DialogueHost } from '../../runtime/dialogues';
import { button, h } from './dom';

/**
 * « Essayer la conversation » (lot DG-3, docs/98, greg 2026-12-17): with no node chosen, the
 * inspector plays the open dialogue as the player would see it — the AI's messages with their
 * channel, the answers as buttons, a text box for a typed question, the waits (real time, with
 * « Passer »), moods, faces and the messages sent to the level's logic. The same runner as the game
 * (runtime/dialogues.ts); nothing of the level changes.
 */
export function mountDialogueTest(dialogue: Dialogue, keywords: ZiaKeywords | undefined, replies?: readonly ZiaReply[]) {
  const log = h('ol', { className: 'dlg-test-log' });
  log.dataset.dlgTestLog = '';
  const answers = h('div', { className: 'dlg-test-answers' });
  answers.dataset.dlgTestAnswers = '';
  const element = h('section', { className: 'dlg-test' });
  const truth = h('input', { type: 'checkbox', checked: true });
  truth.dataset.dlgTestTruth = '';
  element.dataset.dlgTest = dialogue.id;
  let runner: Dialogues;
  let time = 0;
  let seq = 0;
  let timer: number | undefined;
  const chosen = new Map<number, number>();
  const asked = new Map<number, { readonly who: AiCastId; readonly choices?: readonly { readonly label: string; readonly send: string }[] | undefined }>();

  const line = (text: string, kind: string, who?: AiCastId) => {
    const item = h('li', { className: `dlg-test-${kind}` });
    if (who) {
      item.style.borderColor = aiCast[who].colour;
      item.append(h('b', { textContent: `${aiCast[who].name} ` }));
    }
    item.append(text);
    log.append(item);
    log.scrollTop = log.scrollHeight;
  };
  const host: DialogueHost = {
    post: (step, channel) => {
      seq++;
      const who = step.who ?? 'zia';
      // Lot IA-5: a typical reply in the voice of who speaks, as in the game.
      const said = step.text ?? (step.say ? ziaSays(step.say, step.mood ?? 'neutral', seq, replies, step.direction, who)?.text ?? step.say : '');
      line(`${said}${step.image ? ' 🖼' : ''}`, 'say', who);
      log.lastElementChild!.prepend(h('small', { textContent: `${DIALOGUE_CHANNELS[channel]} · ` }));
      asked.set(seq, { who, choices: step.choices });
      return seq;
    },
    answered: id => chosen.get(id),
    mood: (who, mood, affection) => line(`${mood ? ZIA_MOODS[mood].label : ''}${affection ? ` ♥ ${affection > 0 ? '+' : ''}${affection}` : ''}`, 'mood', who),
    send: message => line(`→ Automatiser reçoit « ${message} »`, 'send'),
    // Lot DG-4a: the level's logic is not running here; the author picks the way.
    holds: () => {
      line(`Condition : ${truth.checked ? 'oui' : 'non'}`, 'mood');
      return truth.checked;
    },
  };
  const stop = () => { if (timer !== undefined) clearInterval(timer); timer = undefined; };
  let shown = '';
  const draw = () => {
    const run = runner.state.runs[0];
    const face = runner.state.faces && Object.entries(runner.state.faces).find(([, item]) => item && time < item.until);
    // Redrawn only when the step changes (a text being typed stays).
    const key = JSON.stringify([run?.node, run?.seq, run?.until, face?.[0], face?.[1]?.face]);
    if (key === shown) return;
    shown = key;
    answers.replaceChildren();
    if (!run) {
      stop();
      line('Fin du dialogue.', 'end');
      return;
    }
    const node = dialogue.nodes.find(item => item.id === run.node);
    if (face) answers.append(h('p', { className: 'term-hint', textContent: `Visage : ${consoleFaces[face[1]!.face]?.label ?? face[1]!.face}` }));
    if (node?.kind === 'wait' && run.until !== undefined) {
      answers.append(button(`Passer l’attente (${(run.until - time).toFixed(1)} s)`, () => { time = run.until!; tick(); }, 'Aller à la fin de l’attente', { dlgTestSkip: '' }));
    }
    if (node?.kind === 'choice' && run.seq !== undefined) {
      asked.get(run.seq)?.choices?.forEach((item, index) => answers.append(button(item.label, () => {
        line(item.label, 'player');
        if (item.send !== DIALOGUE_SILENT) host.send(item.send);
        chosen.set(run.seq!, index);
        tick();
      }, 'Répondre ainsi', { dlgTestChoice: String(index) })));
    }
    if (node?.kind === 'typed' && run.seq !== undefined) {
      const box = h('input', { type: 'text', placeholder: 'Écrire au téléphone…' });
      box.dataset.dlgTestType = '';
      box.onkeydown = event => {
        if (event.key !== 'Enter' || !box.value.trim()) return;
        line(box.value.trim(), 'player');
        runner.typed(box.value.trim(), time, host);
        tick();
      };
      answers.append(box);
    }
  };
  const tick = () => {
    if (!element.isConnected && timer !== undefined) { stop(); return; }
    runner.step(time, host);
    draw();
  };
  const restart = () => {
    stop();
    log.replaceChildren();
    chosen.clear();
    asked.clear();
    seq = 0;
    time = 0;
    shown = '';
    runner = new Dialogues([dialogue], keywords);
    runner.start(dialogue.id);
    tick();
    if (runner.active) timer = window.setInterval(() => { time += 0.1; tick(); }, 100);
  };
  element.append(
    h('h4', { textContent: 'Essayer la conversation' }),
    h('p', { className: 'term-hint', textContent: 'Le dialogue joué comme en jeu, avec un bon réseau. Rien du niveau ne change.' }),
    log, answers,
    h('label', { className: 'term-hint' }, truth, ' Les conditions sont vraies (sinon : « non »)'),
    button('Recommencer', restart, 'Rejouer le dialogue depuis le départ', { dlgTestRestart: '' }));
  restart();
  return { element, stop };
}
