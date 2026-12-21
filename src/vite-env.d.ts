/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

interface Window {
  __meadowfall?: import('./game/engine').GameEngine;
}
