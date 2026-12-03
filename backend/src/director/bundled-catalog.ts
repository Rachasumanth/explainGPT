// The equipment catalog the deployed ai function searches. esbuild inlines the JSON, so the Lambda needs no file or
// bucket read, and the ids it can choose are exactly the ones in the glb files the same build uploads (EC2-14).
// Only the Lambda entry imports this, so tests and the dev server do not parse 1 MB of JSON they do not need.
import catalogJson from '../../../web/public/models/equipment/catalog.json';
import { createCatalogPort, parseCatalogEntries } from './catalog';

export const bundledCatalog = createCatalogPort(parseCatalogEntries(catalogJson));
