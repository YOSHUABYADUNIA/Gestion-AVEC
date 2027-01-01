import { describe, expect, it } from 'vitest';
import type { BackupData, Member, Transaction } from '../types';
import { withoutAvec, withoutMember, withoutTransaction } from './dataMutations';

const member: Member = {
  id: 'm1',
  avecId: 'a1',
  uniqueId: 'M1',
  fullName: 'Membre un',
  joinDate: '2024-01-01',
  phone: '',
  address: '',
  role: 'Membre',
  initialSavings: 100,
  initialAdminFee: 20,
  createdAt: '2024-01-01T00:00:00.000Z',
};

const otherMember: Member = { ...member, id: 'm2', uniqueId: 'M2', fullName: 'Membre deux' };

function transaction(partial: Partial<Transaction> & Pick<Transaction, 'id' | 'type' | 'amount' | 'date'>): Transaction {
  return { avecId: 'a1', memberId: 'm1', createdAt: '2024-01-01T00:00:00.000Z', ...partial };
}

function data(): BackupData {
  return {
    app: 'gestion-avec',
    version: 1,
    exportedAt: '2024-01-01T00:00:00.000Z',
    avecs: [
      { id: 'a1', name: 'AVEC un', currency: 'BIF', createdAt: '2024-01-01', interestMode: 'origination' },
      { id: 'a2', name: 'AVEC deux', currency: 'USD', createdAt: '2024-01-01', interestMode: 'origination' },
    ],
    members: [member, otherMember, { ...otherMember, id: 'm3', avecId: 'a2' }],
    transactions: [
      transaction({ id: 'c1', type: 'credit', amount: 100, date: '2024-01-02' }),
      transaction({ id: 'r1', type: 'repayment', amount: 40, date: '2024-01-03', creditId: 'c1' }),
      transaction({ id: 's1', type: 'savings', amount: 20, date: '2024-01-04', memberId: 'm2' }),
      transaction({ id: 'x1', avecId: 'a2', type: 'savings', amount: 50, date: '2024-01-04', memberId: 'm3' }),
    ],
    projects: [
      { id: 'p1', avecId: 'a1', name: 'Projet', nature: 'Test', budget: 10, memberIds: ['m1', 'm2'], deadline: '2024-12-31', status: 'En cours', createdAt: '2024-01-01' },
      { id: 'p2', avecId: 'a2', name: 'Autre', nature: 'Test', budget: 10, memberIds: ['m3'], deadline: '2024-12-31', status: 'En cours', createdAt: '2024-01-01' },
    ],
  };
}

describe('dataMutations', () => {
  it('supprime une AVEC et uniquement ses dépendances', () => {
    const result = withoutAvec(data(), 'a1');
    expect(result.avecs.map((item) => item.id)).toEqual(['a2']);
    expect(result.members.map((item) => item.id)).toEqual(['m3']);
    expect(result.transactions.map((item) => item.id)).toEqual(['x1']);
    expect(result.projects.map((item) => item.id)).toEqual(['p2']);
  });

  it('supprime un membre, ses opérations et ses participations aux projets', () => {
    const result = withoutMember(data(), 'm1');
    expect(result.members.map((item) => item.id)).toEqual(['m2', 'm3']);
    expect(result.transactions.map((item) => item.id)).toEqual(['s1', 'x1']);
    expect(result.projects[0].memberIds).toEqual(['m2']);
  });

  it('supprime les remboursements liés lors de la suppression d’un crédit', () => {
    const result = withoutTransaction(data(), 'c1');
    expect(result.transactions.map((item) => item.id)).toEqual(['s1', 'x1']);
  });
});
