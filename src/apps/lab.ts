import { labScenes } from '../content/lab-scenes';
import { fillSceneOptions, layout } from './layout';
import { startSession } from './session';

export function mount(host: HTMLElement) {
  const stage = layout(host, 'Interrupteur, porte et voyant', 'Lab', `
    <section class="panel">
      <label for="lab-scene">Scène</label> <select id="lab-scene" data-scene>
      </select>
      <button type="button" data-reset>Réinitialiser la scène</button>
      <h2>Signal de liaison</h2>
      <p>Approchez le mécanisme ou le module et appuyez sur E. Suivez les changements dans la trace.</p>
      <pre data-trace aria-label="Trace de propagation"></pre>
    </section>`);
  const profile = host.querySelector<HTMLSelectElement>('[data-profile]')!;
  const scene = host.querySelector<HTMLSelectElement>('[data-scene]')!;
  const title = host.querySelector('h1')!;
  const trace = host.querySelector<HTMLElement>('[data-trace]')!;
  fillSceneOptions(scene, labScenes);
  let session = startSession(stage, labScenes[0]!.room);
  profile.onchange = () => session.setProfile(profile.value);
  function reset() {
    const selected = labScenes.find(entry => entry.key === scene.value);
    if (!selected) return;
    title.textContent = selected.label;
    session.dispose();
    session = startSession(stage, selected.room);
    session.setProfile(profile.value);
    trace.textContent = '';
  }
  scene.onchange = reset;
  host.querySelector<HTMLButtonElement>('[data-reset]')!.onclick = reset;
  stage.addEventListener('diagnostic', () => { trace.textContent = session.trace.join('\n'); });
  return () => session.dispose();
}
