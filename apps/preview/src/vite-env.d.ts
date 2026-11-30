/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_HOST_ORIGINS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** The browser build of Tailwind registers itself when loaded; it has no exports. */
declare module "@tailwindcss/browser";
