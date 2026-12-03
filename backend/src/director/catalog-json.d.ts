// The catalog is validated at runtime by parseCatalogEntries. Declaring it as unknown keeps tsc from inferring a type
// for 1 MB of JSON, which doubled the typecheck time.
declare module '*/equipment/catalog.json' {
  const entries: unknown;
  export default entries;
}
