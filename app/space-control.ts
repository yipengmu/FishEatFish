export const SPACE_HOLD_MS = 400;

// Wait for release before casting so a hold can never spend a skill.
export function createSpaceControl(actions: { skill: () => void; pause: () => void }) {
  let pressedAt: number | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let held = false;

  const cancel = () => {
    clearTimeout(timer);
    timer = undefined;
    pressedAt = null;
    held = false;
  };

  return {
    down(repeat: boolean) {
      if (repeat || pressedAt !== null) return;
      pressedAt = performance.now();
      held = false;
      timer = setTimeout(() => {
        held = true;
        actions.pause();
      }, SPACE_HOLD_MS);
    },
    up() {
      if (pressedAt === null) return;
      // Classify by elapsed time even if the browser delayed the timer.
      const shouldPause = performance.now() - pressedAt >= SPACE_HOLD_MS;
      const alreadyPaused = held;
      cancel();
      if (alreadyPaused) return;
      if (shouldPause) actions.pause();
      else actions.skill();
    },
    cancel,
  };
}
