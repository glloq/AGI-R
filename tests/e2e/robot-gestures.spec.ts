// Gestes de R-01 (docs/36 § 12) : composés dans « Animer » › Robot › Gestes (une pose par clé, vue
// sur le robot dès qu'on bouge un curseur), joués par l'action « Geste » d'une animation : dans
// l'aperçu de l'atelier, puis en jeu.
import { expect, test } from '@playwright/test';
import { automationWithoutGraph, fixtureRoom, openTestRoom, switchMode } from './helpers';
import { hooks } from './ui';

// « Orchestrer » opens here on « Réactions » or « Câblage » as these tests expect (it opens on « Graphe » otherwise).
test.beforeEach(({ page }) => automationWithoutGraph(page));

test('Animer : composer un geste de R-01, le voir sur le robot, le jouer dans une animation et en jeu', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  page.on('dialog', dialog => void dialog.accept());
  page.setDefaultTimeout(15_000);
  // A room without animation, so that « Robot » offers a new one (the example map has its own).
  await openTestRoom(page, fixtureRoom('salles/reveil'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();

  // A new gesture from the « Salut » template: the first key (rest) is shown on the robot.
  const section = page.locator('[data-anim-gestures]');
  await expect(section).toHaveAttribute('data-anim-gestures', '0');
  await page.locator('[data-anim-gesture-new]').click();
  await expect(section).toHaveAttribute('data-anim-gestures', '1');
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '0,0,0');
  // « Cadrer R-01 »: the view of the preview goes on the robot.
  await section.locator('[data-anim-gesture-frame]').click();
  await expect(page.locator('.anim-view')).toHaveAttribute('data-view', 'robot');
  // The second key: head leaning, looking up.
  await section.locator('[data-anim-gesture-key="1"]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '0,10,15');
  // A slider moves the robot at once, and writes the key when released.
  await section.locator('[data-key="gesture.ch.yaw"]').fill('45');
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '45,10,15');
  await expect(page.locator('[data-anim-message]')).toContainText('Tête : tourner');
  // A key added after it keeps the pose.
  await section.locator('[data-anim-gesture-key-add]').click();
  await expect(section.locator('[data-anim-gesture-key]')).toHaveCount(6);
  await expect(section.locator('[data-anim-gesture-key="2"]')).toHaveAttribute('aria-pressed', 'true');
  // A sound at this key (v49): heard when chosen, marked ♪ on the key, heard again by « Jouer ».
  const dock = page.locator('[data-anim-dock]');
  await section.locator('[data-key="gesture.key.sound"]').selectOption('lamp');
  await expect(dock).toHaveAttribute('data-anim-sounds', /^\d+:lamp$/);
  const chosenSound = Number((await dock.getAttribute('data-anim-sounds'))!.split(':')[0]);
  await expect(section.locator('[data-anim-gesture-key="2"]')).toContainText('♪');
  await section.locator('[data-anim-gesture-play]').click();
  await expect(dock).toHaveAttribute('data-anim-sounds', new RegExp(`^(${chosenSound + 1}|${chosenSound + 2}):lamp$`), { timeout: 10_000 });
  await expect(dock).toHaveAttribute('data-anim-sound-volume', '100');
  // The gesture played to its end (« Jouer » again would stop it).
  await expect(section.locator('[data-anim-gesture-play]')).toHaveAttribute('aria-pressed', 'false', { timeout: 10_000 });
  // Its volume (v53): 30 %, heard at once and by « Jouer » at that loudness; no volume without a sound.
  const volume = section.locator('[data-key="gesture.key.volume"]');
  await expect(volume).toBeEnabled();
  await volume.selectOption('30');
  await expect(dock).toHaveAttribute('data-anim-sound-volume', '30');
  await expect(page.locator('[data-anim-message]')).toContainText('Volume du son : 30 %');
  await section.locator('[data-anim-gesture-play]').click();
  await expect(dock).toHaveAttribute('data-anim-sounds', new RegExp(`^(${chosenSound + 3}|${chosenSound + 4}):lamp$`), { timeout: 10_000 });
  await expect(dock).toHaveAttribute('data-anim-sound-volume', '30');
  await expect(section.locator('[data-anim-gesture-play]')).toHaveAttribute('aria-pressed', 'false', { timeout: 10_000 });
  await section.locator('[data-anim-gesture-key="1"]').click();
  await expect(section.locator('[data-key="gesture.key.volume"]')).toBeDisabled();
  await section.locator('[data-anim-gesture-key="2"]').click();
  await expect(section.locator('[data-key="gesture.key.volume"]')).toHaveValue('30');

  // An animation of the robot that makes the gesture.
  await page.locator('[data-anim-robot-new]').click();
  await page.locator('[data-anim-robot-add="gesture"]').click();
  await expect(page.locator('[data-anim-robot-row][data-do="gesture"]')).toHaveCount(1);
  // At 0 s, the very start: « Début » then « Lire » in the preview plays it too (engine `seek(0)`).
  await expect(page.locator('[data-anim-robot-row][data-do="gesture"] [data-key="robot.0.t"]')).toHaveValue('0');
  // The inspector shows the action and its track first: the animation's settings are folded below.
  const settings = page.locator('[data-anim-clip-settings]');
  if (!await settings.evaluate(element => (element as HTMLDetailsElement).open)) await settings.locator(':scope > summary').click();
  await settings.locator('[data-key="clip.autoplay"]').check();

  // Previewed from the timeline: the robot of the view makes the gesture, then rests.
  await page.locator('[data-anim-tab="timeline"]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', 'rest');
  await page.locator('[data-anim-go="start"]').click();
  await page.locator('[data-anim-go="play"]').click();
  await expect(canvas).not.toHaveAttribute('data-edit-robot-pose', 'rest');
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', 'rest', { timeout: 15_000 });

  // In the game: the clip starts with the level, R-01 plays the gesture among its moods. The gesture
  // is short and may start while the panels fold: the moods are recorded from before the switch.
  await canvas.evaluate(element => {
    const seen: string[] = [];
    (window as unknown as { moodsSeen: string[] }).moodsSeen = seen;
    new MutationObserver(() => { seen.push(element.getAttribute('data-robot-mood') ?? ''); }).observe(element, { attributeFilter: ['data-robot-mood'] });
  });
  await switchMode(page);
  await expect.poll(() => page.evaluate(() => (window as unknown as { moodsSeen: string[] }).moodsSeen), { timeout: 15_000 }).toContain('gesture');
  // The key's sound is heard in the game as the gesture reaches it.
  await expect(canvas).toHaveAttribute('data-sound-cues', /:lamp$/, { timeout: 15_000 });
  // In play too, at the key's volume (v53).
  await expect(canvas).toHaveAttribute('data-sound-volume', '30');
  await expect(canvas).not.toHaveAttribute('data-robot-mood', 'gesture', { timeout: 15_000 });
});

