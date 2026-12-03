import { bundledCatalog } from '../director/bundled-catalog';
import { makeHandler } from './make';

export const handler = makeHandler('ai', { catalog: bundledCatalog });
