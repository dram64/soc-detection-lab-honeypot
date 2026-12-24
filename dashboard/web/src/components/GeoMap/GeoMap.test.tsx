import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type * as WorldAtlas from 'world-atlas/countries-110m.json';
import { alpha2ToName, alpha2ToNumeric } from '../../lib/country-codes';
import { MARKER_COORDINATES, RUN_COUNTRIES } from './GeoMap.data';

// world-atlas TopoJSON is loaded as JSON; mock to a tiny synthetic shape so
// the test doesn't depend on the actual file's contents.
vi.mock('world-atlas/countries-110m.json', () => ({
  default: {
    type: 'Topology',
    objects: { countries: { type: 'GeometryCollection', geometries: [] } },
  },
}));

// react-simple-maps renders SVG paths for every country, which jsdom doesn't
// lay out — stub the topojson-reading parts to empty geographies.
vi.mock('react-simple-maps', () => ({
  ComposableMap: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="composable-map">{children}</div>
  ),
  Geographies: ({ children }: { children: (p: { geographies: never[] }) => React.ReactNode }) =>
    children({ geographies: [] }),
  Geography: () => null,
  Marker: ({ children }: { children: React.ReactNode }) => <g>{children}</g>,
}));

import GeoMap from './GeoMap';

// Static final-run data; assert title + map container render.
describe('GeoMap', () => {
  it('renders the title and map container with the static run data', () => {
    render(<GeoMap />);
    expect(screen.getByText('Attack origins')).toBeInTheDocument();
    expect(screen.getByTestId('composable-map')).toBeInTheDocument();
    expect(screen.getByText('Top 20 of 83 countries · by connections')).toBeInTheDocument();
  });

  it('draws a dot for countries the atlas has no shape for', () => {
    render(<GeoMap />);
    for (const code of ['HK', 'MU', 'SG']) {
      expect(screen.getByTestId(`marker-${code}`)).toBeInTheDocument();
    }
  });

  // Uzbekistan (#2), Mauritius, Mongolia, Hong Kong and Singapore were once
  // silently missing from the map. Check every country against the real atlas.
  it('can draw and name every country in the run data', async () => {
    const atlas = await vi.importActual<typeof WorldAtlas>('world-atlas/countries-110m.json');
    const { geometries } = (
      atlas as unknown as { default: { objects: { countries: { geometries: { id?: string }[] } } } }
    ).default.objects.countries;
    const shapes = new Set(geometries.map((g) => String(g.id).padStart(3, '0')));
    const undrawable = RUN_COUNTRIES.filter(({ value }) => {
      const numeric = alpha2ToNumeric(value);
      return !((numeric && shapes.has(numeric)) || MARKER_COORDINATES[value]);
    });
    expect(undrawable).toEqual([]);
    expect(RUN_COUNTRIES.filter(({ value }) => alpha2ToName(value) === value)).toEqual([]);
  });
});
