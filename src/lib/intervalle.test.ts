import { describe, it, expect } from 'vitest';
import { intervalle } from './intervalle';

describe('intervalle', () => {
  it('affiche une seule valeur quand min = max', () => {
    expect(intervalle({ min: 120, max: 120 })).toBe('120');
  });
  it('affiche une plage sinon', () => {
    expect(intervalle({ min: 30, max: 45 })).toBe('30–45');
  });
});
