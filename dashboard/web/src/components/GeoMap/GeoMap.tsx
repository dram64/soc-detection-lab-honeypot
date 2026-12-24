
import { scaleLinear } from 'd3-scale';
import { useState } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
} from 'react-simple-maps';
import countriesTopo from 'world-atlas/countries-110m.json';
import { alpha2ToName, alpha2ToNumeric, NUMERIC_TO_ALPHA2 } from '../../lib/country-codes';
import { formatEventCount } from '../../lib/format';
import { Card } from '../ui/Card';
import { MARKER_COORDINATES, RUN_COUNTRIES, RUN_COUNTRY_TOTAL } from './GeoMap.data';

interface GeographyFeature {
  rsmKey: string;
  id?: string | number;
  properties?: { name?: string };
}

const COLOR_LOW = '#0f3a3a'; // teal at low saturation
const COLOR_HIGH = '#5eead4'; // teal at high saturation
const COLOR_NO_DATA = '#1f2933'; // neutral bg-border tone
const STROKE = '#0b0f14'; // page background, draws subtle borders

const MAX_COUNT = Math.max(...RUN_COUNTRIES.map((c) => c.count));
const colorScale = scaleLinear<string>().domain([0, MAX_COUNT]).range([COLOR_LOW, COLOR_HIGH]);

// ISO numeric id (the atlas's key) -> connection count.
const COUNT_BY_NUMERIC = new Map(
  RUN_COUNTRIES.map((c) => [alpha2ToNumeric(c.value), c.count] as const),
);

function GeoMapContent() {
  const [hover, setHover] = useState<{ name: string; count: number } | null>(null);

  const headerNote = (
    <span className="font-mono text-xs text-fg-subtle">
      Top {RUN_COUNTRIES.length} of {RUN_COUNTRY_TOTAL} countries · by connections
    </span>
  );

  return (
    <Card title="Attack origins" rightSlot={headerNote}>
      <div className="relative h-[420px] w-full">
        <ComposableMap
          projection="geoEqualEarth"
          projectionConfig={{ scale: 160 }}
          style={{ width: '100%', height: '100%' }}
        >
          <Geographies geography={countriesTopo}>
            {({ geographies }: { geographies: GeographyFeature[] }) =>
              geographies.map((geo) => {
                const numeric = String(geo.id ?? '').padStart(3, '0');
                const count = COUNT_BY_NUMERIC.get(numeric);
                const fill = count !== undefined ? colorScale(count) : COLOR_NO_DATA;
                const alpha = NUMERIC_TO_ALPHA2[numeric];
                const name = alpha ? alpha2ToName(alpha) : (geo.properties?.name ?? 'Unknown');
                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill={fill}
                    stroke={STROKE}
                    strokeWidth={0.4}
                    onMouseEnter={() => setHover({ name, count: count ?? 0 })}
                    onMouseLeave={() => setHover(null)}
                    style={{
                      default: { outline: 'none' },
                      hover: { outline: 'none', fill: COLOR_HIGH },
                      pressed: { outline: 'none' },
                    }}
                  />
                );
              })
            }
          </Geographies>
          {RUN_COUNTRIES.map(({ value, count }) => {
            const coordinates = MARKER_COORDINATES[value];
            if (!coordinates) return null;
            const name = alpha2ToName(value);
            return (
              <Marker
                key={value}
                coordinates={coordinates}
                onMouseEnter={() => setHover({ name, count })}
                onMouseLeave={() => setHover(null)}
              >
                <circle
                  r={4}
                  fill={colorScale(count)}
                  stroke={COLOR_HIGH}
                  strokeWidth={1}
                  data-testid={`marker-${value}`}
                />
              </Marker>
            );
          })}
        </ComposableMap>
        {hover ? (
          <div
            role="tooltip"
            className="pointer-events-none absolute left-4 top-4 rounded-md border border-bg-border bg-bg/95 px-3 py-2 text-xs shadow-lg"
          >
            <div className="font-medium text-fg">{hover.name}</div>
            <div className="font-mono text-fg-muted">
              {hover.count > 0 ? `${formatEventCount(hover.count)} connections` : `outside the top ${RUN_COUNTRIES.length}`}
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  );
}

// Default export so the lazy wrapper can `import('./GeoMap')`.
export default GeoMapContent;
export { GeoMapContent as GeoMap };
