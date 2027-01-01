import { describe, expect, it } from 'vitest';
import { parseBackup } from './backup';

const validBackup = {
  app: 'gestion-avec',
  version: 1,
  exportedAt: '2024-01-01T00:00:00.000Z',
  avecs: [],
  members: [],
  transactions: [],
  projects: [],
};

describe('parseBackup', () => {
  it('accepte une sauvegarde Gestion AVEC valide', () => {
    expect(parseBackup(JSON.stringify(validBackup)).version).toBe(1);
  });

  it('rejette un format inconnu', () => {
    expect(() => parseBackup(JSON.stringify({ ...validBackup, app: 'autre' }))).toThrow('sauvegarde');
  });

  it('rejette une sauvegarde incomplète', () => {
    expect(() => parseBackup(JSON.stringify({ ...validBackup, members: undefined }))).toThrow('membres');
  });
});
