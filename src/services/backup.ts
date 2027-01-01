import type { BackupData } from '../types';

export function parseBackup(text: string): BackupData {
  const data = JSON.parse(text) as BackupData;
  if (data.app !== 'gestion-avec' || data.version !== 1) {
    throw new Error('Ce fichier ne correspond pas à une sauvegarde Gestion AVEC valide.');
  }
  const labels = { avecs: 'associations', members: 'membres', transactions: 'opérations', projects: 'projets' };
  for (const key of ['avecs', 'members', 'transactions', 'projects'] as const) {
    if (!Array.isArray(data[key])) throw new Error(`La sauvegarde est invalide : ${labels[key]} manquant.`);
  }
  return data;
}

export function downloadBackup(data: BackupData) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `gestion-avec-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
