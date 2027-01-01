import { useState, type FormEvent } from 'react';
import { createPin, hasPin, verifyPin } from '../services/pin';
import { Button, TextInput } from './ui';

export function PinGate({ onUnlocked }: { onUnlocked: () => void }) {
  const [setup, setSetup] = useState(!hasPin());
  const [pin, setPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!/^\d{4,6}$/.test(pin)) {
      setError('Saisissez un code PIN de 4 à 6 chiffres.');
      return;
    }
    if (setup && pin !== confirmation) {
      setError('Les deux codes PIN ne correspondent pas.');
      return;
    }
    setBusy(true);
    try {
      if (setup) {
        await createPin(pin);
        setSetup(false);
      } else if (!(await verifyPin(pin))) {
        setError('Code PIN incorrect.');
        return;
      }
      onUnlocked();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de vérifier le code PIN.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-900 via-brand-700 to-emerald-600 p-4">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-700 text-3xl font-bold text-white">A</div>
        <h1 className="text-center text-2xl font-bold text-slate-900">Gestion AVEC</h1>
        <p className="mt-2 text-center text-sm text-slate-500">
          {setup ? 'Créez votre code PIN pour protéger les données locales.' : 'Saisissez votre code PIN pour déverrouiller l’application.'}
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Code PIN
            <TextInput
              autoFocus
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4,6}"
              maxLength={6}
              value={pin}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))}
              placeholder="4 à 6 chiffres"
              className="mt-1 text-center text-lg tracking-[0.5em]"
            />
          </label>
          {setup && (
            <label className="block text-sm font-medium text-slate-700">
              Confirmer le code PIN
              <TextInput
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value.replace(/\D/g, ''))}
                placeholder="Répétez le code"
                className="mt-1 text-center text-lg tracking-[0.5em]"
              />
            </label>
          )}
          {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Vérification…' : setup ? 'Créer le code PIN' : 'Déverrouiller'}
          </Button>
        </form>
        <p className="mt-5 text-center text-xs text-slate-400">Fonctionne hors ligne. Les données restent sur cet appareil.</p>
      </div>
    </div>
  );
}
