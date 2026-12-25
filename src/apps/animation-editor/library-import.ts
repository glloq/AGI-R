import { importLibrary, type ImportReport } from '../../content/animation/edit';
import { ANIMATION_LIMITS, animationLibrarySchema } from '../../content/animation/schema';
import { describeError } from '../../content/validation-messages';
import type { Workbench } from './workbench';

/**
 * Reads an exchange file of animations (`agi-r-animations`, v1 or v2) into the room: clips, cameras
 * and gestures of R-01, renamed when their id is taken (docs/39 § 10.5, docs/36 § 12.7). A track
 * whose target is not here goes to the selection, or is dropped and said. One step of history.
 * The library's « Importer… » and the gestures' « Importer… » both come here.
 */
export async function importAnimationFile(bench: Workbench, file: File): Promise<ImportReport | undefined> {
  const room = bench.room();
  if (!room) return undefined;
  try {
    const library = animationLibrarySchema.parse(JSON.parse(await file.text()));
    const known = new Set(room.entities.map(entity => entity.id));
    const { animations, report } = importLibrary(room.animations, library, known, bench.selected().map(entity => entity.id));
    if (animations.clips.length > ANIMATION_LIMITS.clips || animations.cameras.length > ANIMATION_LIMITS.cameras) {
      bench.report('Import refusé : le niveau dépasserait le nombre maximal d’animations ou de caméras.');
      return undefined;
    }
    if (!report.clips.length && !report.cameras.length && !report.gestures.length) {
      bench.report(`Rien à importer de « ${file.name} »${report.dropped.length ? ` : ${report.dropped.join(' ; ')}` : ' : le fichier est vide'}.`);
      return undefined;
    }
    const parts = [
      report.clips.length || !report.gestures.length ? `${report.clips.length} animation(s)` : '',
      report.cameras.length ? `${report.cameras.length} caméra(s)` : '',
      report.gestures.length ? `${report.gestures.length} geste(s) de R-01` : '',
    ].filter(Boolean);
    const done = bench.changeAnimations(animations,
      `${parts.join(', ')} importé(s)${report.retargeted ? `, ${report.retargeted} piste(s) reportée(s) sur la sélection` : ''}${report.dropped.length ? ` ; ignoré : ${report.dropped.join(' ; ')}` : ''}.`);
    if (!done) return undefined;
    if (report.clips[0]) bench.openClip(report.clips[0]);
    return report;
  } catch (error) {
    bench.report(`Fichier d’animations refusé : ${describeError(error)}`);
    return undefined;
  }
}
