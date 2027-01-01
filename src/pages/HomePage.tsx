import { useState, type FormEvent } from 'react';
import { Badge, Button, Card, EmptyState, Field, Modal, SelectInput, TextInput } from '../components/ui';
import { useApp } from '../store/AppStore';
import type { Avec } from '../types';
import { formatDate, formatMoney, todayInput, uid } from '../utils';

const CURRENCIES = ['BIF', 'CDF', 'USD', 'XAF', 'XOF'];

export function HomePage() {
  const { data, activeAvec, metrics, addAvec } = useApp();
  const [showAvecForm, setShowAvecForm] = useState(false);
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('BIF');
  const [error, setError] = useState('');

  async function submitAvec(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError('Le nom de l’AVEC est obligatoire.');
      return;
    }
    const avec: Avec = {
      id: uid(),
      name: name.trim(),
      currency,
      createdAt: new Date().toISOString(),
      interestMode: 'origination',
    };
    await addAvec(avec);
    setName('');
    setCurrency('BIF');
    setShowAvecForm(false);
    setError('');
  }

  const avecForm = (
    <Modal title="Nouvelle AVEC" onClose={() => setShowAvecForm(false)}>
      <form onSubmit={submitAvec} className="space-y-4">
        <Field label="Nom de l’association">
          <TextInput value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex. AVEC UMUHINGO" required />
        </Field>
        <Field label="Devise par défaut">
          <SelectInput value={currency} onChange={(event) => setCurrency(event.target.value)}>
            {CURRENCIES.map((item) => <option key={item}>{item}</option>)}
          </SelectInput>
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" className="w-full">Créer l’AVEC</Button>
      </form>
    </Modal>
  );

  if (!activeAvec || !metrics) {
    return (
      <div className="space-y-4">
        <EmptyState
          title="Aucune AVEC pour le moment"
          description="Créez votre première association villageoise d’épargne et de crédit pour commencer."
          action={<Button onClick={() => setShowAvecForm(true)}>+ Nouvelle AVEC</Button>}
        />
        {showAvecForm && avecForm}
      </div>
    );
  }

  const kpis = [
    { label: 'Membres', value: String(metrics.memberCount), detail: 'effectif actif' },
    { label: 'Épargnes nettes', value: formatMoney(metrics.totalSavings, activeAvec.currency), detail: 'disponibles' },
    { label: 'Frais admin. nets', value: formatMoney(metrics.totalAdminFees, activeAvec.currency), detail: 'caisse administrative' },
    {
      label: 'Intérêts disponibles',
      value: formatMoney(metrics.totalInterestAvailable, activeAvec.currency),
      detail: `${formatMoney(metrics.totalProjectBudget, activeAvec.currency)} imputés aux projets`,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-brand-700">AVEC active</p>
          <h1 className="text-2xl font-bold text-slate-900">{activeAvec.name}</h1>
          <p className="mt-1 text-sm text-slate-500">Créée le {formatDate(activeAvec.createdAt)} · {activeAvec.currency}</p>
        </div>
        <Button variant="secondary" onClick={() => setShowAvecForm(true)}>+ Nouvelle AVEC</Button>
      </div>

      {metrics.alerts.length > 0 && (
        <Card className="border-amber-200 bg-amber-50">
          <p className="font-semibold text-amber-900">Alertes d’intégrité</p>
          <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-amber-800">
            {metrics.alerts.map((alert) => <li key={alert}>{alert}</li>)}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="min-h-32">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{kpi.label}</p>
            <p className="mt-2 break-words text-xl font-bold text-slate-900">{kpi.value}</p>
            <p className="mt-1 text-xs text-slate-400">{kpi.detail}</p>
          </Card>
        ))}
      </div>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Activités & alertes</h2>
          <Badge tone={metrics.activeCredits.length ? 'amber' : 'green'}>
            {metrics.activeCredits.length} dette(s) active(s)
          </Badge>
        </div>
        {metrics.activeCredits.length === 0 ? (
          <p className="text-sm text-slate-500">Aucun membre n’a de dette active.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {metrics.activeCredits.map((status) => (
              <li key={status.credit.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold text-slate-800">{status.member?.fullName ?? 'Membre supprimé'}</p>
                  <p className="text-sm text-slate-500">
                    Reste {formatMoney(status.outstanding, activeAvec.currency)} · échéance {formatDate(status.credit.dueDate)}
                  </p>
                </div>
                {status.late && <Badge tone="red">Retard</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold text-slate-900">Crédits récents</h2>
          {metrics.recentCredits.length === 0 ? (
            <p className="text-sm text-slate-500">Aucun crédit enregistré.</p>
          ) : (
            <ul className="space-y-3">
              {metrics.recentCredits.map((credit) => (
                <li key={credit.id} className="rounded-xl bg-slate-50 p-3">
                  <p className="font-semibold text-slate-800">{formatMoney(credit.amount, activeAvec.currency)}</p>
                  <p className="text-sm text-slate-500">{credit.reason || 'Crédit'} · {formatDate(credit.date)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 text-lg font-bold text-slate-900">Projets récents</h2>
          {metrics.recentProjects.length === 0 ? (
            <p className="text-sm text-slate-500">Aucun projet enregistré.</p>
          ) : (
            <ul className="space-y-3">
              {metrics.recentProjects.map((project) => (
                <li key={project.id} className="rounded-xl bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-800">{project.name}</p>
                    <Badge tone={project.status === 'Réalisé' ? 'green' : project.status === 'En cours' ? 'blue' : 'amber'}>{project.status}</Badge>
                  </div>
                  <p className="text-sm text-slate-500">{formatMoney(project.budget, activeAvec.currency)} · {project.nature}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <p className="text-center text-xs text-slate-400">{data.avecs.length} AVEC enregistrée(s) sur cet appareil · aujourd’hui {formatDate(todayInput())}</p>
      {showAvecForm && avecForm}
    </div>
  );
}
