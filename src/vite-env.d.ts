/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENABLE_STAGING_BOOKS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare const __LEVELUP_STAGING_BOOKS__: boolean | undefined;
