// Builds src/data/map.json: a dotted world map and one center point per country
// in run.json. Run `npm run map` after the list of countries changes.
import { readFileSync, writeFileSync } from 'node:fs';
import { geoArea, geoBounds, geoCentroid, geoContains, geoEqualEarth } from 'd3-geo';
import { feature } from 'topojson-client';

const WIDTH = 1000;
const PITCH = 8.5;

/** ISO 3166-1 alpha-2 to the numeric id used by world-atlas. */
const NUMERIC = {
  AE: '784',
  AM: '051',
  AR: '032',
  AU: '036',
  BD: '050',
  BE: '056',
  BG: '100',
  BO: '068',
  BR: '076',
  BW: '072',
  BY: '112',
  CA: '124',
  CH: '756',
  CL: '152',
  CM: '120',
  CN: '156',
  CO: '170',
  CZ: '203',
  DE: '276',
  DO: '214',
  DZ: '012',
  EC: '218',
  EE: '233',
  EG: '818',
  ES: '724',
  ET: '231',
  FI: '246',
  FJ: '242',
  FR: '250',
  GB: '826',
  GH: '288',
  GR: '300',
  HK: '344',
  ID: '360',
  IE: '372',
  IL: '376',
  IN: '356',
  IR: '364',
  IS: '352',
  IT: '380',
  JP: '392',
  KE: '404',
  KR: '410',
  KZ: '398',
  LA: '418',
  LK: '144',
  LV: '428',
  MA: '504',
  MM: '104',
  MN: '496',
  MU: '480',
  MX: '484',
  MY: '458',
  NG: '566',
  NL: '528',
  NO: '578',
  PA: '591',
  PE: '604',
  PH: '608',
  PK: '586',
  PL: '616',
  PT: '620',
  RO: '642',
  RU: '643',
  RW: '646',
  SC: '690',
  SE: '752',
  SG: '702',
  SN: '686',
  SY: '760',
  TG: '768',
  TH: '764',
  TR: '792',
  TW: '158',
  US: '840',
  UZ: '860',
  VE: '862',
  VN: '704',
  ZA: '710',
  ZM: '894',
};

/** [longitude, latitude] for places too small to have a shape in the atlas. */
const SMALL = { HK: [114.17, 22.32], MU: [57.55, -20.35], SC: [55.45, -4.62], SG: [103.82, 1.35] };

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const atlas = read('../node_modules/world-atlas/countries-110m.json');
const run = read('../src/data/run.json');

const shapes = feature(atlas, atlas.objects.countries).features.filter((f) => f.id !== '010');
const land = { type: 'FeatureCollection', features: shapes };
const projection = geoEqualEarth().fitWidth(WIDTH, land);
const height = Math.ceil(Math.max(...[-80, 0, 180].map((lon) => projection([lon, -56])[1])));

const boxes = shapes.map((f) => ({ f, box: geoBounds(f) }));
const isLand = ([lon, lat]) =>
  boxes.some(({ f, box: [[w, s], [e, n]] }) => {
    if (lat < s || lat > n) return false;
    if (w <= e ? lon < w || lon > e : lon < w && lon > e) return false;
    return geoContains(f, [lon, lat]);
  });

let path = '';
let dots = 0;
for (let row = 0; row * PITCH * 0.87 < height; row++) {
  const y = row * PITCH * 0.87;
  for (let x = row % 2 ? PITCH / 2 : 0; x < WIDTH; x += PITCH) {
    const at = projection.invert([x, y]);
    if (!at) continue;
    // Points outside the globe's outline wrap around to the far side: skip them.
    const [bx, by] = projection(at);
    if (Math.hypot(bx - x, by - y) > 1 || !isLand(at)) continue;
    path += `M${+x.toFixed(1)} ${+y.toFixed(1)}h0`;
    dots++;
  }
}

/** Center of a country's largest landmass, so overseas areas do not shift it. */
function center(code) {
  if (SMALL[code]) return SMALL[code];
  const shape = shapes.find((f) => f.id === NUMERIC[code]);
  if (!shape) throw new Error(`No map shape for ${code}`);
  if (shape.geometry.type === 'Polygon') return geoCentroid(shape);
  const parts = shape.geometry.coordinates.map((coordinates) => ({ type: 'Polygon', coordinates }));
  return geoCentroid(parts.sort((a, b) => geoArea(b) - geoArea(a))[0]);
}

const lonlat = Object.fromEntries(
  run.countries.map(({ code }) => [code, center(code).map((n) => +n.toFixed(2))]),
);
const centers = Object.fromEntries(
  run.countries.map(({ code }) => [code, projection(center(code)).map((n) => +n.toFixed(1))]),
);
writeFileSync(
  new URL('../src/data/map.json', import.meta.url),
  `${JSON.stringify({ width: WIDTH, height, land: path, centers, lonlat })}\n`,
);
console.log(`${dots} dots, ${Object.keys(centers).length} centers, height ${height}`);
