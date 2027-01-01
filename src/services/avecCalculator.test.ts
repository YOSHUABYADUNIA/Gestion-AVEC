import { describe, expect, it } from 'vitest';
import type { Avec, Member, Project, Transaction } from '../types';
import { calculateAvecMetrics, getCreditStatus } from './avecCalculator';

const avec: Avec = {
  id: 'a1',
  name: 'AVEC Test',
  currency: 'USD',
  createdAt: '2024-01-01T00:00:00.000Z',
  interestMode: 'origination',
};

const member: Member = {
  id: 'm1',
  avecId: 'a1',
  uniqueId: 'M-001',
  fullName: 'Aline Test',
  joinDate: '2024-01-01',
  phone: '0700000000',
  address: 'Bujumbura',
  role: 'Membre',
  initialSavings: 1000,
  initialAdminFee: 200,
  createdAt: '2024-01-01T00:00:00.000Z',
};

function transaction(partial: Partial<Transaction> & Pick<Transaction, 'id' | 'type' | 'amount' | 'date'>): Transaction {
  return {
    avecId: 'a1',
    memberId: 'm1',
    createdAt: '2024-01-01T00:00:00.000Z',
    ...partial,
  };
}

function project(partial: Partial<Project> & Pick<Project, 'id' | 'budget'>): Project {
  return {
    avecId: 'a1',
    name: 'Projet test',
    nature: 'Commerce',
    memberIds: ['m1'],
    deadline: '2024-12-31',
    status: 'En cours',
    createdAt: '2024-01-01T00:00:00.000Z',
    ...partial,
  };
}

describe('calculateAvecMetrics', () => {
  it('calcule les cotisations initiales et isole les autres AVEC', () => {
    const otherMember = { ...member, id: 'm2', avecId: 'a2', initialSavings: 9999 };
    const otherTransaction = transaction({ id: 't2', avecId: 'a2', type: 'savings', amount: 5000, date: '2024-01-02' });
    const metrics = calculateAvecMetrics(avec, [member, otherMember], [otherTransaction], []);

    expect(metrics.memberCount).toBe(1);
    expect(metrics.totalSavings).toBe(1000);
    expect(metrics.totalAdminFees).toBe(200);
    expect(metrics.totalInterestAvailable).toBe(0);
  });

  it('applique les épargnes, frais, dépenses, pénalités et projets', () => {
    const transactions = [
      transaction({ id: 't1', type: 'savings', amount: 500, date: '2024-01-02', direction: 'deposit' }),
      transaction({ id: 't2', type: 'savings', amount: 100, date: '2024-01-03', direction: 'withdrawal' }),
      transaction({ id: 't3', type: 'admin_fee', amount: 50, date: '2024-01-04' }),
      transaction({ id: 't4', type: 'expense', amount: 80, date: '2024-01-05', memberId: undefined }),
      transaction({ id: 't5', type: 'penalty', amount: 30, date: '2024-01-06', penaltyType: 'Retard' }),
      transaction({ id: 't6', type: 'penalty', amount: 100, date: '2024-01-07', penaltyType: 'Ponctualité' }),
    ];
    const metrics = calculateAvecMetrics(avec, [member], transactions, [project({ id: 'p1', budget: 10 })]);

    expect(metrics.totalSavings).toBe(1400);
    expect(metrics.totalAdminFees).toBe(170);
    expect(metrics.totalInterestAccrued).toBe(30);
    expect(metrics.totalProjectBudget).toBe(10);
    expect(metrics.totalInterestAvailable).toBe(20);
    expect(metrics.memberBalances.m1.penalties).toBe(30);
  });

  it('comptabilise les intérêts à l’octroi et reverse le principal remboursé aux épargnes', () => {
    const credit = transaction({
      id: 'c1',
      type: 'credit',
      amount: 400,
      date: '2024-01-10',
      dueDate: '2024-02-10',
      interestRate: 10,
      interestAmount: 40,
    });
    const firstRepayment = transaction({ id: 'r1', type: 'repayment', amount: 220, date: '2024-01-20', creditId: 'c1' });
    const metrics = calculateAvecMetrics(avec, [member], [credit, firstRepayment], []);

    expect(metrics.totalSavings).toBe(800);
    expect(metrics.totalInterestAccrued).toBe(40);
    expect(metrics.totalInterestAvailable).toBe(40);
    expect(metrics.activeCredits).toHaveLength(1);
    expect(metrics.activeCredits[0].outstanding).toBe(220);
    expect(metrics.memberBalances.m1.savings).toBe(800);
  });

  it('comptabilise les intérêts au remboursement lorsque le mode est repayment', () => {
    const repaymentAvec = { ...avec, interestMode: 'repayment' as const };
    const credit = transaction({
      id: 'c1',
      type: 'credit',
      amount: 400,
      date: '2024-01-10',
      dueDate: '2024-02-10',
      interestRate: 10,
      interestAmount: 40,
    });
    const repayments = [
      transaction({ id: 'r1', type: 'repayment', amount: 220, date: '2024-01-20', creditId: 'c1' }),
      transaction({ id: 'r2', type: 'repayment', amount: 220, date: '2024-02-01', creditId: 'c1' }),
    ];
    const beforeRepayment = calculateAvecMetrics(repaymentAvec, [member], [credit], []);
    const afterFirst = calculateAvecMetrics(repaymentAvec, [member], [credit, repayments[0]], []);
    const afterFull = calculateAvecMetrics(repaymentAvec, [member], [credit, ...repayments], []);

    expect(beforeRepayment.totalInterestAvailable).toBe(0);
    expect(afterFirst.totalInterestAvailable).toBe(20);
    expect(afterFirst.totalSavings).toBe(800);
    expect(afterFull.totalInterestAvailable).toBe(40);
    expect(afterFull.totalSavings).toBe(1000);
    expect(afterFull.activeCredits).toHaveLength(0);
  });

  it('signale les crédits en retard uniquement tant qu’ils sont impayés', () => {
    const credit = transaction({
      id: 'c1',
      type: 'credit',
      amount: 100,
      date: '2024-01-01',
      dueDate: '2024-01-15',
      interestRate: 0,
    });
    const today = new Date('2024-02-01T00:00:00.000Z');
    const late = getCreditStatus(credit, [], avec.interestMode, today);
    const paid = getCreditStatus(credit, [transaction({ id: 'r1', type: 'repayment', amount: 100, date: '2024-01-20', creditId: 'c1' })], avec.interestMode, today);

    expect(late.late).toBe(true);
    expect(late.outstanding).toBe(100);
    expect(paid.late).toBe(false);
    expect(paid.outstanding).toBe(0);
  });

  it('alerte en cas de dépassement du budget des projets', () => {
    const metrics = calculateAvecMetrics(avec, [member], [], [project({ id: 'p1', budget: 50 })]);

    expect(metrics.totalInterestAvailable).toBe(-50);
    expect(metrics.alerts.some((alert) => alert.includes('projets'))).toBe(true);
  });
});
