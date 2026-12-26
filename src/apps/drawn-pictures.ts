/** Pictures of the elements a 3D thumbnail says nothing of, shared by the catalogue and « Outils ». */
export const drawnPictures = new Map<string, string>();
/** Markers drawn flat on the floor, whose 3D thumbnail would say nothing: a drawn picture instead. */
const svgPicture = (body: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${body}</svg>`)}`;
drawnPictures.set('pit', svgPicture('<path d="M4 26 20 18 36 26 20 34z" fill="#000" stroke="#f2c31b" stroke-width="2" stroke-dasharray="3 2"/>'));
// AMBIANCES-1: an invisible sound point, a wave (no 3D thumbnail would show it).
for (const kind of ['ventilation', 'machine', 'serveurs', 'eau', 'vent', 'bourdon', 'tapis']) {
  drawnPictures.set(`ambience:${kind}`, svgPicture('<circle cx="10" cy="20" r="4" fill="#7fd4ff"/><path d="M17 13 Q22 20 17 27 M23 9 Q31 20 23 31 M29 5 Q40 20 29 35" fill="none" stroke="#7fd4ff" stroke-width="2.5" stroke-linecap="round"/>'));
}
drawnPictures.set('slime', svgPicture('<circle cx="20" cy="21" r="15" fill="#ef1b17" stroke="#121010" stroke-width="2"/><path d="M16 6.5h8v29h-8z" fill="#43484d" stroke="#121010" stroke-width="2"/><g fill="#fffcf4" stroke="#121010" stroke-width="1.5"><ellipse cx="11" cy="18" rx="4" ry="6"/><ellipse cx="29" cy="18" rx="4" ry="6"/></g><circle cx="12" cy="18" r="2"/><circle cx="28" cy="18" r="2"/>'));
drawnPictures.set('checkpoint', svgPicture('<ellipse cx="20" cy="26" rx="15" ry="7" fill="none" stroke="#35c9b0" stroke-width="4"/><path d="M20 6v18M20 6l9 4-9 4" stroke="#35c9b0" stroke-width="2" fill="#35c9b0"/>'));
// FIN-1: the end of the level, a point the game never draws.
drawnPictures.set('exit', svgPicture('<ellipse cx="20" cy="30" rx="15" ry="6" fill="#4be08a" fill-opacity=".2" stroke="#4be08a" stroke-width="2" stroke-dasharray="3 2"/><path d="M15 30V5" stroke="#4be08a" stroke-width="2.5"/><path d="M15 5h16v11H15z" fill="#fff"/><path d="M15 5h5.3v5.5H15z M25.6 5H31v5.5h-5.4z M20.3 10.5h5.3V16h-5.3z" fill="#121010"/>'));
// RANGEMENT-1 (docs/182): elements built by the engine, whose 3D thumbnail is only a plain box.
const capsule = (mark: string) => svgPicture(`<rect x="8" y="5" width="24" height="31" rx="6" fill="#c9d1d6" stroke="#121010" stroke-width="2"/><rect x="13" y="11" width="14" height="19" rx="3" fill="#1b252b"/>${mark}`);
drawnPictures.set('capsule', capsule('<path d="M17 15v11l8-5.5z" fill="#35c9b0"/>'));
drawnPictures.set('capsule-station', capsule('<path d="M21 13l-5 8h4l-1 7 5-8h-4z" fill="#f2c31b"/>'));
drawnPictures.set('zone', svgPicture('<path d="M20 5 34 12v16l-14 7-14-7V12z M6 12l14 7 14-7 M20 19v16" fill="#35c9b0" fill-opacity=".15" stroke="#35c9b0" stroke-width="2" stroke-dasharray="3 2"/>'));
drawnPictures.set('part-merge', svgPicture('<path d="M5 8 20 20 5 32 M20 20h14 M29 14l6 6-6 6" fill="none" stroke="#f2c31b" stroke-width="4"/>'));
drawnPictures.set('part-exit', svgPicture('<rect x="13" y="22" width="14" height="13" fill="#4cd9ff" stroke="#121010" stroke-width="2"/><path d="M20 18V5 M14 11l6-6 6 6" fill="none" stroke="#f2c31b" stroke-width="3"/>'));
