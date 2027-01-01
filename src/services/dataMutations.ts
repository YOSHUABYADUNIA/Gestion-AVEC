import type { BackupData } from '../types';

export function withoutAvec(data: BackupData, id: string): BackupData {
  return {
    ...data,
    avecs: data.avecs.filter((avec) => avec.id !== id),
    members: data.members.filter((member) => member.avecId !== id),
    transactions: data.transactions.filter((transaction) => transaction.avecId !== id),
    projects: data.projects.filter((project) => project.avecId !== id),
  };
}

export function withoutMember(data: BackupData, id: string): BackupData {
  const member = data.members.find((item) => item.id === id);
  if (!member) return data;
  const creditIds = data.transactions
    .filter((transaction) => transaction.avecId === member.avecId && transaction.type === 'credit' && transaction.memberId === id)
    .map((transaction) => transaction.id);
  return {
    ...data,
    members: data.members.filter((item) => item.id !== id),
    transactions: data.transactions.filter((transaction) => {
      if (transaction.avecId !== member.avecId) return true;
      if (transaction.memberId === id) return false;
      return !(transaction.type === 'repayment' && transaction.creditId && creditIds.includes(transaction.creditId));
    }),
    projects: data.projects.map((project) => ({
      ...project,
      memberIds: project.memberIds.filter((memberId) => memberId !== id),
    })),
  };
}

export function withoutTransaction(data: BackupData, id: string): BackupData {
  const existing = data.transactions.find((transaction) => transaction.id === id);
  return {
    ...data,
    transactions: data.transactions.filter((transaction) => {
      if (transaction.id === id) return false;
      return !(existing?.type === 'credit' && transaction.type === 'repayment' && transaction.creditId === id);
    }),
  };
}
