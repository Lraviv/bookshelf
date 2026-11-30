/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

interface ImportMetaEnv {
  readonly VITE_ARCHIVE_HOST?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
