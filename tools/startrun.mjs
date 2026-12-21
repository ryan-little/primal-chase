// Shared by the checks: start a run and get past the opening instinct pick, which pauses the game until it is
// answered. finish() makes a failed check exit 1.
const stateOf = (p) => p.evaluate(() => window.__pc.state);

export async function startRun(p, settle = 1500) {
  await p.click('#btn-start');
  await p.waitForFunction(() => window.__pc.game && ['perk', 'playing'].includes(window.__pc.state), null, { timeout: 15000 });
  // the pick opens a moment after the run does, so wait for it rather than for the first 'playing'
  await p.waitForFunction(() => window.__pc.state === 'perk', null, { timeout: 5000 }).catch(() => {});
  for (let i = 0; i < 6 && (await stateOf(p)) === 'perk'; i++) { await p.keyboard.press('Digit1'); await p.waitForTimeout(300); }
  const st = await stateOf(p);
  if (st !== 'playing') throw new Error(`the run never started: state is ${st}`);
  await p.waitForTimeout(settle);
}

export async function finish(b, errs, fails = []) {
  await b.close();
  const bad = [...errs, ...fails.filter(Boolean).map((f) => 'FAILED: ' + f)];
  console.log(bad.join('\n') || 'no errors');
  process.exit(bad.length ? 1 : 0);
}
