import { useState, type FormEvent } from 'react';
import { Button, Card, Field, TextInput } from '../components/ui';
import { downloadBackup, parseBackup } from '../services/backup';
import { changePin } from '../services/pin';
import { useApp } from '../store/AppStore';
import type { InterestMode } from '../types';

export function SettingsPage({ onBack }: { onBack: () => void }) {
  const { data, activeAvec, changeInterestMode, updateAvec, deleteAvec, importData, resetData } = useApp();
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [editingAvec, setEditingAvec] = useState(false);
  const [avecName, setAvecName] = useState('');
  const [avecCurrency, setAvecCurrency] = useState('BIF');

  async function submitAvec(event: FormEvent) {
    event.preventDefault();
    if (!activeAvec) return;
    if (!avecName.trim() || !avecCurrency.trim()) {
      setError('Le nom et la devise de l’AVEC sont obligatoires.');
      return;
    }
    await updateAvec({ ...activeAvec, name: avecName.trim(), currency: avecCurrency.trim().toUpperCase() });
    setEditingAvec(false);
    setMessage('AVEC modifiée avec succès.');
    setError('');
  }

  async function removeAvec() {
    if (!activeAvec) return;
    if (!window.confirm(`Supprimer ${activeAvec.name} et toutes ses données ? Cette action est irréversible.`)) return;
    await deleteAvec(activeAvec.id);
    setEditingAvec(false);
    setMessage('AVEC et données associées supprimées.');
  }

  async function submitPin(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    setError('');
    if (newPin !== confirmation) {
      setError('Le nouveau code PIN et sa confirmation ne correspondent pas.');
      return;
    }
    try {
      await changePin(currentPin, newPin);
      setCurrentPin('');
      setNewPin('');
      setConfirmation('');
      setMessage('Code PIN modifié avec succès.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de modifier le code PIN.');
    }
  }

  async function importFile(file: File | undefined) {
    if (!file) return;
    setMessage('');
    setError('');
    try {
      const imported = parseBackup(await file.text());
      if (!window.confirm('Importer cette sauvegarde remplacera toutes les données actuelles. Continuer ?')) return;
      await importData(imported);
      setMessage('Sauvegarde importée avec succès.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Fichier de sauvegarde invalide.');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" onClick={onBack}>← Retour</Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Paramètres</h1>
          <p className="text-sm text-slate-500">Sécurité, sauvegarde et installation Android</p>
        </div>
      </div>

      {message && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <Card>
        <h2 className="text-lg font-bold text-slate-900">AVEC active</h2>
        <p className="mt-1 text-sm text-slate-500">{activeAvec?.name ?? 'Aucune AVEC sélectionnée'}</p>
        {activeAvec && (
          <div className="mt-4">
            <Field label="Comptabilisation des intérêts du crédit">
              <select
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                value={activeAvec.interestMode}
                onChange={(event) => changeInterestMode(event.target.value as InterestMode)}
              >
                <option value="origination">À l’octroi du crédit</option>
                <option value="repayment">Au remboursement</option>
              </select>
            </Field>
            <p className="mt-2 text-xs text-slate-500">Ce réglage s’applique aux nouveaux calculs de la caisse d’intérêts.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setEditingAvec(true);
                  setAvecName(activeAvec.name);
                  setAvecCurrency(activeAvec.currency);
                  setError('');
                }}
              >
                Modifier l’AVEC
              </Button>
              <Button variant="danger" onClick={removeAvec}>Supprimer l’AVEC</Button>
            </div>
            {editingAvec && (
              <form onSubmit={submitAvec} className="mt-4 space-y-3 rounded-xl bg-slate-50 p-3">
                <Field label="Nom de l’AVEC"><TextInput value={avecName} onChange={(event) => setAvecName(event.target.value)} required /></Field>
                <Field label="Devise"><TextInput value={avecCurrency} maxLength={3} onChange={(event) => setAvecCurrency(event.target.value.toUpperCase())} required /></Field>
                <Button type="submit">Enregistrer les modifications</Button>
              </form>
            )}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="text-lg font-bold text-slate-900">Sécurité — code PIN</h2>
        <form onSubmit={submitPin} className="mt-4 space-y-4">
          <Field label="Code PIN actuel"><TextInput type="password" inputMode="numeric" maxLength={6} value={currentPin} onChange={(event) => setCurrentPin(event.target.value.replace(/\D/g, ''))} required /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nouveau code PIN"><TextInput type="password" inputMode="numeric" maxLength={6} value={newPin} onChange={(event) => setNewPin(event.target.value.replace(/\D/g, ''))} required /></Field>
            <Field label="Confirmation"><TextInput type="password" inputMode="numeric" maxLength={6} value={confirmation} onChange={(event) => setConfirmation(event.target.value.replace(/\D/g, ''))} required /></Field>
          </div>
          <Button type="submit">Modifier le code PIN</Button>
        </form>
      </Card>

      <Card>
        <h2 className="text-lg font-bold text-slate-900">Sauvegarde / restauration JSON</h2>
        <p className="mt-1 text-sm text-slate-500">Exportez toutes les AVEC, les membres, les opérations et les projets.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => downloadBackup({ ...data, exportedAt: new Date().toISOString() })}>Exporter JSON</Button>
          <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-brand-700 bg-white px-4 py-2 text-sm font-semibold text-brand-700 transition hover:bg-brand-50">
            Importer JSON
            <input type="file" accept="application/json,.json" className="hidden" onChange={(event) => importFile(event.target.files?.[0])} />
          </label>
        </div>
      </Card>

      <Card>
        <h2 className="text-lg font-bold text-slate-900">Guide rapide — Android</h2>
        <ol className="mt-3 list-inside list-decimal space-y-2 text-sm text-slate-600">
          <li>Publiez le dossier <code>dist</code> en HTTPS pour installer la PWA.</li>
          <li>Le workflow GitHub Actions compile automatiquement un APK debug.</li>
          <li>En local, utilisez Node.js 22 et Java 21 avec la configuration Capacitor incluse.</li>
          <li>Ajoutez Android avec <code>npx cap add android</code>, puis lancez <code>npx cap sync android</code>.</li>
          <li>Ouvrez le projet Android dans Android Studio et générez l’APK/AAB.</li>
          <li>Pour TWA, hébergez la PWA en HTTPS et utilisez Bubblewrap ou un outil équivalent.</li>
        </ol>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-900 p-3 text-xs text-slate-100">{`npm run build
npx cap add android
npx cap sync android`}</pre>
      </Card>

      <Card className="border-red-200">
        <h2 className="text-lg font-bold text-red-700">Zone sensible</h2>
        <p className="mt-1 text-sm text-slate-500">La réinitialisation supprime les données locales et le code PIN de cet appareil.</p>
        <Button
          variant="danger"
          className="mt-4"
          onClick={() => {
            if (window.confirm('Confirmez-vous la suppression définitive de toutes les données locales ? Pensez à exporter une sauvegarde JSON.')) resetData();
          }}
        >
          Réinitialiser sécurisé
        </Button>
      </Card>
    </div>
  );
}
