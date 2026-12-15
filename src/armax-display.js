// The arena always fills its window. Browser fullscreen is an explicit action
// in the pause menu. Never exit a fullscreen session started by the host RPG.
export function createArmaxDisplay(doc, signal, refresh) {
  const host = doc.documentElement;
  const pointers = doc.defaultView.matchMedia('(any-pointer: coarse)');
  const getElement = () => doc.fullscreenElement || doc.webkitFullscreenElement;
  const enter = host.requestFullscreen ?? host.webkitRequestFullscreen;
  const exit = doc.exitFullscreen ?? doc.webkitExitFullscreen;
  let own = false,
    manualTouch = null,
    disposed = false;
  const options = { signal };
  const leave = () =>
    Promise.resolve()
      .then(() => exit.call(doc))
      .catch(() => {});
  function change() {
    if (!getElement()) own = false;
    refresh('fullscreen');
  }
  doc.addEventListener('fullscreenchange', change, options);
  doc.addEventListener('webkitfullscreenchange', change, options);
  pointers.addEventListener(
    'change',
    () => {
      if (manualTouch === null) refresh('toggle-touch');
    },
    options,
  );
  return {
    get touch() {
      return manualTouch ?? pointers.matches;
    },
    get fullscreen() {
      return !!getElement();
    },
    get available() {
      return !!(enter && exit && (doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled));
    },
    toggleTouch() {
      manualTouch = !this.touch;
      refresh('toggle-touch');
    },
    async toggleFullscreen() {
      if (!this.available) return false;
      try {
        if (getElement()) await exit.call(doc);
        else {
          await enter.call(host);
          own = getElement() === host;
          if (own && disposed) await leave();
        }
        return true;
      } catch {
        return false;
      }
    },
    dispose() {
      disposed = true;
      if (own && getElement() === host) void leave();
    },
  };
}

// A submitted draw can still have a full queue of texture uploads behind
// it. Poll the WebGL2 fence between frames, while Cancel remains available.
// Do not start the round or consume a rush attempt while the GPU is busy.
export async function waitForArmaxUpload(gl, valid) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  try {
    gl.flush();
    while (valid() && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
      await new Promise(requestAnimationFrame);
    }
  } finally {
    gl.deleteSync(fence);
  }
}
