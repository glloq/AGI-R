/** Waits between two tries (ms): a cut connection or a site being published often answers the next time. */
const WAITS = [300, 1200] as const;

/**
 * A file of the game's own folder (the GLB models), tried again when the network or the server fails:
 * one lost request must not leave a level with its stand-ins (docs/status, CHARGEMENT-1). Undefined
 * when the file is not there; throws once the tries are spent.
 */
export async function fetchModelFile(url: string, waits: readonly number[] = WAITS): Promise<Response | undefined> {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
      if (response.status < 500 && response.status !== 429) return undefined;
      throw new Error(`${url} : ${response.status}`);
    } catch (error) {
      const pause = waits[attempt];
      if (pause === undefined) throw error;
      await new Promise(resolve => setTimeout(resolve, pause));
    }
  }
}
