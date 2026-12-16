import { describe, expect, it } from 'vitest';
import { dataOverride, memoryRequested, viewHookRequested, withLocalData } from './dataOrigin';

describe('memoryRequested', () => {
  it('requires an explicit opt-in on an exact loopback hostname', () => {
    for (const hostname of ['localhost', '127.0.0.1', '[::1]']) {
      expect(memoryRequested({ hostname, search: '?data=global&memory=1' })).toBe(true);
      for (const search of ['', '?data=global', '?memory', '?memory=0']) {
        expect(memoryRequested({ hostname, search })).toBe(false);
      }
    }
    for (const hostname of ['wander.traviscole.xyz', 'localhost.example.com', '192.168.1.1']) {
      expect(memoryRequested({ hostname, search: '?memory=1' })).toBe(false);
    }
  });
});

describe('viewHookRequested', () => {
  it('requires an explicit opt-in on an exact loopback hostname', () => {
    expect(viewHookRequested({ hostname: '127.0.0.1', search: '?data=global&hooks=1' })).toBe(true);
    expect(viewHookRequested({ hostname: 'localhost', search: '?hooks=0' })).toBe(false);
    expect(viewHookRequested({ hostname: 'wander.traviscole.xyz', search: '?hooks=1' })).toBe(
      false,
    );
  });
});

describe('dataOverride', () => {
  it('ignores ?data= on the public page', () => {
    const page = { hostname: 'wander.traviscole.xyz', search: '?data=http://127.0.0.1:8791' };
    expect(dataOverride(page)).toBeNull();
  });

  it('reads a named or given data server on a page served from this machine', () => {
    expect(dataOverride({ hostname: '127.0.0.1', search: '?data=fixture' })).toBe(
      'http://127.0.0.1:8791',
    );
    expect(dataOverride({ hostname: 'localhost', search: '?data=http://127.0.0.1:5211/' })).toBe(
      'http://127.0.0.1:5211',
    );
    expect(dataOverride({ hostname: '[::1]', search: '' })).toBeNull();
  });
});

it('keeps the local data server when entering or leaving the journal only on loopback', () => {
  const local = { hostname: 'localhost', search: '?data=global&hooks=1&at=suez' };
  const link = withLocalData('/energy/', local);
  expect(link).toBe('/energy/?data=http%3A%2F%2F127.0.0.1%3A8793');
  expect(withLocalData('/', { hostname: 'localhost', search: link.slice(link.indexOf('?')) })).toBe(
    '/?data=http%3A%2F%2F127.0.0.1%3A8793',
  );
  expect(withLocalData('/energy/', { ...local, hostname: 'wander.traviscole.xyz' })).toBe(
    '/energy/',
  );
});
