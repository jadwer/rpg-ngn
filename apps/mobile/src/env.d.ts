declare namespace NodeJS {
  interface ProcessEnv {
    /** La API contra la que se compila; sin ella, la publica. */
    EXPO_PUBLIC_API_URL?: string
  }
}
