import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { calculateAvecMetrics } from '../services/avecCalculator';
import { withoutAvec, withoutMember, withoutTransaction } from '../services/dataMutations';
import {
  clearBackupData,
  getActiveAvecId,
  getBackupData,
  replaceBackupData,
  setActiveAvecId,
} from '../services/db';
import { clearPin } from '../services/pin';
import type { Avec, BackupData, Member, Project, Transaction } from '../types';

function emptyData(): BackupData {
  return {
    app: 'gestion-avec',
    version: 1,
    exportedAt: new Date().toISOString(),
    avecs: [],
    members: [],
    transactions: [],
    projects: [],
  };
}

interface AppContextValue {
  data: BackupData;
  activeAvec: Avec | null;
  activeAvecId: string | null;
  metrics: ReturnType<typeof calculateAvecMetrics> | null;
  loading: boolean;
  addAvec: (avec: Avec) => Promise<void>;
  updateAvec: (avec: Avec) => Promise<void>;
  deleteAvec: (id: string) => Promise<void>;
  selectAvec: (id: string) => void;
  addMember: (member: Member) => Promise<void>;
  updateMember: (member: Member) => Promise<void>;
  deleteMember: (id: string) => Promise<void>;
  addTransaction: (transaction: Transaction) => Promise<void>;
  updateTransaction: (transaction: Transaction) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  addProject: (project: Project) => Promise<void>;
  updateProject: (project: Project) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  changeInterestMode: (mode: Avec['interestMode']) => Promise<void>;
  importData: (data: BackupData) => Promise<void>;
  resetData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<BackupData>(emptyData);
  const [activeAvecId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    getBackupData()
      .then((result) => {
        if (!mounted) return;
        setData(result);
        const stored = getActiveAvecId();
        const nextActive = result.avecs.find((avec) => avec.id === stored) ?? result.avecs[0] ?? null;
        setActiveId(nextActive?.id ?? null);
        if (nextActive) setActiveAvecId(nextActive.id);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const activeAvec = data.avecs.find((avec) => avec.id === activeAvecId) ?? null;
  const metrics = useMemo(
    () => (activeAvec ? calculateAvecMetrics(activeAvec, data.members, data.transactions, data.projects) : null),
    [activeAvec, data.members, data.transactions, data.projects],
  );

  async function commit(next: BackupData) {
    const updated = { ...next, exportedAt: new Date().toISOString() };
    await replaceBackupData(updated);
    setData(updated);
  }

  async function addAvec(avec: Avec) {
    await commit({ ...data, avecs: [...data.avecs, avec] });
    setActiveId(avec.id);
    setActiveAvecId(avec.id);
  }

  async function updateAvec(updated: Avec) {
    await commit({ ...data, avecs: data.avecs.map((avec) => (avec.id === updated.id ? updated : avec)) });
  }

  async function deleteAvec(id: string) {
    const next = withoutAvec(data, id);
    await commit(next);
    if (activeAvecId === id) {
      const nextActive = next.avecs[0] ?? null;
      setActiveId(nextActive?.id ?? null);
      setActiveAvecId(nextActive?.id ?? null);
    }
  }

  function selectAvec(id: string) {
    setActiveId(id);
    setActiveAvecId(id);
  }

  async function addMember(member: Member) {
    await commit({ ...data, members: [...data.members, member] });
  }

  async function updateMember(updated: Member) {
    const existing = data.members.find((member) => member.id === updated.id);
    const safeMember = existing ? { ...updated, avecId: existing.avecId } : updated;
    await commit({ ...data, members: data.members.map((member) => (member.id === safeMember.id ? safeMember : member)) });
  }

  async function deleteMember(id: string) {
    if (!data.members.some((member) => member.id === id)) return;
    await commit(withoutMember(data, id));
  }

  async function addTransaction(transaction: Transaction) {
    await commit({ ...data, transactions: [...data.transactions, transaction] });
  }

  async function updateTransaction(updated: Transaction) {
    const existing = data.transactions.find((transaction) => transaction.id === updated.id);
    const safeTransaction = existing ? { ...updated, avecId: existing.avecId } : updated;
    const removeRepayments = existing?.type === 'credit' && safeTransaction.type !== 'credit';
    const next: BackupData = {
      ...data,
      transactions: data.transactions
        .filter((transaction) => !(removeRepayments && transaction.type === 'repayment' && transaction.creditId === safeTransaction.id))
        .map((transaction) => (transaction.id === safeTransaction.id ? safeTransaction : transaction)),
    };
    await commit(next);
  }

  async function deleteTransaction(id: string) {
    await commit(withoutTransaction(data, id));
  }

  async function addProject(project: Project) {
    await commit({ ...data, projects: [...data.projects, project] });
  }

  async function updateProject(updated: Project) {
    const existing = data.projects.find((project) => project.id === updated.id);
    const safeProject = existing ? { ...updated, avecId: existing.avecId } : updated;
    await commit({ ...data, projects: data.projects.map((project) => (project.id === safeProject.id ? safeProject : project)) });
  }

  async function deleteProject(id: string) {
    await commit({ ...data, projects: data.projects.filter((project) => project.id !== id) });
  }

  async function changeInterestMode(mode: Avec['interestMode']) {
    if (!activeAvec) return;
    await updateAvec({ ...activeAvec, interestMode: mode });
  }

  async function importData(imported: BackupData) {
    await replaceBackupData(imported);
    setData(imported);
    const nextActive = imported.avecs[0] ?? null;
    setActiveId(nextActive?.id ?? null);
    setActiveAvecId(nextActive?.id ?? null);
  }

  async function resetData() {
    await clearBackupData();
    clearPin();
    setActiveAvecId(null);
    setData(emptyData());
    setActiveId(null);
    window.location.reload();
  }

  const value: AppContextValue = {
    data,
    activeAvec,
    activeAvecId,
    metrics,
    loading,
    addAvec,
    updateAvec,
    deleteAvec,
    selectAvec,
    addMember,
    updateMember,
    deleteMember,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addProject,
    updateProject,
    deleteProject,
    changeInterestMode,
    importData,
    resetData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp doit être utilisé dans AppProvider');
  return context;
}
