import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Avec, BackupData, Member, Project, Transaction } from '../types';

interface GestionAvecDB extends DBSchema {
  avecs: { key: string; value: Avec };
  members: { key: string; value: Member; indexes: { 'by-avec': string } };
  transactions: {
    key: string;
    value: Transaction;
    indexes: { 'by-avec': string; 'by-credit': string };
  };
  projects: { key: string; value: Project; indexes: { 'by-avec': string } };
}

const DB_NAME = 'gestion-avec';
const DB_VERSION = 1;
let dbPromise: Promise<IDBPDatabase<GestionAvecDB>> | undefined;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<GestionAvecDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        db.createObjectStore('avecs', { keyPath: 'id' });
        const members = db.createObjectStore('members', { keyPath: 'id' });
        members.createIndex('by-avec', 'avecId');
        const transactions = db.createObjectStore('transactions', { keyPath: 'id' });
        transactions.createIndex('by-avec', 'avecId');
        transactions.createIndex('by-credit', 'creditId');
        const projects = db.createObjectStore('projects', { keyPath: 'id' });
        projects.createIndex('by-avec', 'avecId');
      },
    });
  }
  return dbPromise;
}

export async function getBackupData(): Promise<BackupData> {
  const db = await getDB();
  const [avecs, members, transactions, projects] = await Promise.all([
    db.getAll('avecs'),
    db.getAll('members'),
    db.getAll('transactions'),
    db.getAll('projects'),
  ]);
  return {
    app: 'gestion-avec',
    version: 1,
    exportedAt: new Date().toISOString(),
    avecs,
    members,
    transactions,
    projects,
  };
}

export async function saveAvec(avec: Avec) {
  await (await getDB()).put('avecs', avec);
}

export async function saveMember(member: Member) {
  await (await getDB()).put('members', member);
}

export async function saveTransaction(transaction: Transaction) {
  await (await getDB()).put('transactions', transaction);
}

export async function saveProject(project: Project) {
  await (await getDB()).put('projects', project);
}

export async function updateAvec(avec: Avec) {
  await saveAvec(avec);
}

export async function replaceBackupData(data: BackupData) {
  const db = await getDB();
  const tx = db.transaction(['avecs', 'members', 'transactions', 'projects'], 'readwrite');
  await Promise.all([
    tx.objectStore('avecs').clear(),
    tx.objectStore('members').clear(),
    tx.objectStore('transactions').clear(),
    tx.objectStore('projects').clear(),
  ]);
  for (const item of data.avecs) await tx.objectStore('avecs').put(item);
  for (const item of data.members) await tx.objectStore('members').put(item);
  for (const item of data.transactions) await tx.objectStore('transactions').put(item);
  for (const item of data.projects) await tx.objectStore('projects').put(item);
  await tx.done;
}

export async function clearBackupData() {
  const db = await getDB();
  const tx = db.transaction(['avecs', 'members', 'transactions', 'projects'], 'readwrite');
  await Promise.all([
    tx.objectStore('avecs').clear(),
    tx.objectStore('members').clear(),
    tx.objectStore('transactions').clear(),
    tx.objectStore('projects').clear(),
  ]);
  await tx.done;
}

export function getActiveAvecId(): string | null {
  return localStorage.getItem('gestion-avec.activeAvecId');
}

export function setActiveAvecId(id: string | null) {
  if (id) localStorage.setItem('gestion-avec.activeAvecId', id);
  else localStorage.removeItem('gestion-avec.activeAvecId');
}
