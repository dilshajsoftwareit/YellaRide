import { afterEach, expect, it, vi } from 'vitest';
import { handleTileLog } from './tileLog';

const event = {
  level: 'error',
  tag: 'Mbgl',
  message: '{RenderThread 23}[Style]: Failed to load tile 12/2995/1844=>12 for source osm: timeout',
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('reports an OSM timeout once per 30 seconds across tiles', () => {
  vi.useFakeTimers();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(handleTileLog(event)).toBe(true);
  expect(handleTileLog({ ...event, message: event.message.replace('1844', '1845') })).toBe(true);
  expect(warn).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(30_000);
  expect(handleTileLog(event)).toBe(true);
  expect(warn).toHaveBeenCalledTimes(2);
});

it('passes other sources, HTTP failures and style errors to MapLibre', () => {
  for (const message of [
    event.message.replace('osm', 'traffic'),
    event.message.replace('timeout', 'HTTP 403'),
    'Failed to load style: timeout',
  ]) {
    expect(handleTileLog({ ...event, message })).toBe(false);
  }
});