test('Orchestrer : une réaction fait faire un geste de R-01, et « Essayer » le joue en jeu', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  page.on('dialog', dialog => void dialog.accept());
  page.setDefaultTimeout(15_000);
  await openTestRoom(page, fixtureRoom('salles/mouvements'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  // A gesture from the « S’incline » template, made in « Animer ».
  await page.locator('[data-animate-mode]').click();
  await page.locator('[data-anim-tab="robot"]').click();
  const template = page.locator('[data-key="gesture.template"]');
  await template.selectOption('s-incline');
  await page.locator('[data-anim-gesture-new]').click();
  await expect(page.locator('[data-anim-gestures]')).toHaveAttribute('data-anim-gestures', '1');
  // The template chosen stays chosen for the next gesture.
  await expect(template).toHaveValue('s-incline');

  // « Orchestrer »: the action « Faire agir R-01 » offers the verb « geste », with the room's gestures.
  await page.locator(hooks.atelier.orchestrer).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await page.locator('[data-rx-reaction="present"]').click();
  const card = page.locator('[data-rx-card]');
  const sentence = card.locator('[data-rx-sentence]');
  const steps = await card.locator('.rx-steps > .rx-step').count();
  await card.locator('[data-key="do.add"]').click();
  await card.locator('[data-rx-pick="robot"]').click();
  await card.locator('[data-rx-option="gesture"]').click();
  await expect(card.locator(`[data-key="do.${steps}.verb"]`)).toHaveValue('gesture');
  await expect(card.locator(`[data-key="do.${steps}.gesture"]`)).toHaveValue('s-incline');
  await expect(sentence).toContainText('R-01 fait le geste « S’incline »');

  // « Essayer »: the reaction runs in the game, R-01 bows among its moods.
  await card.locator('[data-rx-try]').click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'test');
  await expect(canvas).toHaveAttribute('data-robot-mood', 'gesture', { timeout: 20_000 });
});

