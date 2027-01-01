import { useMemo, useState, type FormEvent } from 'react';
import { Badge, Button, Card, EmptyState, Field, Modal, SelectInput, TextArea, TextInput } from '../components/ui';
import { useApp } from '../store/AppStore';
import { MEMBER_ROLES, TRANSACTION_LABELS, type Member, type MemberRole } from '../types';
import { formatDate, formatMoney, todayInput, uid } from '../utils';

export function MembersPage() {
  const { data, activeAvec, metrics, addMember, updateMember, deleteMember } = useApp();
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | MemberRole>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uniqueId, setUniqueId] = useState('');
  const [fullName, setFullName] = useState('');
  const [joinDate, setJoinDate] = useState(todayInput());
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [role, setRole] = useState<MemberRole>('Membre');
  const [initialSavings, setInitialSavings] = useState('0');
  const [initialAdminFee, setInitialAdminFee] = useState('0');
  const [error, setError] = useState('');

  const members = useMemo(
    () => data.members.filter((member) => member.avecId === activeAvec?.id),
    [data.members, activeAvec?.id],
  );
  const filteredMembers = members.filter((member) => {
    const matchesQuery = `${member.fullName} ${member.uniqueId} ${member.phone}`.toLowerCase().includes(query.toLowerCase());
    return matchesQuery && (roleFilter === 'all' || member.role === roleFilter);
  });
  const selectedMember = members.find((member) => member.id === selectedId);

  function resetForm() {
    setEditingId(null);
    setUniqueId('');
    setFullName('');
    setJoinDate(todayInput());
    setPhone('');
    setAddress('');
    setRole('Membre');
    setInitialSavings('0');
    setInitialAdminFee('0');
    setError('');
  }

  function openEdit(member: Member) {
    setEditingId(member.id);
    setUniqueId(member.uniqueId);
    setFullName(member.fullName);
    setJoinDate(member.joinDate);
    setPhone(member.phone);
    setAddress(member.address);
    setRole(member.role);
    setInitialSavings(String(member.initialSavings));
    setInitialAdminFee(String(member.initialAdminFee));
    setError('');
    setShowForm(true);
  }

  async function removeMember(member: Member) {
    const hasDependencies = data.transactions.some((transaction) => transaction.avecId === activeAvec?.id && transaction.memberId === member.id)
      || data.projects.some((project) => project.avecId === activeAvec?.id && project.memberIds.includes(member.id));
    const warning = hasDependencies
      ? ' Ses opérations liées et son participation aux projets seront également supprimées.'
      : '';
    if (!window.confirm(`Supprimer ${member.fullName} ?${warning}`)) return;
    await deleteMember(member.id);
    if (selectedId === member.id) setSelectedId(null);
  }

  async function submitMember(event: FormEvent) {
    event.preventDefault();
    if (!activeAvec) return;
    if (!uniqueId.trim() || !fullName.trim()) {
      setError('L’identifiant unique et le nom complet sont obligatoires.');
      return;
    }
    if (members.some((member) => member.id !== editingId && member.uniqueId.toLowerCase() === uniqueId.trim().toLowerCase())) {
      setError('Cet identifiant unique existe déjà dans cette AVEC.');
      return;
    }
    const existing = editingId ? members.find((member) => member.id === editingId) : undefined;
    const member: Member = {
      id: existing?.id ?? uid(),
      avecId: activeAvec.id,
      uniqueId: uniqueId.trim(),
      fullName: fullName.trim(),
      joinDate,
      phone: phone.trim(),
      address: address.trim(),
      role,
      initialSavings: Number(initialSavings) || 0,
      initialAdminFee: Number(initialAdminFee) || 0,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    if (existing) await updateMember(member);
    else await addMember(member);
    resetForm();
    setShowForm(false);
  }

  if (!activeAvec) {
    return <EmptyState title="Créer une AVEC d’abord" description="Sélectionnez ou créez une association pour gérer ses membres." />;
  }

  if (selectedMember) {
    const balance = metrics?.memberBalances[selectedMember.id];
    const history = data.transactions
      .filter((transaction) => transaction.avecId === activeAvec.id && transaction.memberId === selectedMember.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => setSelectedId(null)}>← Retour aux membres</Button>
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{selectedMember.fullName}</h1>
              <p className="mt-1 text-sm text-slate-500">{selectedMember.uniqueId} · {selectedMember.role}</p>
            </div>
            <Badge tone="green">Membre</Badge>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-slate-500">Adhésion</dt><dd className="font-medium">{formatDate(selectedMember.joinDate)}</dd></div>
            <div><dt className="text-slate-500">Téléphone</dt><dd className="font-medium">{selectedMember.phone || '—'}</dd></div>
            <div className="col-span-2"><dt className="text-slate-500">Adresse</dt><dd className="font-medium">{selectedMember.address || '—'}</dd></div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => openEdit(selectedMember)}>Modifier</Button>
            <Button variant="danger" onClick={() => removeMember(selectedMember)}>Supprimer</Button>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Card><p className="text-xs text-slate-500">Solde épargnes</p><p className="mt-1 text-lg font-bold">{formatMoney(balance?.savings ?? 0, activeAvec.currency)}</p></Card>
          <Card><p className="text-xs text-slate-500">Frais admin.</p><p className="mt-1 text-lg font-bold">{formatMoney(balance?.adminFees ?? 0, activeAvec.currency)}</p></Card>
          <Card><p className="text-xs text-slate-500">Pénalités</p><p className="mt-1 text-lg font-bold">{formatMoney(balance?.penalties ?? 0, activeAvec.currency)}</p></Card>
          <Card><p className="text-xs text-slate-500">Solde dû</p><p className="mt-1 text-lg font-bold text-red-700">{formatMoney(balance?.totalDue ?? 0, activeAvec.currency)}</p></Card>
        </div>

        <Card>
          <h2 className="mb-3 text-lg font-bold text-slate-900">Historique du membre</h2>
          {history.length === 0 ? (
            <p className="text-sm text-slate-500">Aucune opération pour ce membre.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {history.map((transaction) => (
                <li key={transaction.id} className="flex items-start justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-slate-800">{TRANSACTION_LABELS[transaction.type]}</p>
                    <p className="text-sm text-slate-500">{formatDate(transaction.date)} · {transaction.reason || transaction.penaltyType || ''}</p>
                  </div>
                  <p className="whitespace-nowrap font-semibold text-slate-800">{formatMoney(transaction.amount, activeAvec.currency)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        {showForm && (
          <MemberForm
            editing={Boolean(editingId)}
            uniqueId={uniqueId}
            fullName={fullName}
            joinDate={joinDate}
            phone={phone}
            address={address}
            role={role}
            initialSavings={initialSavings}
            initialAdminFee={initialAdminFee}
            error={error}
            onClose={() => { setShowForm(false); resetForm(); }}
            onUniqueIdChange={setUniqueId}
            onFullNameChange={setFullName}
            onJoinDateChange={setJoinDate}
            onPhoneChange={setPhone}
            onAddressChange={setAddress}
            onRoleChange={setRole}
            onInitialSavingsChange={setInitialSavings}
            onInitialAdminFeeChange={setInitialAdminFee}
            onSubmit={submitMember}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Membres</h1>
          <p className="text-sm text-slate-500">{members.length} membre(s) dans {activeAvec.name}</p>
        </div>
        <Button onClick={() => { resetForm(); setShowForm(true); }}>+ Ajouter un membre</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher un nom, ID ou téléphone" aria-label="Rechercher un membre" />
        <SelectInput value={roleFilter} onChange={(event) => setRoleFilter(event.target.value as 'all' | MemberRole)} aria-label="Filtrer par fonction">
          <option value="all">Toutes les fonctions</option>
          {MEMBER_ROLES.map((item) => <option key={item} value={item}>{item}</option>)}
        </SelectInput>
      </div>

      {filteredMembers.length === 0 ? (
        <EmptyState title="Aucun membre trouvé" description="Ajoutez un membre ou modifiez votre recherche." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredMembers.map((member) => (
            <div key={member.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <button onClick={() => setSelectedId(member.id)} className="block w-full text-left">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{member.fullName}</p>
                    <p className="text-sm text-slate-500">{member.uniqueId}</p>
                  </div>
                  <Badge tone="blue">{member.role}</Badge>
                </div>
                <p className="mt-3 text-sm text-slate-500">Adhésion : {formatDate(member.joinDate)}</p>
                <p className="mt-1 text-sm text-slate-500">Épargnes : {formatMoney(metrics?.memberBalances[member.id]?.savings ?? member.initialSavings, activeAvec.currency)}</p>
              </button>
              <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
                <Button variant="ghost" className="min-h-9 px-2 py-1 text-xs" onClick={() => openEdit(member)}>Modifier</Button>
                <Button variant="ghost" className="min-h-9 px-2 py-1 text-xs text-red-600" onClick={() => removeMember(member)}>Supprimer</Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <MemberForm
          editing={Boolean(editingId)}
          uniqueId={uniqueId}
          fullName={fullName}
          joinDate={joinDate}
          phone={phone}
          address={address}
          role={role}
          initialSavings={initialSavings}
          initialAdminFee={initialAdminFee}
          error={error}
          onClose={() => { setShowForm(false); resetForm(); }}
          onUniqueIdChange={setUniqueId}
          onFullNameChange={setFullName}
          onJoinDateChange={setJoinDate}
          onPhoneChange={setPhone}
          onAddressChange={setAddress}
          onRoleChange={setRole}
          onInitialSavingsChange={setInitialSavings}
          onInitialAdminFeeChange={setInitialAdminFee}
          onSubmit={submitMember}
        />
      )}
    </div>
  );
}

function MemberForm({
  editing,
  uniqueId,
  fullName,
  joinDate,
  phone,
  address,
  role,
  initialSavings,
  initialAdminFee,
  error,
  onClose,
  onUniqueIdChange,
  onFullNameChange,
  onJoinDateChange,
  onPhoneChange,
  onAddressChange,
  onRoleChange,
  onInitialSavingsChange,
  onInitialAdminFeeChange,
  onSubmit,
}: {
  editing: boolean;
  uniqueId: string;
  fullName: string;
  joinDate: string;
  phone: string;
  address: string;
  role: MemberRole;
  initialSavings: string;
  initialAdminFee: string;
  error: string;
  onClose: () => void;
  onUniqueIdChange: (value: string) => void;
  onFullNameChange: (value: string) => void;
  onJoinDateChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onAddressChange: (value: string) => void;
  onRoleChange: (value: MemberRole) => void;
  onInitialSavingsChange: (value: string) => void;
  onInitialAdminFeeChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <Modal title={editing ? 'Modifier le membre' : 'Ajouter un membre'} onClose={onClose} wide>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ID unique"><TextInput value={uniqueId} onChange={(event) => onUniqueIdChange(event.target.value)} placeholder="Ex. M-001" required /></Field>
          <Field label="Nom complet"><TextInput value={fullName} onChange={(event) => onFullNameChange(event.target.value)} required /></Field>
          <Field label="Date d’adhésion"><TextInput type="date" value={joinDate} onChange={(event) => onJoinDateChange(event.target.value)} required /></Field>
          <Field label="Téléphone"><TextInput type="tel" value={phone} onChange={(event) => onPhoneChange(event.target.value)} /></Field>
          <Field label="Fonction">
            <SelectInput value={role} onChange={(event) => onRoleChange(event.target.value as MemberRole)}>
              {MEMBER_ROLES.map((item) => <option key={item}>{item}</option>)}
            </SelectInput>
          </Field>
          <Field label="Cotisation initiale — Épargnes"><TextInput type="number" min="0" step="0.01" value={initialSavings} onChange={(event) => onInitialSavingsChange(event.target.value)} /></Field>
          <Field label="Cotisation initiale — Frais administratifs"><TextInput type="number" min="0" step="0.01" value={initialAdminFee} onChange={(event) => onInitialAdminFeeChange(event.target.value)} /></Field>
        </div>
        <Field label="Adresse"><TextArea rows={2} value={address} onChange={(event) => onAddressChange(event.target.value)} /></Field>
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Button type="submit" className="w-full">{editing ? 'Enregistrer les modifications' : 'Enregistrer le membre'}</Button>
      </form>
    </Modal>
  );
}
