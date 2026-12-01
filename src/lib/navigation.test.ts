import { describe, expect, it } from 'vitest';
import {
  canAccessSupportWorkspace,
  FARMER_NAV_ITEMS,
  SUPPORT_NAV_ITEMS,
} from './navigation';

describe('navigation & workspace role boundaries', () => {
  it('never includes support routes in farmer navigation', () => {
    const farmerHrefs = FARMER_NAV_ITEMS.map((item) => item.href);
    for (const href of farmerHrefs) {
      expect(href.startsWith('/support')).toBe(false);
    }
  });

  it('keeps all support routes under /support and blocks farmer role', () => {
    for (const item of SUPPORT_NAV_ITEMS) {
      expect(item.href.startsWith('/support')).toBe(true);
    }
    expect(canAccessSupportWorkspace('farmer')).toBe(false);
    expect(canAccessSupportWorkspace('expert')).toBe(true);
    expect(canAccessSupportWorkspace('admin')).toBe(true);
  });
});
