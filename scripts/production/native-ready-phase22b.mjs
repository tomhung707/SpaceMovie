// Lemo opens each worker as soon as READY is true. An inner stage publishes
// its own readiness before the async typography layers have finished installing
// their renderers and painting their initial frame.
let baseReady = false;
Object.defineProperty(window, 'READY', {
  configurable: true,
  get: () => false,
  set: value => { baseReady = value === true; },
});

await import('./phase22b-typography-stage.mjs');
await document.fonts.ready;
if (!baseReady || typeof window.render !== 'function' || !(window.DUR > 0)) {
  throw new Error('Native stage did not finish initialization');
}
Object.defineProperty(window, 'READY', { value: true, configurable: true, writable: true });
