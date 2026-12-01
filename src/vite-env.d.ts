/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MYFEEDIN_PROJECT_ID?: string;
  readonly VITE_MYFEEDIN_SCRIPT_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
