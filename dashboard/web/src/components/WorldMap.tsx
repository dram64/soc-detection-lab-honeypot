import { useState } from 'react';
import { ComposableMap, Geographies, Geography, Marker } from 'react-simple-maps';
import topology from 'world-atlas/countries-110m.json';
import { run } from '../data/run';
import { DOTS, NUMERIC } from '../lib/country-codes';
import { num } from '../lib/format';
import type { Measure } from './Origins';

const byNumeric = new Map(run.countries.map((c) => [NUMERIC[c.code], c]));

export default function WorldMap({ measure }: { measure: Measure }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(...run.countries.map((c) => c[measure]));
  // One hue. Square root keeps small countries visible next to one huge value.
  const strength = (n: number) => 0.15 + 0.85 * Math.sqrt(n / max);
  const unit = measure === 'ips' ? 'source IPs' : 'sessions';

  return (
    <div>
      <ComposableMap
        projection="geoEqualEarth"
        projectionConfig={{ scale: 165, center: [8, 12] }}
        width={860}
        height={410}
        role="img"
        aria-label={`World map of ${unit} by country. The ranked list has the top values.`}
        style={{ width: '100%', height: 'auto' }}
      >
        <Geographies geography={topology}>
          {({ geographies }: { geographies: { rsmKey: string; id?: string }[] }) =>
            geographies
              .filter((g) => g.id !== '010') // Antarctica
              .map((g) => {
                const c = byNumeric.get(String(g.id).padStart(3, '0'));
                const style = {
                  outline: 'none',
                  fill: c ? 'var(--mark)' : 'var(--land)',
                  fillOpacity: c ? strength(c[measure]) : 1,
                };
                return (
                  <Geography
                    key={g.rsmKey}
                    geography={g}
                    tabIndex={-1}
                    stroke="var(--page)"
                    strokeWidth={0.6}
                    onMouseEnter={() =>
                      setHover(
                        c ? `${c.name}: ${num(c.sessions)} sessions, ${num(c.ips)} IPs` : null,
                      )
                    }
                    onMouseLeave={() => setHover(null)}
                    style={{ default: style, hover: style, pressed: style }}
                  />
                );
              })
          }
        </Geographies>
        {run.countries.map((c) => {
          const at = DOTS[c.code];
          return at ? (
            <Marker
              key={c.code}
              coordinates={at}
              onMouseEnter={() =>
                setHover(`${c.name}: ${num(c.sessions)} sessions, ${num(c.ips)} IPs`)
              }
              onMouseLeave={() => setHover(null)}
            >
              <circle
                data-testid={`dot-${c.code}`}
                r={5}
                fill="var(--mark)"
                fillOpacity={strength(c[measure])}
                stroke="var(--mark)"
              />
            </Marker>
          ) : null;
        })}
      </ComposableMap>
      <p aria-live="polite" className="mt-2 min-h-[1.5rem] text-sm text-muted">
        {hover ?? `Stronger blue means more ${unit}. Dots are places too small to draw.`}
      </p>
    </div>
  );
}
