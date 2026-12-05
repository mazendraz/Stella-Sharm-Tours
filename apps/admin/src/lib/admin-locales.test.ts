import { describe, expect, it } from 'vitest';
import {
  adminLocale,
  adminDirection,
  editingContentLocale,
} from './admin-locales';

describe('admin locale preferences', () => {
  it('uses Arabic for the interface without adding Arabic to editable core content', () => {
    expect(adminLocale('ar')).toBe('ar');
    expect(adminDirection('ar')).toBe('rtl');
    expect(editingContentLocale('ar')).toBe('en');
  });

  it('keeps existing locale preferences and rejects unrecognized cookies', () => {
    expect(adminLocale('it')).toBe('it');
    expect(adminDirection('it')).toBe('ltr');
    expect(editingContentLocale('it')).toBe('it');
    expect(adminLocale('x-invalid')).toBe('en');
  });
});