test('Animer : outils de geste — temps entre les clés, durée, copier la pose, dupliquer, miroir', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  page.on('dialog', dialog => void dialog.accept());
  page.setDefaultTimeout(15_000);
  await page.goto('./?page=sandbox&scene=vide');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();
  const section = page.locator('[data-anim-gestures]');
  const message = page.locator('[data-anim-message]');
  // « Montre à gauche »: rest, head turned left 60° and down 10°, held, rest (0 – 0.4 – 1.4 – 1.8 s).
  await page.locator('[data-key="gesture.template"]').selectOption('montre');
  await page.locator('[data-anim-gesture-new]').click();
  await expect(section).toHaveAttribute('data-anim-gestures', '1');

  // The time slider: half-way to the second key, the pose in between (smooth arrival).
  await section.locator('[data-key="gesture.scrub"]').fill('0.2');
  await expect(section).toHaveAttribute('data-anim-gesture-time', '0.2');
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '30,-5,0');

  // The curves: the two channels used; a click at 1 s (the pose held) moves the time there.
  const curves = section.locator('[data-anim-gesture-curves]');
  await expect(curves).toHaveAttribute('data-anim-gesture-curves', 'yaw headPitch');
  // The Robot panel scrolls (three-column dock, q. 580): bring the curves into view first.
  await curves.scrollIntoViewIfNeeded();
  const graph = (await curves.boundingBox())!;
  // Span of the strip and the curves: 1.8 × 1.25 = 2.25 s.
  await page.mouse.click(graph.x + (graph.width * 1) / 2.25, graph.y + graph.height / 2);
  await expect(section).toHaveAttribute('data-anim-gesture-time', /^(0\.99|1|1\.01)$/);
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '60,-10,0');
  // The curves' play head at 1 s (an upright line: no width, so checked by its place).
  await expect(section.locator('.curve-graph-head')).not.toHaveCSS('display', 'none');
  await expect(section.locator('.curve-graph-head')).toHaveAttribute('x1', /^44\d/);
  // A channel of the legend alone, then all again.
  await section.locator('[data-anim-gesture-curve="yaw"]').click();
  await expect(section.locator('[data-anim-gesture-curve="yaw"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('polyline[data-channel="headPitch"]')).toHaveAttribute('opacity', '0.15');
  await expect(section.locator('polyline[data-channel="yaw"]')).not.toHaveAttribute('opacity', /./);
  await section.locator('[data-anim-gesture-curve="yaw"]').click();
  await expect(section.locator('polyline[data-channel="headPitch"]')).not.toHaveAttribute('opacity', /./);

  // Twice as slow: every key follows.
  await section.locator('[data-key="gesture.duration"]').fill('3.6');
  await section.locator('[data-key="gesture.duration"]').press('Enter');
  await expect(message).toContainText('dure 3.6 s');
  await expect(section.locator('[data-anim-gesture-key]')).toHaveText(['0 s', '0.8 s', '2.8 s', '3.6 s']);

  // The pose of the second key copied onto the last one (rest), then that key back at rest.
  await section.locator('[data-anim-gesture-key="1"]').click();
  await section.locator('[data-anim-gesture-copy]').click();
  await section.locator('[data-anim-gesture-key="3"]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '0,0,0');
  await section.locator('[data-anim-gesture-paste]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '60,-10,0');
  await section.locator('[data-anim-gesture-rest]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '0,0,0');
  await expect(section.locator('[data-key="gesture.ch.yaw"]')).toHaveValue('0');

  // Duplicated, then mirrored: « Montre à droite », the head turns the other way.
  await section.locator('[data-anim-gesture-duplicate]').click();
  await expect(section).toHaveAttribute('data-anim-gestures', '2');
  await expect(page.locator('[data-key="gesture.label"]')).toHaveValue('Montre à gauche (copie)');
  await section.locator('[data-anim-gesture-mirror]').click();
  await expect(page.locator('[data-key="gesture.label"]')).toHaveValue('Montre à droite (copie)');
  await section.locator('[data-anim-gesture-key="1"]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '-60,-10,0');
  // One undo step each: the mirror goes back.
  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-key="gesture.label"]')).toHaveValue('Montre à gauche (copie)');
  // The key strip: the second key dragged one second later (span of the strip: 3.6 × 1.25 = 4.5 s).
  const strip = section.locator('[data-anim-gesture-strip]');
  await expect(strip).toHaveAttribute('data-anim-gesture-strip', '4.5');
  await strip.scrollIntoViewIfNeeded();
  const track = (await strip.boundingBox())!;
  const mark = (await section.locator('[data-anim-gesture-mark="1"]').boundingBox())!;
  const from = { x: mark.x + mark.width / 2, y: mark.y + mark.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(from.x + (track.width / 4.5) * i / 6, from.y);
  await page.mouse.up();
  await expect(section.locator('[data-anim-gesture-key]')).toHaveText(['0 s', '1.8 s', '2.8 s', '3.6 s']);
  await expect(section.locator('[data-anim-gesture-key="1"]')).toHaveAttribute('aria-pressed', 'true');
  // Never past its neighbour: dragged far right, it stops just before the next key.
  // The panel re-renders after the drop: the strip back into view, measured again.
  await strip.scrollIntoViewIfNeeded();
  const track2 = (await strip.boundingBox())!;
  const moved = (await section.locator('[data-anim-gesture-mark="1"]').boundingBox())!;
  await page.mouse.move(moved.x + moved.width / 2, moved.y + moved.height / 2);
  await page.mouse.down();
  // To the strip's right end (past the next key), not a strip width further: the narrower dock
  // (q. 580) would put that point off the page.
  await page.mouse.move(track2.x + track2.width - 2, moved.y + moved.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(section.locator('[data-anim-gesture-key]')).toHaveText(['0 s', '2.79 s', '2.8 s', '3.6 s']);
  // « Jouer » shows the play head on the strip while it plays.
  await section.locator('[data-anim-gesture-play]').click();
  await expect(section.locator('.anim-gesture-head')).toBeVisible();
  await expect(section.locator('.anim-gesture-head')).toBeHidden({ timeout: 10_000 });
});

test('Animer : « Viser » — la tête suit le pointeur, un clic dans la vue tourne celle de la clé vers ce point ; Échap annule', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  page.setDefaultTimeout(15_000);
  await page.goto('./?page=sandbox&scene=vide');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();
  const section = page.locator('[data-anim-gestures]');
  const message = page.locator('[data-anim-message]');
  await page.locator('[data-key="gesture.template"]').selectOption('salut');
  await page.locator('[data-anim-gesture-new]').click();
  await section.locator('[data-anim-gesture-frame]').click();
  await section.locator('[data-anim-gesture-key="1"]').click();
  const yaw = section.locator('[data-key="gesture.ch.yaw"]');
  const pitch = section.locator('[data-key="gesture.ch.headPitch"]');
  await expect(yaw).toHaveValue('0');
  await expect(pitch).toHaveValue('10');

  // Armed, then Échap: nothing written.
  const aim = section.locator('[data-anim-gesture-aim]');
  await aim.click();
  await expect(aim).toHaveAttribute('aria-pressed', 'true');
  await expect(message).toContainText('cliquez dans la vue');
  const rest = await canvas.getAttribute('data-edit-robot-pose');
  const stage = (await canvas.boundingBox())!;
  await page.mouse.move(stage.x + stage.width * 0.15, stage.y + stage.height * 0.5, { steps: 3 });
  await expect.poll(() => canvas.getAttribute('data-edit-robot-pose')).not.toBe(rest);
  await page.keyboard.press('Escape');
  // Cancelled: the key's own pose again.
  await expect.poll(() => canvas.getAttribute('data-edit-robot-pose')).toBe(rest);
  await expect(message).toContainText('Viser : annulé');
  await expect(aim).toHaveAttribute('aria-pressed', 'false');

  // Armed, a click in the view well to the left of R-01 (framed in the middle): the head turns left.
  await aim.click();
  const box = (await canvas.boundingBox())!;
  // Before the click, the head follows the pointer: shown on R-01, nothing written.
  await page.mouse.move(box.x + box.width * 0.88, box.y + box.height * 0.5, { steps: 3 });
  await expect.poll(async () => Number((await canvas.getAttribute('data-edit-robot-pose'))!.split(',')[0])).toBeLessThan(0);
  await expect(yaw).toHaveValue('0');
  await page.mouse.move(box.x + box.width * 0.12, box.y + box.height * 0.5, { steps: 3 });
  await expect.poll(async () => Number((await canvas.getAttribute('data-edit-robot-pose'))!.split(',')[0])).toBeGreaterThan(0);
  await expect(yaw).toHaveValue('0');
  await page.mouse.click(box.x + box.width * 0.12, box.y + box.height * 0.5);
  await expect(message).toContainText('R-01 regarde ce point à 0.3 s');
  await expect(aim).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => Number(await yaw.inputValue())).toBeGreaterThan(0);
  const pose = await canvas.getAttribute('data-edit-robot-pose');
  expect(Number(pose!.split(',')[0])).toBeGreaterThan(0);
  // The other channels of the key stay (the lean of « Salut »).
  await expect(section.locator('[data-key="gesture.ch.headRoll"]')).toHaveValue('15');
  // One undo step.
  await page.keyboard.press('Control+z');
  await expect(yaw).toHaveValue('0');
  await expect(pitch).toHaveValue('10');
});

test('Animer : « Poser » — glisser la tête, la coque ou une chenille de R-01 dans la vue pose la clé ; Échap rend la pose', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  page.setDefaultTimeout(15_000);
  await page.goto('./?page=sandbox&scene=vide');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();
  const section = page.locator('[data-anim-gestures]');
  const message = page.locator('[data-anim-message]');
  await page.locator('[data-key="gesture.template"]').selectOption('salut');
  await page.locator('[data-anim-gesture-new]').click();
  await section.locator('[data-anim-gesture-frame]').click();
  await section.locator('[data-anim-gesture-key="1"]').click();
  const channel = (id: string) => section.locator(`[data-key="gesture.ch.${id}"]`);
  await expect(channel('yaw')).toHaveValue('0');
  await expect(channel('headPitch')).toHaveValue('10');

  const pose = section.locator('[data-anim-gesture-pose]');
  await pose.click();
  await expect(pose).toHaveAttribute('aria-pressed', 'true');
  await expect(message).toContainText('Poser : glissez');
  // Where each part of R-01 (framed in the middle) is on the screen: the hover says it.
  const box = (await canvas.boundingBox())!;
  const find = async (part: string) => {
    for (let row = 0; row <= 16; row++) for (let col = 0; col <= 16; col++) {
      const x = box.x + box.width * (0.3 + 0.4 * col / 16);
      const y = box.y + box.height * (0.2 + 0.6 * row / 16);
      await page.mouse.move(x, y);
      if (await page.locator('[data-anim-gestures]').getAttribute('data-anim-gesture-pose-hover') === part) return [x, y] as const;
    }
    throw new Error(`${part} introuvable dans la vue`);
  };
  const drag = async (from: readonly [number, number], dx: number, dy: number, shift = false) => {
    await page.mouse.move(...from);
    await page.mouse.down();
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.move(from[0] + dx, from[1] + dy, { steps: 6 });
    await expect(section).toHaveAttribute('data-anim-gesture-posing', /.+/);
  };
  const release = async (shift = false) => {
    await page.mouse.up();
    if (shift) await page.keyboard.up('Shift');
    await expect(section).not.toHaveAttribute('data-anim-gesture-posing', /.*/);
  };

  // The head dragged 60 px sideways: turned by 30° (left or right, as R-01 faces the camera), the
  // pose shown on R-01 during the drag, written at the release (one undo step).
  const head = await find('head');
  const before = await canvas.getAttribute('data-edit-robot-pose');
  await drag(head, 60, 0);
  await expect(section).toHaveAttribute('data-anim-gesture-posing', 'head');
  await expect.poll(() => canvas.getAttribute('data-edit-robot-pose')).not.toBe(before);
  await expect(channel('yaw')).toHaveValue('0');
  await release();
  await expect(message).toContainText('posée sur la tête');
  await expect.poll(async () => Math.abs(Number(await channel('yaw').inputValue()))).toBe(30);
  await expect(channel('headPitch')).toHaveValue('10');
  await page.keyboard.press('Control+z');
  await expect(channel('yaw')).toHaveValue('0');

  // The hull dragged 50 px up: 1.5 cm higher. A track, Maj: its front raised by 6°.
  await drag(await find('hull'), 0, -50);
  await release();
  await expect(channel('lift')).toHaveValue('1.5');
  await expect(message).toContainText('posée sur la coque');
  const track = await find('left').catch(() => find('right'));
  const side = await section.getAttribute('data-anim-gesture-pose-hover');
  await drag(track, 0, -50, true);
  await release(true);
  await expect(channel(side === 'left' ? 'leftPitch' : 'rightPitch')).toHaveValue('6');

  // Échap during a drag: the key's pose back on R-01, nothing written; the tool stays armed.
  const shown = await canvas.getAttribute('data-edit-robot-pose');
  await drag(await find('head'), 0, -60);
  await expect.poll(() => canvas.getAttribute('data-edit-robot-pose')).not.toBe(shown);
  await page.keyboard.press('Escape');
  await expect(message).toContainText('pose rendue');
  await expect.poll(() => canvas.getAttribute('data-edit-robot-pose')).toBe(shown);
  await page.mouse.up();
  await expect(channel('headPitch')).toHaveValue('10');
  await expect(pose).toHaveAttribute('aria-pressed', 'true');
  // Échap again: the tool stops.
  await page.keyboard.press('Escape');
  await expect(message).toContainText('Poser : arrêté');
  await expect(pose).toHaveAttribute('aria-pressed', 'false');
});

test('Animer : « Pelure » — R-01 dessiné en traits aux clés voisines de la clé choisie', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('./?page=sandbox&scene=vide');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();
  await page.locator('[data-key="gesture.template"]').selectOption('salut');
  await page.locator('[data-anim-gesture-new]').click();
  const section = page.locator('[data-anim-gestures]');
  await section.locator('[data-anim-gesture-frame]').click();
  const onion = section.locator('[data-anim-gesture-onion]');
  await expect(onion).toHaveAttribute('aria-pressed', 'false');
  // The first key: only the next one is outlined.
  await onion.click();
  await expect(onion).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas).toHaveAttribute('data-robot-ghosts', '1');
  // A key in the middle: the one before and the one after.
  await section.locator('[data-anim-gesture-key="1"]').click();
  await expect(canvas).toHaveAttribute('data-robot-ghosts', '2');
  await page.waitForTimeout(400);
  await testInfo.attach('pelure', { body: await page.screenshot(), contentType: 'image/png' });
  if (process.env.AGI_R_SHOT) await canvas.screenshot({ path: process.env.AGI_R_SHOT });
  // Off, then another tab: no outline.
  await onion.click();
  await expect(canvas).toHaveAttribute('data-robot-ghosts', '0');
  await onion.click();
  await expect(canvas).toHaveAttribute('data-robot-ghosts', '2');
  await page.locator('[data-anim-tab="timeline"]').click();
  await expect(canvas).toHaveAttribute('data-robot-ghosts', '0');
  expect(errors).toEqual([]);
});

