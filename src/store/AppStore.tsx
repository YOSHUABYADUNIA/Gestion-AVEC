import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { calculateAvecMetrics } from '../services/avecCalculator';
import {
  clearBackupData,
  getActiveAvecId,
  getBackupData,
  replaceBackupData,
  saveAvec,
  saveMember,
  saveProject,
  saveTransaction,
  setActiveAvecId,
  updateAvec,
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
  selectAvec: (id: string) => void;
  addMember: (member: Member) => Promise<void>;
  addTransaction: (transaction: Transaction) => Promise<void>;
  addProject: (project: Project) => Promise<void>;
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

  async function addAvec(avec: Avec) {
    await saveAvec(avec);
    setData((previous) => ({ ...previous, avecs: [...previous.avecs, avec] }));
    setActiveId(avec.id);
    setActiveAvecId(avec.id);
  }

  function selectAvec(id: string) {
    setActiveId(id);
    setActiveAvecId(id);
  }

  async function addMember(member: Member) {
    await saveMember(member);
    setData((previous) => ({ ...previous, members: [...previous.members, member] }));
  }

  async function addTransaction(transaction: Transaction) {
    await saveTransaction(transaction);
    setData((previous) => ({ ...previous, transactions: [...previous.transactions, transaction] }));
  }

  async function addProject(project: Project) {
    await saveProject(project);
    setData((previous) => ({ ...previous, projects: [...previous.projects, project] }));
  }

  async function changeInterestMode(mode: Avec['interestMode']) {
    if (!activeAvec) return;
    const updated = { ...activeAvec, interestMode: mode };
    await updateAvec(updated);
    setData((previous) => ({
      ...previous,
      avecs: previous.avecs.map((avec) => (avec.id === updated.id ? updated : avec)),
    }));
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
    selectAvec,
    addMember,
    addTransaction,
    addProject,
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
