import { biology } from './biology.mjs';
import { dioramas } from './dioramas.mjs';
import { earthSpace } from './earth_space.mjs';
import { electronics } from './electronics.mjs';
import { labware } from './labware.mjs';
import { mapsCharts } from './maps_charts.mjs';
import { math } from './math.mjs';
import { optics } from './optics.mjs';
import { physics } from './physics.mjs';

export const families = [...labware, ...physics, ...electronics, ...optics, ...biology, ...earthSpace, ...math, ...mapsCharts, ...dioramas];