test('Animer : jouer un geste au ralenti et en boucle ; « Jouer » à nouveau l’arrête', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('./?page=sandbox&scene=vide');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();
  await page.locator('[data-key="gesture.template"]').selectOption('salut');
  await page.locator('[data-anim-gesture-new]').click();
  const section = page.locator('[data-anim-gestures]');
  const length = Number(await section.locator('[data-key="gesture.duration"]').inputValue());
  expect(length).toBeGreaterThan(0.5);
  const play = section.locator('[data-anim-gesture-play]');
  const head = section.locator('.anim-gesture-head');
  // A quarter of the speed: still playing well after the gesture's own length.
  await section.locator('[data-key="gesture.speed"]').selectOption('0.25');
  await play.click();
  await expect(play).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(length * 1000 + 500);
  await expect(play).toHaveAttribute('aria-pressed', 'true');
  await expect(head).toBeVisible();
  // « Jouer » again: stopped, the chosen key shown again.
  await play.click();
  await expect(play).toHaveAttribute('aria-pressed', 'false');
  await expect(head).toBeHidden();
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '0,0,0');
  // Real speed, looped: still playing after two lengths, until stopped.
  await section.locator('[data-key="gesture.speed"]').selectOption('1');
  await section.locator('[data-anim-gesture-loop]').click();
  await expect(section.locator('[data-anim-gesture-loop]')).toHaveAttribute('aria-pressed', 'true');
  await play.click();
  await page.waitForTimeout(length * 2000 + 300);
  await expect(play).toHaveAttribute('aria-pressed', 'true');
  await play.click();
  await expect(play).toHaveAttribute('aria-pressed', 'false');
  // Once, at real speed: over after its length.
  await section.locator('[data-anim-gesture-loop]').click();
  await play.click();
  await expect(play).toHaveAttribute('aria-pressed', 'false', { timeout: length * 1000 + 3000 });
  expect(errors).toEqual([]);
});

