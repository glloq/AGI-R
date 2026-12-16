import type { GrainLevel } from '../../content/material-grain';

export function surfacePreviewOptions(search?: string) {
  const params = new URLSearchParams(search);
  return { grain: params.get('grain-test') === '1', smoothLight: params.get('light-test') === '1', patternRelief: params.get('relief-pilot') === '1' };
}

/** Keep the three opt-ins when the Lab builds another test URL. Never copy other parameters. */
export function surfacePreviewSuffix(search?: string) {
  const params = new URLSearchParams(search);
  return ['grain-test', 'light-test', 'relief-pilot'].map(key => params.get(key) === '1' ? '&' + key + '=1' : '').join('');
}

export function previewSurfaceGrain(authored: GrainLevel | undefined, all: boolean): GrainLevel | undefined {
  // The comparison supplies one uniform fallback without rewriting the level.
  return authored ?? (all ? 'medium' : undefined);
}

export function previewSurfaceDepth(authored: number | undefined, grain: boolean, relief: boolean): number | undefined {
  // Keep the new motif relief independent of the grain-only comparison.
  return authored ?? (grain && relief ? 0.45 : undefined);
}
