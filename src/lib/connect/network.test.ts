import { describe, expect, it } from 'vitest';
import { appProblem, km, regionUnlock, safeLink, sortChurches, spotCheck, type Church, type OrgApp } from './network';

describe('Needs region unlock (CON-030)', () => {
  const orgs = [
    { cc: 'ZA', region: 'Gauteng', status: 'active' as const }, { cc: 'ZA', region: 'gauteng ', status: 'active' as const },
    { cc: 'ZA', region: 'Gauteng', status: 'suspended' as const }, { cc: 'ZA', region: 'KwaZulu-Natal', status: 'active' as const },
  ];
  it('counts only active partners in the same region', () => {
    expect(regionUnlock(orgs, 'ZA', 'Gauteng', 3)).toEqual({ active: 2, min: 3, open: false, missing: 1 });
    expect(regionUnlock(orgs, 'ZA', 'Gauteng', 2).open).toBe(true);
  });
  it('uses the whole country when no region is given, and stays shut with no country', () => {
    expect(regionUnlock(orgs, 'ZA', '', 3).active).toBe(3);
    expect(regionUnlock(orgs, '', '', 0).open).toBe(false);
  });
});

describe('partner applications (CON-020)', () => {
  const ok: OrgApp = { name: 'Hope Kitchen', kind: 'npo', cc: 'ZA', region: '', city: '', regNo: '123-456 NPO', pbo: '', website: '', email: 'a@b.org', refs: 'Pastor James, Grace Church', founding: true };
  it('needs a name, country, email, registration and a reference', () => {
    expect(appProblem(ok)).toBe('');
    expect(appProblem({ ...ok, regNo: '' })).toMatch(/registration/);
    expect(appProblem({ ...ok, kind: 'church', regNo: '' })).toBe('');
    expect(appProblem({ ...ok, email: 'nope' })).toMatch(/email/);
    expect(appProblem({ ...ok, refs: 'me' })).toMatch(/reference/);
  });
  it('spot-checks a random active partner, not the last one', () => {
    const list = [{ uid: 'a', status: 'active' }, { uid: 'b', status: 'active' }, { uid: 'c', status: 'suspended' }];
    expect(spotCheck(list, 'a', () => 0)?.uid).toBe('b');
    expect(spotCheck([{ uid: 'c', status: 'suspended' }])).toBeNull();
  });
});

describe('Church Finder (CON-051)', () => {
  const c = (id: string, name: string, lat?: number, lng?: number): Church => ({ id, name, denom: '', address: '', cc: 'ZA', city: '', times: '', stream: '', lat, lng, admin: 'x', verified: true });
  const joburg = { lat: -26.2041, lng: 28.0473 };
  it('sorts A to Z, or nearest first with unpinned churches last', () => {
    const list = [c('1', 'Zion', -33.92, 18.42), c('2', 'Antioch'), c('3', 'Bethel', -26.1, 28.0)];
    expect(sortChurches(list, 'name').map((x) => x.name)).toEqual(['Antioch', 'Bethel', 'Zion']);
    expect(sortChurches(list, 'near', joburg).map((x) => x.name)).toEqual(['Bethel', 'Zion', 'Antioch']);
  });
  it('measures distance roughly right', () => expect(Math.round(km(joburg, { lat: -33.9249, lng: 18.4241 }))).toBeGreaterThan(1250));
  it('only allows web links', () => {
    expect(safeLink('https://youtube.com/@grace')).toBeTruthy();
    expect(safeLink('javascript:alert(1)')).toBe('');
  });
});
