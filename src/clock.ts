// Who advances the simulation clock. The animation loop normally drives it from
// the wall clock (real-time play); the debug API can switch it to manual
// stepping via `step()`. Only `reset` and `step` switch to manual on their own.

export const clock = {
  autoStep: true,
  setAutoStep(enabled: boolean): void {
    clock.autoStep = enabled;
  },
  setManual(): void {
    clock.autoStep = false;
  },
};
