export const feedback = {
  stop: true,
  camera: true,
  light: true,
  debris: true,
  layers: true,
  rumble: true,
};
export const mix = { music: 60, effects: 90, ambient: 50 };
for (const key of Object.keys(mix))
  if (localStorage["tb-" + key] != null) mix[key] = +localStorage["tb-" + key];
export function buzz(dev: number, strength: number, duration: number) {
  if (!feedback.rumble || dev < 0 || !navigator.getGamepads) return;
  const motor = navigator.getGamepads()[dev]?.vibrationActuator;
  if (!motor?.playEffect) return;
  try {
    void motor
      .playEffect("dual-rumble", {
        duration,
        startDelay: 0,
        strongMagnitude: strength,
        weakMagnitude: Math.min(1, 0.26 + strength),
      })
      .catch(() => {});
  } catch {}
}