test('Animer : vitesse, « Boucle » et « Pelure » retrouvés après un rechargement', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const open = async () => {
    await page.goto('./?page=sandbox&scene=vide');
    await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
    await switchMode(page);
    await page.locator('[data-animate-mode]').click();
    await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
    await page.locator('[data-anim-tab="robot"]').click();
    await page.locator('[data-anim-gesture-new]').click();
    return page.locator('[data-anim-gestures]');
  };
  let section = await open();
  await expect(section.locator('[data-key="gesture.speed"]')).toHaveValue('1');
  await expect(section.locator('[data-anim-gesture-loop]')).toHaveAttribute('aria-pressed', 'false');
  await section.locator('[data-key="gesture.speed"]').selectOption('0.5');
  await section.locator('[data-anim-gesture-loop]').click();
  await section.locator('[data-anim-gesture-onion]').click();
  await expect(section.locator('[data-anim-gesture-onion]')).toHaveAttribute('aria-pressed', 'true');
  section = await open();
  await expect(section.locator('[data-key="gesture.speed"]')).toHaveValue('0.5');
  await expect(section.locator('[data-anim-gesture-loop]')).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('[data-anim-gesture-onion]')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('Animer : un geste exporté seul se réimporte (renommé), « Importer… » le choisit', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('./?page=sandbox&scene=vide');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();
  await page.locator('[data-key="gesture.template"]').selectOption('salut');
  await page.locator('[data-anim-gesture-new]').click();
  const section = page.locator('[data-anim-gestures]');
  await expect(section).toHaveAttribute('data-anim-gestures', '1');
  const pending = page.waitForEvent('download');
  await section.locator('[data-anim-gesture-export]').click();
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(/\.geste\.json$/);
  const { readFileSync } = await import('node:fs');
  const text = readFileSync((await file.path())!, 'utf8');
  const library = JSON.parse(text);
  expect(library).toMatchObject({ kind: 'agi-r-animations', version: 2, clips: [] });
  expect(library.gestures).toHaveLength(1);
  const id = library.gestures[0].id as string;
  await section.locator('[data-anim-gesture-import]').setInputFiles({ name: 'geste.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(section).toHaveAttribute('data-anim-gestures', '2');
  // The copy has a new id and is the one chosen.
  await expect(section.locator('[data-key="gesture.chosen"]')).toHaveValue(`${id}-2`);
  await expect(page.locator('[data-edit-status], [data-anim-status]').first()).toBeAttached();
  // A damaged file is refused, nothing added.
  await section.locator('[data-anim-gesture-import]').setInputFiles({ name: 'casse.json', mimeType: 'application/json', buffer: Buffer.from('{"kind":"agi-r-animations","version":9}') });
  await expect(section).toHaveAttribute('data-anim-gestures', '2');
  expect(errors).toEqual([]);
});

test('Animer : « Réagir » propose les humeurs de R-01 (v50) et l’aperçu de la Timeline les montre sur le robot', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  page.setDefaultTimeout(15_000);
  // A room without animation, so that « Robot » offers a new one (the example map has its own).
  await openTestRoom(page, fixtureRoom('salles/reveil'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();
  await page.locator('[data-anim-robot-new]').click();
  await page.locator('[data-anim-robot-add="react"]').click();
  const mood = page.locator('[data-anim-robot-row][data-do="react"] [data-key="robot.0.mood"]');
  await expect(mood.locator('option')).toHaveCount(16);
  await mood.selectOption('proud');
  await expect(mood).toHaveValue('proud');
  // Chosen, the mood plays once on the robot of the view: head up, then rest.
  await expect(canvas).not.toHaveAttribute('data-edit-robot-pose', 'rest');
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', 'rest', { timeout: 5_000 });
  await mood.selectOption('bump');
  await page.locator('[data-anim-tab="timeline"]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', 'rest');
  await page.locator('[data-anim-go="start"]').click();
  await page.locator('[data-anim-go="play"]').click();
  // The shock: the head shakes (yaw) and looks up, then R-01 rests.
  await expect(canvas).not.toHaveAttribute('data-edit-robot-pose', 'rest');
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', 'rest', { timeout: 5_000 });
});

test('Animer : « Yeux : fermer » (v51) — le curseur ferme les yeux de R-01 dans la vue, la clé le garde', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  page.on('dialog', dialog => void dialog.accept());
  await page.goto('./?page=sandbox&scene=vide');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();
  const section = page.locator('[data-anim-gestures]');
  await page.locator('[data-anim-gesture-new]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-eyes', '0');
  await section.locator('[data-anim-gesture-key="1"]').click();
  const eyes = section.locator('[data-key="gesture.ch.eyes"]');
  await expect(eyes).toHaveValue('0');
  // Dragged (input): seen on the robot at once; released (change): written in the key.
  await eyes.fill('100');
  await expect(canvas).toHaveAttribute('data-edit-robot-eyes', '100');
  await eyes.dispatchEvent('change');
  await expect(page.locator('[data-anim-message]')).toContainText('Yeux : fermer : 100 %');
  await section.locator('[data-anim-gesture-key="0"]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-eyes', '0');
  await section.locator('[data-anim-gesture-key="1"]').click();
  await expect(eyes).toHaveValue('100');
  await expect(canvas).toHaveAttribute('data-edit-robot-eyes', '100');
});

test('Animer : courbes — glisser un point de clé règle son canal (pose suivie, une étape) ; flèches ; Échap rend la valeur', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  page.setDefaultTimeout(15_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('./?page=sandbox&scene=vide');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();
  const section = page.locator('[data-anim-gestures]');
  const message = page.locator('[data-anim-message]');
  // « Montre à gauche »: rest, head turned left 60° and down 10°, held, rest (0 – 0.4 – 1.4 – 1.8 s).
  await page.locator('[data-key="gesture.template"]').selectOption('montre');
  await page.locator('[data-anim-gesture-new]').click();
  await expect(section).toHaveAttribute('data-anim-gestures', '1');
  // Every key is a point on each curve: 4 keys × 2 channels.
  await expect(section.locator('[data-anim-curve-dot]')).toHaveCount(8);
  const dot = section.locator('[data-anim-curve-dot="1:yaw"]');
  await expect(dot).toHaveAttribute('aria-valuenow', '60');

  // Dragged down by a sixth of the graph's height (±90° over 90 % of it): 60° → 30°, the pose
  // following the pointer before the release.
  await dot.scrollIntoViewIfNeeded();
  const plot = (await section.locator('[data-anim-gesture-curves]').boundingBox())!;
  const start = (await dot.boundingBox())!;
  const x = start.x + start.width / 2;
  const y = start.y + start.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + plot.height * 0.075, { steps: 3 });
  await page.mouse.move(x, y + plot.height * 0.15, { steps: 3 });
  await expect(dot).toHaveAttribute('aria-valuenow', '30');
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '30,-10,0');
  await page.mouse.up();
  await expect(message).toContainText('tête : tourner (gauche +) à 30 °');
  // Written: the key's slider and the curve agree; the key chosen.
  await expect(section.locator('[data-anim-gesture-key="1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('[data-key="gesture.ch.yaw"]')).toHaveValue('30');
  await expect(section.locator('[data-anim-curve-dot="1:yaw"]')).toHaveAttribute('aria-valuenow', '30');
  // One undo step.
  await page.keyboard.press('Control+z');
  await expect(section.locator('[data-key="gesture.ch.yaw"]')).toHaveValue('60');

  // The keyboard: ↑ by a step (5°), → to the next key's point, ↓ there; the focus stays on the curves.
  const again = section.locator('[data-anim-curve-dot="1:yaw"]');
  await again.focus();
  await page.keyboard.press('ArrowUp');
  await expect(section.locator('[data-anim-curve-dot="1:yaw"]')).toHaveAttribute('aria-valuenow', '65');
  await expect(section.locator('[data-anim-curve-dot="1:yaw"]')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(section.locator('[data-anim-curve-dot="2:yaw"]')).toBeFocused();
  await expect(section.locator('[data-anim-gesture-key="2"]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(section.locator('[data-anim-curve-dot="2:yaw"]')).toHaveAttribute('aria-valuenow', '55');
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '55,-10,0');

  // Échap during a drag: nothing written, the value back.
  const third = section.locator('[data-anim-curve-dot="2:headPitch"]');
  // The dock is lower since the resource bar (main): the point may be scrolled out of view.
  await third.scrollIntoViewIfNeeded();
  const box = (await third.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y - plot.height * 0.2, { steps: 4 });
  await expect(third).not.toHaveAttribute('aria-valuenow', '-10');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(message).toContainText('Courbe : rien changé');
  await expect(section.locator('[data-anim-curve-dot="2:headPitch"]')).toHaveAttribute('aria-valuenow', '-10');
  expect(errors).toEqual([]);
});

test('Animer : bras, mains et jambes de R-01 dans un geste, vus dans la forme qui les montre (docs/202)', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  page.on('dialog', dialog => void dialog.accept());
  page.setDefaultTimeout(15_000);
  await openTestRoom(page, fixtureRoom('salles/reveil'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // The arms belong to the model that comes after the first one.
  await expect(canvas).toHaveAttribute('data-robot-skin', 'beta', { timeout: 30_000 });
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await page.locator('[data-anim-tab="robot"]').click();
  const section = page.locator('[data-anim-gestures]');
  await page.locator('[data-key="gesture.template"]').selectOption('coucou');
  await page.locator('[data-anim-gesture-new]').click();
  await expect(section).toHaveAttribute('data-anim-gestures', '1');
  // The second key: the right arm up; its group is open, the left one folded.
  await section.locator('[data-anim-gesture-key="1"]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-limbs', '0,115,0');
  const left = section.locator('[data-anim-gesture-fold="leftArm"]');
  const right = section.locator('[data-anim-gesture-fold="rightArm"]');
  await expect(right).toHaveAttribute('open', '');
  await expect(left).not.toHaveAttribute('open', '');
  // The same pose for the other arm, then its slider.
  await right.locator('[data-anim-gesture-same]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-limbs', '115,115,0');
  await expect(left).toHaveAttribute('open', '');
  await left.locator('[data-key="gesture.ch.leftRaise"]').fill('40');
  await expect(canvas).toHaveAttribute('data-edit-robot-limbs', '40,115,0');
  // A foot is seen standing: the view shows R-01 so by itself, and any form the author picks.
  await section.locator('[data-anim-gesture-fold="legs"] > summary').click();
  await section.locator('[data-key="gesture.ch.leftFoot"]').fill('6');
  await expect(canvas).toHaveAttribute('data-edit-robot-form', 'humanoid');
  await section.locator('[data-key="gesture.form"]').selectOption('tall');
  await expect(canvas).toHaveAttribute('data-edit-robot-form', 'tall');
  await section.locator('[data-key="gesture.form"]').selectOption('');
  await expect(canvas).toHaveAttribute('data-edit-robot-form', 'humanoid');
  // « Poser »: a hand dragged down in the view lowers its arm.
  await section.locator('[data-anim-gesture-frame]').click();
  await expect(page.locator('.anim-view')).toHaveAttribute('data-view', 'robot');
  await section.locator('[data-anim-gesture-pose]').click();
  const stage = (await canvas.boundingBox())!;
  const find = async () => {
    for (let row = 0; row <= 30; row++) for (let col = 0; col <= 24; col++) {
      const x = stage.x + stage.width * (0.38 + 0.24 * col / 24), y = stage.y + stage.height * (0.15 + 0.6 * row / 30);
      await page.mouse.move(x, y);
      if (await section.getAttribute('data-anim-gesture-pose-hover') === 'rightHand') return { x, y };
    }
    throw new Error('main droite introuvable dans la vue');
  };
  const at = await find();
  await page.mouse.down();
  await page.mouse.move(at.x, at.y + 50, { steps: 3 });
  await expect(section).toHaveAttribute('data-anim-gesture-posing', 'rightHand');
  await expect(canvas).toHaveAttribute('data-edit-robot-limbs', '40,85,0');
  await page.mouse.up();
  await expect(page.locator('[data-anim-message]')).toContainText('posée sur la main droite');
  // Off the pane, R-01 is back in the form of the level.
  await page.locator('[data-anim-tab="timeline"]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-limbs', 'rest');
  await expect(canvas).not.toHaveAttribute('data-edit-robot-form', 'humanoid');
});
