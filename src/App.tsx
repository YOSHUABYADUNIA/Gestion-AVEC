import { useState } from 'react';
import { PinGate } from './components/PinGate';
import { Button, SelectInput } from './components/ui';
import { HomePage } from './pages/HomePage';
import { MembersPage } from './pages/MembersPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { useApp } from './store/AppStore';

type Page = 'home' | 'members' | 'transactions' | 'projects' | 'settings';

const NAV_ITEMS: { id: Page; label: string; icon: string }[] = [
  { id: 'home', label: 'Accueil', icon: '⌂' },
  { id: 'members', label: 'Membres', icon: '♟' },
  { id: 'transactions', label: 'Contributions', icon: '⇄' },
  { id: 'projects', label: 'Projets', icon: '▣' },
];

export default function App() {
  const { data, activeAvec, activeAvecId, selectAvec, loading } = useApp();
  const [locked, setLocked] = useState(true);
  const [page, setPage] = useState<Page>('home');

  if (locked) return <PinGate onUnlocked={() => setLocked(false)} />;
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">Chargement des données locales…</div>;
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-700 font-bold text-white">A</div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Gestion AVEC</p>
            {data.avecs.length > 0 ? (
              <SelectInput
                aria-label="AVEC active"
                value={activeAvecId ?? ''}
                onChange={(event) => selectAvec(event.target.value)}
                className="mt-1 min-h-9 border-0 bg-transparent p-0 text-sm font-bold shadow-none focus:ring-0"
              >
                {data.avecs.map((avec) => <option key={avec.id} value={avec.id}>{avec.name}</option>)}
              </SelectInput>
            ) : (
              <p className="truncate text-sm font-bold text-slate-800">{activeAvec?.name ?? 'Aucune AVEC'}</p>
            )}
          </div>
          <Button variant="ghost" onClick={() => setPage(page === 'settings' ? 'home' : 'settings')} aria-label="Paramètres">
            ⚙
          </Button>
          <Button variant="ghost" onClick={() => setLocked(true)} aria-label="Verrouiller">
            🔒
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-28 pt-5">
        {page === 'home' && <HomePage />}
        {page === 'members' && <MembersPage />}
        {page === 'transactions' && <TransactionsPage />}
        {page === 'projects' && <ProjectsPage />}
        {page === 'settings' && <SettingsPage onBack={() => setPage('home')} />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(15,23,42,0.08)]">
        <div className="mx-auto grid max-w-2xl grid-cols-4">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-xs font-semibold transition ${page === item.id ? 'bg-brand-50 text-brand-700' : 'text-slate-500 hover:text-slate-800'}`}
            >
              <span className="text-2xl leading-none" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
