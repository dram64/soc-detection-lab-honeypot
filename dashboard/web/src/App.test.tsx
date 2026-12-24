import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
afterEach(() => vi.useRealTimers());

describe('page', () => {
  it('shows the headline totals and every section', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('14 days. 36,440 attacks.');
    expect(screen.getByText('231,930')).toBeInTheDocument();
    expect(screen.getAllByRole('region')).toHaveLength(7);
  });

  it('gives every menu link a section to land on', () => {
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Sections' });
    for (const link of within(nav).getAllByRole('link')) {
      expect(document.querySelector(link.getAttribute('href')!)).not.toBeNull();
    }
  });

  it('switches and remembers the theme', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Dark theme' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
  });
});

describe('opening graphic', () => {
  it('falls back to a finished chart without WebGL', async () => {
    render(<App />);
    expect(screen.getByRole('img', { name: /night side of Earth/ })).toBeInTheDocument();
    expect(await screen.findByTestId('plain-chart')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Pause|Play again)$/ })).toBeNull();
  });

  it('reads out the time and the story as the slider moves', async () => {
    render(<App />);
    await screen.findByTestId('plain-chart');
    fireEvent.change(screen.getByRole('slider'), { target: { value: '222' } });
    expect(screen.getByText('May 15, 06:00')).toBeInTheDocument();
    expect(screen.getByText(/^Two computers test root passwords/)).toBeInTheDocument();
  });

  it('plays, pauses and names countries when the 3D scene loads', async () => {
    const draw = vi.fn((hour: number) =>
      hour ? [{ code: 'UZ', x: 10, y: 10, flip: hour > 200 }] : [],
    );
    vi.doMock('./globe/scene', () => ({
      createScene: async () => ({ layout: vi.fn(), draw, dispose: vi.fn() }),
    }));
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const { unmount } = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Pause' }));
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    const before = draw.mock.calls.length;
    fireEvent.click(screen.getAllByRole('button', { name: 'See it on the globe' })[0]!);
    await waitFor(() => expect(draw.mock.calls.length).toBeGreaterThan(before + 2));
    expect(screen.getByText(/^May 14, 1[89]:00/)).toBeInTheDocument();
    unmount();
    vi.unstubAllGlobals();
    vi.doUnmock('./globe/scene');
  });
});

describe('findings', () => {
  it('explains each of the five groups with its numbers', () => {
    render(<App />);
    const redtail = screen.getByRole('article', {
      name: 'The smallest group was the most dangerous',
    });
    expect(within(redtail).getByText('226')).toBeInTheDocument();
    expect(within(redtail).getByRole('link')).toHaveAttribute(
      'href',
      expect.stringContaining('03-crypto-mining'),
    );
    expect(screen.getAllByRole('article')).toHaveLength(5);
  });
});

describe('session replay', () => {
  it('shows the whole session first, then plays it back', () => {
    vi.useFakeTimers();
    render(<App />);
    const log = screen.getByTestId('replay-log');
    expect(within(log).getAllByRole('listitem')).toHaveLength(7);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(within(log).queryAllByRole('listitem')).toHaveLength(0);
    for (let i = 0; i < 10; i++) act(() => void vi.advanceTimersByTime(1200));
    expect(within(log).getAllByRole('listitem')).toHaveLength(7);
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });

  it('never shows the password the botnet set', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Full takeover' }));
    expect(screen.getByTestId('replay-log')).toHaveTextContent('root:<redacted>');
  });
});

describe('origins', () => {
  it('re-ranks countries when the measure changes', () => {
    render(<App />);
    const first = () => screen.getByRole('list', { name: /^Top countries/ }).firstChild;
    expect(first()).toHaveTextContent('Uzbekistan');
    fireEvent.click(screen.getByRole('button', { name: 'Source IPs' }));
    expect(first()).toHaveTextContent('United States');
  });

  it('resizes the bubbles too', () => {
    render(<App />);
    const radius = () => Number(screen.getByTestId('bubble-US').getAttribute('r'));
    const before = radius();
    fireEvent.click(screen.getByRole('button', { name: 'Source IPs' }));
    expect(radius()).toBeGreaterThan(before);
  });
});
