import { useMemo, useState, type FormEvent } from 'react';
import { Badge, Button, Card, EmptyState, Field, Modal, SelectInput, TextInput } from '../components/ui';
import { useApp } from '../store/AppStore';
import type { Project, ProjectStatus } from '../types';
import { formatDate, formatMoney, todayInput, uid } from '../utils';

const STATUSES: ProjectStatus[] = ['En cours', 'En attente', 'Réalisé'];

export function ProjectsPage() {
  const { data, activeAvec, metrics, addProject, updateProject, deleteProject } = useApp();
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'Tous'>('Tous');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [nature, setNature] = useState('');
  const [budget, setBudget] = useState('');
  const [deadline, setDeadline] = useState(todayInput());
  const [status, setStatus] = useState<ProjectStatus>('En cours');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  const members = useMemo(
    () => data.members.filter((member) => member.avecId === activeAvec?.id),
    [data.members, activeAvec?.id],
  );
  const projects = useMemo(
    () => data.projects.filter((project) => project.avecId === activeAvec?.id),
    [data.projects, activeAvec?.id],
  );
  const filteredProjects = projects
    .filter((project) => statusFilter === 'Tous' || project.status === statusFilter)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const numericBudget = Number(budget) || 0;
  const existingProject = editingId ? projects.find((project) => project.id === editingId) : undefined;
  const projectedAvailable = metrics
    ? metrics.totalInterestAccrued - (metrics.totalProjectBudget - (existingProject?.budget ?? 0))
    : 0;
  const budgetExceeded = Boolean(activeAvec && metrics && numericBudget > projectedAvailable);

  function resetForm() {
    setEditingId(null);
    setName('');
    setNature('');
    setBudget('');
    setDeadline(todayInput());
    setStatus('En cours');
    setMemberIds([]);
    setError('');
  }

  function toggleMember(id: string) {
    setMemberIds((previous) => previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]);
  }

  function openEdit(project: Project) {
    setEditingId(project.id);
    setName(project.name);
    setNature(project.nature);
    setBudget(String(project.budget));
    setDeadline(project.deadline);
    setStatus(project.status);
    setMemberIds([...project.memberIds]);
    setError('');
    setShowForm(true);
  }

  async function removeProject(project: Project) {
    if (!window.confirm(`Supprimer le projet « ${project.name} » ? Son budget sera libéré des intérêts imputés.`)) return;
    await deleteProject(project.id);
  }

  async function submitProject(event: FormEvent) {
    event.preventDefault();
    if (!activeAvec || !metrics) return;
    if (!name.trim() || !nature.trim() || numericBudget <= 0) {
      setError('Le nom, la nature et un budget positif sont obligatoires.');
      return;
    }
    const existing = existingProject;
    if (numericBudget > projectedAvailable && !window.confirm('Le budget dépasse les intérêts accumulés disponibles. Imputer quand même ce projet ?')) return;
    const project: Project = {
      id: existing?.id ?? uid(),
      avecId: activeAvec.id,
      name: name.trim(),
      nature: nature.trim(),
      budget: numericBudget,
      memberIds,
      deadline,
      status,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    if (existing) await updateProject(project);
    else await addProject(project);
    resetForm();
    setShowForm(false);
  }

  if (!activeAvec) {
    return <EmptyState title="Créer une AVEC d’abord" description="Les projets sont rattachés à l’AVEC active." />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Projets</h1>
          <p className="text-sm text-slate-500">Intérêts disponibles : {formatMoney(metrics?.totalInterestAvailable ?? 0, activeAvec.currency)}</p>
        </div>
        <Button onClick={() => { resetForm(); setShowForm(true); }}>+ Nouveau projet</Button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {(['Tous', ...STATUSES] as const).map((item) => (
          <button
            key={item}
            onClick={() => setStatusFilter(item)}
            className={`min-h-10 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition ${statusFilter === item ? 'bg-brand-700 text-white' : 'bg-white text-slate-600 border border-slate-200'}`}
          >
            {item}
          </button>
        ))}
      </div>

      {filteredProjects.length === 0 ? (
        <EmptyState title="Aucun projet" description="Créez un projet ou choisissez un autre statut." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredProjects.map((project) => (
            <Card key={project.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-bold text-slate-900">{project.name}</h2>
                  <p className="mt-1 text-sm text-slate-500">{project.nature}</p>
                </div>
                <Badge tone={project.status === 'Réalisé' ? 'green' : project.status === 'En cours' ? 'blue' : 'amber'}>{project.status}</Badge>
              </div>
              <p className="mt-3 text-lg font-bold text-brand-700">{formatMoney(project.budget, activeAvec.currency)}</p>
              <p className="mt-1 text-sm text-slate-500">Délai : {formatDate(project.deadline)}</p>
              <p className="mt-2 text-sm text-slate-500">
                Membres dédiés : {project.memberIds.length ? project.memberIds.map((id) => members.find((member) => member.id === id)?.fullName ?? 'Membre supprimé').join(', ') : 'aucun'}
              </p>
              <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                <Button variant="ghost" className="min-h-9 px-2 py-1 text-xs" onClick={() => openEdit(project)}>Modifier</Button>
                <Button variant="ghost" className="min-h-9 px-2 py-1 text-xs text-red-600" onClick={() => removeProject(project)}>Supprimer</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {showForm && (
        <Modal title={editingId ? 'Modifier le projet' : 'Nouveau projet'} onClose={() => { setShowForm(false); resetForm(); }} wide>
          <form onSubmit={submitProject} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nom du projet"><TextInput value={name} onChange={(event) => setName(event.target.value)} required /></Field>
              <Field label="Nature"><TextInput value={nature} onChange={(event) => setNature(event.target.value)} placeholder="Ex. Agriculture, commerce…" required /></Field>
              <Field label="Budget"><TextInput type="number" min="0.01" step="0.01" value={budget} onChange={(event) => setBudget(event.target.value)} required /></Field>
              <Field label="Délai de réalisation"><TextInput type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} required /></Field>
              <Field label="Statut">
                <SelectInput value={status} onChange={(event) => setStatus(event.target.value as ProjectStatus)}>
                  {STATUSES.map((item) => <option key={item}>{item}</option>)}
                </SelectInput>
              </Field>
            </div>
            <Field label="Membres dédiés (multi-sélection)">
              <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3">
                {members.length === 0 && <p className="text-sm text-slate-500">Ajoutez d’abord des membres.</p>}
                {members.map((member) => (
                  <label key={member.id} className="flex min-h-10 items-center gap-3 text-sm text-slate-700">
                    <input type="checkbox" className="h-5 w-5 accent-emerald-700" checked={memberIds.includes(member.id)} onChange={() => toggleMember(member.id)} />
                    <span>{member.fullName} <span className="text-slate-400">({member.uniqueId})</span></span>
                  </label>
                ))}
              </div>
            </Field>
            {budgetExceeded && (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                Alerte : ce budget dépasse les intérêts accumulés disponibles de {formatMoney(Math.abs(projectedAvailable - numericBudget), activeAvec.currency)}.
              </p>
            )}
            {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <Button type="submit" className="w-full">{editingId ? 'Enregistrer les modifications' : 'Enregistrer le projet'}</Button>
          </form>
        </Modal>
      )}
    </div>
  );
}
