export const MEMBER_ROLES = [
  'Président',
  'Vice-président',
  'Secrétaire',
  'Secrétaire adjoint',
  'Trésorier',
  'Comptable',
  'Conseiller',
  'Caissier',
  'Membre',
  'Chargé de suivi',
] as const;

export type MemberRole = (typeof MEMBER_ROLES)[number];

export const PENALTY_TYPES = [
  'Retard',
  'Absence',
  'Irrégularités',
  'Dérangement',
  'Ponctualité',
  'Autres',
] as const;

export type PenaltyType = (typeof PENALTY_TYPES)[number];

export type ProjectStatus = 'En cours' | 'En attente' | 'Réalisé';
export type InterestMode = 'origination' | 'repayment';

export interface Avec {
  id: string;
  name: string;
  currency: string;
  createdAt: string;
  interestMode: InterestMode;
}

export interface Member {
  id: string;
  avecId: string;
  uniqueId: string;
  fullName: string;
  joinDate: string;
  phone: string;
  address: string;
  role: MemberRole;
  initialSavings: number;
  initialAdminFee: number;
  createdAt: string;
}

export type TransactionType =
  | 'expense'
  | 'credit'
  | 'savings'
  | 'admin_fee'
  | 'penalty'
  | 'repayment';

export const TRANSACTION_LABELS: Record<TransactionType, string> = {
  expense: 'Dépense',
  credit: 'Crédit',
  savings: 'Épargne',
  admin_fee: 'Frais administratifs',
  penalty: 'Pénalité',
  repayment: 'Remboursement',
};

export interface Transaction {
  id: string;
  avecId: string;
  type: TransactionType;
  memberId?: string;
  amount: number;
  date: string;
  createdAt: string;
  reason?: string;
  startDate?: string;
  dueDate?: string;
  interestRate?: number;
  interestAmount?: number;
  witnesses?: string;
  collateral?: string;
  direction?: 'deposit' | 'withdrawal';
  depositDate?: string;
  withdrawalDate?: string;
  penaltyType?: PenaltyType;
  creditId?: string;
}

export interface Project {
  id: string;
  avecId: string;
  name: string;
  nature: string;
  budget: number;
  memberIds: string[];
  deadline: string;
  status: ProjectStatus;
  createdAt: string;
}

export interface BackupData {
  app: 'gestion-avec';
  version: 1;
  exportedAt: string;
  avecs: Avec[];
  members: Member[];
  transactions: Transaction[];
  projects: Project[];
}

export interface CreditStatus {
  credit: Transaction;
  member?: Member;
  totalDue: number;
  repaid: number;
  outstanding: number;
  principalRepaid: number;
  interestRepaid: number;
  interestRecognized: number;
  late: boolean;
}

export interface MemberBalance {
  savings: number;
  adminFees: number;
  penalties: number;
  outstandingCredit: number;
  totalDue: number;
}

export interface AvecMetrics {
  memberCount: number;
  totalSavings: number;
  totalAdminFees: number;
  totalInterestAccrued: number;
  totalProjectBudget: number;
  totalInterestAvailable: number;
  activeCredits: CreditStatus[];
  recentCredits: Transaction[];
  recentProjects: Project[];
  memberBalances: Record<string, MemberBalance>;
  alerts: string[];
}
