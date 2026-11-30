export async function fetchAsset(url: string, size: number, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`Ressource indisponible (${response.status}).`);
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Flux de ressource indisponible.');
  const bytes = new Uint8Array(size);
  let offset = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.byteLength > size) throw new Error('La ressource dépasse la taille du manifeste.');
      bytes.set(value, offset);
      offset += value.byteLength;
    }
    if (offset !== size) throw new Error('Ressource incomplète.');
    return bytes.buffer;
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
