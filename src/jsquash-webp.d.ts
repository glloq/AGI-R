// The WebP encoder's own declarations name an Emscripten namespace they ship but do not reference;
// that file declares a global namespace (not a module), so it cannot be imported.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="../node_modules/@jsquash/webp/emscripten-types.d.ts" />
