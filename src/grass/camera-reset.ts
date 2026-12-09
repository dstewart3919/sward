let reset = () => {};

export function registerCameraReset(fn: () => void) {
  reset = fn;
  return () => {
    if (reset === fn) reset = () => {};
  };
}

export function requestCameraReset() {
  reset();
}
