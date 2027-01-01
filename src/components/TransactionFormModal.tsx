import { useState, type FormEvent } from 'react';
import { useApp } from '../store/AppStore';
import { PENALTY_TYPES, TRANSACTION_LABELS, type PenaltyType, type Transaction, type TransactionType } from '../types';
import { todayInput, uid } from '../utils';
import { Field, Modal, SelectInput, TextArea, TextInput, Button } from './ui';

const MAIN_TYPES: TransactionType[] = ['expense', 'credit', 'savings', 'admin_fee', 'penalty'];
const ALL_TYPES = Object.keys(TRANSACTION_LABELS) as TransactionType[];

interface TransactionFormModalProps {
  initial?: Transaction | null;
  onClose: () => void;
  onSave: (transaction: Transaction) => Promise<void>;
}

export function TransactionFormModal({ initial, onClose, onSave }: TransactionFormModalProps) {
  const { activeAvec, metrics, data } = useApp();
  const [type, setType] = useState<TransactionType>(initial?.type ?? 'savings');
  const [memberId, setMemberId] = useState(initial?.memberId ?? '');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [date, setDate] = useState(initial?.date ?? todayInput());
  const [reason, setReason] = useState(initial?.reason ?? '');
  const [direction, setDirection] = useState<'deposit' | 'withdrawal'>(initial?.direction ?? 'deposit');
  const [depositDate, setDepositDate] = useState(initial?.depositDate ?? initial?.date ?? todayInput());
  const [withdrawalDate, setWithdrawalDate] = useState(initial?.withdrawalDate ?? '');
  const [startDate, setStartDate] = useState(initial?.startDate ?? initial?.date ?? todayInput());
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? '');
  const [interestRate, setInterestRate] = useState(String(initial?.interestRate ?? 0));
  const [witnesses, setWitnesses] = useState(initial?.witnesses ?? '');
  const [collateral, setCollateral] = useState(initial?.collateral ?? '');
  const [penaltyType, setPenaltyType] = useState<PenaltyType>(initial?.penaltyType ?? 'Retard');
  const [creditId, setCreditId] = useState(initial?.creditId ?? '');
  const [error, setError] = useState('');

  if (!activeAvec || !metrics) return null;
  const members = data.members.filter((member) => member.avecId === activeAvec.id);
  const credits = data.transactions.filter((transaction) => transaction.avecId === activeAvec.id && transaction.type === 'credit');
  const typeOptions = initial ? ALL_TYPES : MAIN_TYPES;
  const availableAdmin = metrics.totalAdminFees + (initial?.type === 'expense' ? initial.amount : 0);
  const amountLabel = type === 'credit' ? 'Montant principal' : type === 'savings' && direction === 'withdrawal' ? 'Montant du retrait' : 'Montant';

  function changePenaltyType(nextType: PenaltyType) {
    setPenaltyType(nextType);
    if (nextType === 'Ponctualité') setAmount('0');
  }

  function changeCredit(nextCreditId: string) {
    setCreditId(nextCreditId);
    const credit = credits.find((item) => item.id === nextCreditId);
    if (credit?.memberId) setMemberId(credit.memberId);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!activeAvec || !metrics) return;
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 0 || (type !== 'penalty' && numericAmount <= 0)) {
      setError('Saisissez un montant valide.');
      return;
    }
    if (type !== 'expense' && !memberId) {
      setError('Sélectionnez un membre.');
      return;
    }
    const base: Transaction = {
      id: initial?.id ?? uid(),
      avecId: activeAvec.id,
      type,
      memberId: type === 'expense' ? undefined : memberId || undefined,
      amount: type === 'penalty' && penaltyType === 'Ponctualité' ? 0 : numericAmount,
      date,
      createdAt: initial?.createdAt ?? new Date().toISOString(),
    };
    let operation: Transaction;

    if (type === 'expense') {
      if (!reason.trim()) {
        setError('Le motif de la dépense est obligatoire.');
        return;
      }
      if (numericAmount > availableAdmin && !window.confirm('Les frais administratifs sont insuffisants. Continuer la dépense ?')) return;
      operation = { ...base, reason: reason.trim() };
    } else if (type === 'credit') {
      if (!startDate || !dueDate) {
        setError('Les dates de départ et de remboursement sont obligatoires.');
        return;
      }
      operation = {
        ...base,
        date: startDate,
        startDate,
        dueDate,
        interestRate: Number(interestRate) || 0,
        interestAmount: Math.round(numericAmount * (Number(interestRate) || 0)) / 100,
        reason: reason.trim(),
        witnesses: witnesses.trim(),
        collateral: collateral.trim(),
      };
    } else if (type === 'savings') {
      operation = {
        ...base,
        date: direction === 'deposit' ? depositDate : withdrawalDate || todayInput(),
        direction,
        depositDate,
        withdrawalDate: direction === 'withdrawal' ? withdrawalDate : undefined,
      };
    } else if (type === 'admin_fee') {
      operation = base;
    } else if (type === 'penalty') {
      operation = { ...base, penaltyType, amount: penaltyType === 'Ponctualité' ? 0 : numericAmount };
    } else {
      if (!creditId) {
        setError('Sélectionnez le crédit remboursé.');
        return;
      }
      operation = { ...base, creditId };
    }

    await onSave(operation);
    onClose();
  }

  return (
    <Modal title={initial ? 'Modifier l’opération' : 'Nouvelle opération'} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Type d’opération">
          <SelectInput value={type} onChange={(event) => setType(event.target.value as TransactionType)}>
            {typeOptions.map((item) => <option key={item} value={item}>{TRANSACTION_LABELS[item]}</option>)}
          </SelectInput>
        </Field>

        {type !== 'expense' && (
          <Field label="Membre">
            <SelectInput value={memberId} onChange={(event) => setMemberId(event.target.value)} required>
              <option value="">Sélectionner un membre</option>
              {members.map((member) => <option key={member.id} value={member.id}>{member.fullName} ({member.uniqueId})</option>)}
            </SelectInput>
          </Field>
        )}

        {type === 'repayment' && (
          <Field label="Crédit remboursé">
            <SelectInput value={creditId} onChange={(event) => changeCredit(event.target.value)} required>
              <option value="">Sélectionner un crédit</option>
              {credits.map((credit) => <option key={credit.id} value={credit.id}>{credit.reason || 'Crédit'} · {credit.date}</option>)}
            </SelectInput>
          </Field>
        )}

        {type === 'savings' && (
          <Field label="Sens de l’opération">
            <SelectInput value={direction} onChange={(event) => setDirection(event.target.value as 'deposit' | 'withdrawal')}>
              <option value="deposit">Dépôt</option>
              <option value="withdrawal">Retrait</option>
            </SelectInput>
          </Field>
        )}

        <Field label={amountLabel}>
          <TextInput type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required={type !== 'penalty'} />
        </Field>

        {(type === 'expense' || type === 'admin_fee' || type === 'penalty' || type === 'repayment') && (
          <Field label="Date"><TextInput type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></Field>
        )}

        {(type === 'expense' || type === 'credit') && (
          <Field label={type === 'expense' ? 'Motif' : 'Motif du crédit'}>
            <TextInput value={reason} onChange={(event) => setReason(event.target.value)} required={type === 'expense'} />
          </Field>
        )}

        {type === 'credit' && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date de départ"><TextInput type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required /></Field>
              <Field label="Date de remboursement"><TextInput type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} required /></Field>
              <Field label="Taux d’intérêt (%)"><TextInput type="number" min="0" step="0.01" value={interestRate} onChange={(event) => setInterestRate(event.target.value)} /></Field>
            </div>
            <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800">
              Intérêts comptabilisés {activeAvec.interestMode === 'origination' ? 'à l’octroi' : 'au remboursement'} selon les paramètres de l’AVEC.
            </p>
            <Field label="Témoins"><TextInput value={witnesses} onChange={(event) => setWitnesses(event.target.value)} /></Field>
            <Field label="Gage / garantie"><TextArea rows={2} value={collateral} onChange={(event) => setCollateral(event.target.value)} /></Field>
          </>
        )}

        {type === 'savings' && direction === 'deposit' && (
          <Field label="Date de dépôt"><TextInput type="date" value={depositDate} onChange={(event) => setDepositDate(event.target.value)} required /></Field>
        )}
        {type === 'savings' && direction === 'withdrawal' && (
          <Field label="Date de retrait (optionnel)"><TextInput type="date" value={withdrawalDate} onChange={(event) => setWithdrawalDate(event.target.value)} /></Field>
        )}

        {type === 'penalty' && (
          <>
            <Field label="Type de pénalité">
              <SelectInput value={penaltyType} onChange={(event) => changePenaltyType(event.target.value as PenaltyType)}>
                {PENALTY_TYPES.map((item) => <option key={item}>{item}</option>)}
              </SelectInput>
            </Field>
            {penaltyType === 'Ponctualité' && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Bonus de ponctualité : montant par défaut à 0, sans fausser les intérêts.</p>}
          </>
        )}

        {type === 'expense' && availableAdmin < numericAmountOrZero(amount) && (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Attention : les frais administratifs disponibles sont inférieurs à cette dépense.</p>
        )}
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Button type="submit" className="w-full">{initial ? 'Enregistrer les modifications' : 'Enregistrer l’opération'}</Button>
      </form>
    </Modal>
  );
}

function numericAmountOrZero(value: string): number {
  return Number(value) || 0;
}
