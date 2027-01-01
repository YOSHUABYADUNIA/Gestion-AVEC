import type {
  Avec,
  AvecMetrics,
  CreditStatus,
  Member,
  MemberBalance,
  Project,
  Transaction,
} from '../types';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function todayIso(today: Date): string {
  return today.toISOString().slice(0, 10);
}

export function getCreditInterest(credit: Transaction): number {
  if (typeof credit.interestAmount === 'number') return round2(credit.interestAmount);
  return round2(credit.amount * (credit.interestRate ?? 0) / 100);
}

export function getCreditStatus(
  credit: Transaction,
  repayments: Transaction[],
  interestMode: Avec['interestMode'],
  today = new Date(),
): CreditStatus {
  const interest = getCreditInterest(credit);
  const totalDue = round2(credit.amount + interest);
  const rawRepaid = round2(
    repayments
      .filter((item) => item.creditId === credit.id)
      .reduce((sum, item) => sum + item.amount, 0),
  );
  const repaid = Math.min(rawRepaid, totalDue);
  const interestShare = totalDue > 0 ? interest / totalDue : 0;
  const interestRepaid = round2(repaid * interestShare);
  const principalRepaid = round2(repaid - interestRepaid);
  const outstanding = round2(Math.max(0, totalDue - repaid));
  const dueDate = credit.dueDate ?? credit.date;
  return {
    credit,
    totalDue,
    repaid: rawRepaid,
    outstanding,
    principalRepaid,
    interestRepaid,
    interestRecognized: interestMode === 'origination' ? interest : interestRepaid,
    late: outstanding > 0 && dueDate < todayIso(today),
  };
}

export function calculateAvecMetrics(
  avec: Avec,
  allMembers: Member[],
  allTransactions: Transaction[],
  allProjects: Project[],
  today = new Date(),
): AvecMetrics {
  const members = allMembers.filter((member) => member.avecId === avec.id);
  const transactions = allTransactions.filter((transaction) => transaction.avecId === avec.id);
  const projects = allProjects.filter((project) => project.avecId === avec.id);
  const memberBalances: Record<string, MemberBalance> = {};

  for (const member of members) {
    memberBalances[member.id] = {
      savings: round2(member.initialSavings),
      adminFees: round2(member.initialAdminFee),
      penalties: 0,
      outstandingCredit: 0,
      totalDue: 0,
    };
  }

  let totalSavings = round2(members.reduce((sum, member) => sum + member.initialSavings, 0));
  let totalAdminFees = round2(members.reduce((sum, member) => sum + member.initialAdminFee, 0));
  let totalInterestAccrued = 0;

  for (const transaction of transactions) {
    const balance = transaction.memberId ? memberBalances[transaction.memberId] : undefined;
    if (transaction.type === 'savings') {
      const sign = transaction.direction === 'withdrawal' ? -1 : 1;
      totalSavings = round2(totalSavings + sign * transaction.amount);
      if (balance) balance.savings = round2(balance.savings + sign * transaction.amount);
    } else if (transaction.type === 'admin_fee') {
      totalAdminFees = round2(totalAdminFees + transaction.amount);
      if (balance) balance.adminFees = round2(balance.adminFees + transaction.amount);
    } else if (transaction.type === 'expense') {
      totalAdminFees = round2(totalAdminFees - transaction.amount);
    } else if (transaction.type === 'credit') {
      totalSavings = round2(totalSavings - transaction.amount);
      if (balance) balance.savings = round2(balance.savings - transaction.amount);
      if (avec.interestMode === 'origination') {
        totalInterestAccrued = round2(totalInterestAccrued + getCreditInterest(transaction));
      }
    } else if (transaction.type === 'penalty') {
      if (transaction.penaltyType !== 'Ponctualité') {
        totalInterestAccrued = round2(totalInterestAccrued + transaction.amount);
        if (balance) balance.penalties = round2(balance.penalties + transaction.amount);
      }
    }
  }

  const activeCredits: CreditStatus[] = [];
  for (const credit of transactions.filter((item) => item.type === 'credit')) {
    const status = getCreditStatus(credit, transactions, avec.interestMode, today);
    status.member = members.find((member) => member.id === credit.memberId);
    if (status.outstanding > 0) {
      activeCredits.push(status);
      if (status.member) {
        const balance = memberBalances[status.member.id];
        balance.outstandingCredit = round2(balance.outstandingCredit + status.outstanding);
      }
    }
    if (avec.interestMode === 'repayment') {
      totalInterestAccrued = round2(totalInterestAccrued + status.interestRepaid);
    }
    const balance = status.member ? memberBalances[status.member.id] : undefined;
    if (balance) {
      balance.savings = round2(balance.savings + status.principalRepaid);
      totalSavings = round2(totalSavings + status.principalRepaid);
    } else {
      totalSavings = round2(totalSavings + status.principalRepaid);
    }
  }

  for (const balance of Object.values(memberBalances)) {
    balance.totalDue = round2(balance.outstandingCredit + balance.penalties);
  }

  const totalProjectBudget = round2(projects.reduce((sum, project) => sum + project.budget, 0));
  const totalInterestAvailable = round2(totalInterestAccrued - totalProjectBudget);
  const alerts: string[] = [];
  if (totalSavings < 0) alerts.push('Le total des épargnes nettes est négatif.');
  if (totalAdminFees < 0) alerts.push('Les frais administratifs nets sont négatifs.');
  if (totalInterestAvailable < 0) alerts.push('Le budget des projets dépasse les intérêts disponibles.');
  for (const credit of transactions.filter((item) => item.type === 'credit')) {
    const status = getCreditStatus(credit, transactions, avec.interestMode, today);
    if (status.repaid > status.totalDue) {
      alerts.push(`Un remboursement dépasse le montant dû du crédit du ${credit.date}.`);
    }
  }

  const byDateDesc = (a: { date: string; createdAt: string }, b: { date: string; createdAt: string }) =>
    (b.date || b.createdAt).localeCompare(a.date || a.createdAt);

  return {
    memberCount: members.length,
    totalSavings,
    totalAdminFees,
    totalInterestAccrued,
    totalProjectBudget,
    totalInterestAvailable,
    activeCredits: activeCredits.sort((a, b) => (a.credit.dueDate ?? '').localeCompare(b.credit.dueDate ?? '')),
    recentCredits: transactions.filter((item) => item.type === 'credit').sort(byDateDesc).slice(0, 5),
    recentProjects: [...projects]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5),
    memberBalances,
    alerts,
  };
}
