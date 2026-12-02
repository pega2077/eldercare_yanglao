/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_STAFF_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
