import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import WorldMap from './components/WorldMap';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
afterEach(() => vi.useRealTimers());

describe('page', () => {
  it('shows the headline totals and every section', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Five groups');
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

describe('attackers', () => {
  it('updates the profile when a group is chosen', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Cryptominer crew' }));
    const profile = screen.getByTestId('group-profile');
    expect(within(profile).getByText('226')).toBeInTheDocument();
    expect(within(profile).getByRole('link')).toHaveAttribute(
      'href',
      expect.stringContaining('03-crypto-mining'),
    );
  });

  it('reads out a day on focus', () => {
    render(<App />);
    fireEvent.focus(screen.getByRole('button', { name: 'May 15: 64,997 events' }));
    expect(screen.getByText(/47,461 from Credential checkers/)).toBeInTheDocument();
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

  it('draws a dot for places without a map shape', () => {
    render(<WorldMap measure="ips" />);
    for (const code of ['HK', 'MU', 'SC', 'SG']) {
      expect(screen.getByTestId(`dot-${code}`)).toBeInTheDocument();
    }
  });
});
