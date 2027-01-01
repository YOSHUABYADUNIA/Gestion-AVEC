import { useMemo, useState, type FormEvent } from 'react';
import { Badge, Button, Card, EmptyState, Field, Modal, SelectInput, TextArea, TextInput } from '../components/ui';
import { getCreditStatus } from '../services/avecCalculator';
import { useApp } from '../store/AppStore';
import { PENALTY_TYPES, TRANSACTION_LABELS, type PenaltyType, type Transaction, type TransactionType } from '../types';
import { formatDate, formatMoney, memberName, todayInput, uid } from '../utils';

const MAIN_TYPES: TransactionType[] = ['expense', 'credit', 'savings', 'admin_fee', 'penalty'];

export function TransactionsPage() {
  const { data, activeAvec, metrics, addTransaction } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [repaymentCreditId, setRepaymentCreditId] = useState<string | null>(null);

  const [type, setType] = useState<TransactionType>('savings');
  const [memberId, setMemberId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayInput());
  const [reason, setReason] = useState('');
  const [direction, setDirection] = useState<'deposit' | 'withdrawal'>('deposit');
  const [depositDate, setDepositDate] = useState(todayInput());
  const [withdrawalDate, setWithdrawalDate] = useState('');
  const [startDate, setStartDate] = useState(todayInput());
  const [dueDate, setDueDate] = useState('');
  const [interestRate, setInterestRate] = useState('0');
  const [witnesses, setWitnesses] = useState('');
  const [collateral, setCollateral] = useState('');
  const [penaltyType, setPenaltyType] = useState<PenaltyType>('Retard');
  const [error, setError] = useState('');
  const [repaymentAmount, setRepaymentAmount] = useState('');
  const [repaymentDate, setRepaymentDate] = useState(todayInput());
  const [repaymentError, setRepaymentError] = useState('');

  const members = useMemo(
    () => data.members.filter((member) => member.avecId === activeAvec?.id),
    [data.members, activeAvec?.id],
  );
  const activeTransactions = useMemo(
    () => data.transactions.filter((transaction) => transaction.avecId === activeAvec?.id),
    [data.transactions, activeAvec?.id],
  );
  const history = activeTransactions
    .filter((transaction) => typeFilter === 'all' || transaction.type === typeFilter)
    .filter((transaction) => memberFilter === 'all' || transaction.memberId === memberFilter)
    .sort((a, b) => b.date.localeCompare(a.date));
  const selectedCredit = activeTransactions.find((transaction) => transaction.id === repaymentCreditId && transaction.type === 'credit');
  const selectedCreditStatus = selectedCredit && activeAvec
    ? getCreditStatus(selectedCredit, activeTransactions, activeAvec.interestMode)
    : null;

  function changeType(nextType: TransactionType) {
    setType(nextType);
    setError('');
    if (nextType === 'penalty' && penaltyType === 'Ponctualité') setAmount('0');
  }

  function changePenaltyType(nextType: PenaltyType) {
    setPenaltyType(nextType);
    if (nextType === 'Ponctualité') setAmount('0');
  }

  async function submitTransaction(event: FormEvent) {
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
      id: uid(),
      avecId: activeAvec.id,
      type,
      memberId: memberId || undefined,
      amount: type === 'penalty' && penaltyType === 'Ponctualité' ? 0 : numericAmount,
      date,
      createdAt: new Date().toISOString(),
    };

    if (type === 'expense') {
      if (!reason.trim()) {
        setError('Le motif de la dépense est obligatoire.');
        return;
      }
      if (numericAmount > metrics.totalAdminFees && !window.confirm('Les frais administratifs sont insuffisants. Continuer la dépense ?')) return;
      await addTransaction({ ...base, reason: reason.trim() });
    } else if (type === 'credit') {
      if (!startDate || !dueDate) {
        setError('Les dates de départ et de remboursement sont obligatoires.');
        return;
      }
      await addTransaction({
        ...base,
        date: startDate,
        startDate,
        dueDate,
        interestRate: Number(interestRate) || 0,
        interestAmount: Math.round(numericAmount * (Number(interestRate) || 0)) / 100,
        reason: reason.trim(),
        witnesses: witnesses.trim(),
        collateral: collateral.trim(),
      });
    } else if (type === 'savings') {
      const savingsDate = direction === 'deposit' ? depositDate : withdrawalDate || todayInput();
      await addTransaction({
        ...base,
        date: savingsDate,
        direction,
        depositDate,
        withdrawalDate: direction === 'withdrawal' ? withdrawalDate : undefined,
      });
    } else if (type === 'admin_fee') {
      await addTransaction(base);
    } else if (type === 'penalty') {
      await addTransaction({ ...base, penaltyType, amount: penaltyType === 'Ponctualité' ? 0 : numericAmount });
    }
    setShowForm(false);
    setError('');
    setAmount('');
    setReason('');
    setWitnesses('');
    setCollateral('');
  }

  async function submitRepayment(event: FormEvent) {
    event.preventDefault();
    if (!activeAvec || !selectedCredit || !selectedCreditStatus) return;
    const numericAmount = Number(repaymentAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setRepaymentError('Saisissez un montant de remboursement valide.');
      return;
    }
    if (numericAmount > selectedCreditStatus.outstanding && !window.confirm('Ce remboursement dépasse le solde dû. Continuer ?')) return;
    await addTransaction({
      id: uid(),
      avecId: activeAvec.id,
      type: 'repayment',
      memberId: selectedCredit.memberId,
      creditId: selectedCredit.id,
      amount: numericAmount,
      date: repaymentDate,
      createdAt: new Date().toISOString(),
    });
    setRepaymentCreditId(null);
    setRepaymentAmount('');
    setRepaymentError('');
  }

  if (!activeAvec || !metrics) {
    return <EmptyState title="Créer une AVEC d’abord" description="Les opérations sont enregistrées dans l’AVEC active." />;
  }

  const amountLabel = type === 'credit' ? 'Montant principal' : type === 'savings' && direction === 'withdrawal' ? 'Montant du retrait' : 'Montant';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Contributions</h1>
          <p className="text-sm text-slate-500">Opérations de {activeAvec.name}</p>
        </div>
        <Button onClick={() => setShowForm(true)}>+ Nouvelle opération</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <SelectInput value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as 'all' | TransactionType)} aria-label="Filtrer par type">
          <option value="all">Tous les types</option>
          {(Object.keys(TRANSACTION_LABELS) as TransactionType[]).map((item) => <option key={item} value={item}>{TRANSACTION_LABELS[item]}</option>)}
        </SelectInput>
        <SelectInput value={memberFilter} onChange={(event) => setMemberFilter(event.target.value)} aria-label="Filtrer par membre">
          <option value="all">Tous les membres</option>
          {members.map((member) => <option key={member.id} value={member.id}>{member.fullName}</option>)}
        </SelectInput>
      </div>

      {history.length === 0 ? (
        <EmptyState title="Aucune opération" description="Enregistrez une première opération ou modifiez les filtres." />
      ) : (
        <div className="space-y-3">
          {history.map((transaction) => {
            const status = transaction.type === 'credit' && activeAvec
              ? getCreditStatus(transaction, activeTransactions, activeAvec.interestMode)
              : null;
            return (
              <Card key={transaction.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={transaction.type === 'credit' ? 'blue' : transaction.type === 'expense' ? 'red' : 'green'}>
                        {TRANSACTION_LABELS[transaction.type]}
                      </Badge>
                      {transaction.penaltyType && <Badge tone="amber">{transaction.penaltyType}</Badge>}
                    </div>
                    <p className="mt-2 font-semibold text-slate-800">{transaction.type === 'expense' ? 'Dépense administrative' : memberName(members, transaction.memberId)}</p>
                    <p className="text-sm text-slate-500">
                      {formatDate(transaction.date)} · {transaction.reason || transaction.penaltyType || (transaction.direction === 'withdrawal' ? 'Retrait' : 'Dépôt')}
                    </p>
                    {status && (
                      <p className="mt-1 text-sm text-slate-500">
                        Reste dû : {formatMoney(status.outstanding, activeAvec.currency)} · {formatMoney(status.repaid, activeAvec.currency)} remboursé(s)
                        {status.late && <span className="ml-2 font-semibold text-red-600">Retard</span>}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-slate-900">{formatMoney(transaction.amount, activeAvec.currency)}</p>
                    {transaction.type === 'credit' && status && status.outstanding > 0 && (
                      <Button
                        variant="secondary"
                        className="mt-2 min-h-9 px-3 py-1 text-xs"
                        onClick={() => {
                          setRepaymentCreditId(transaction.id);
                          setRepaymentAmount(String(status.outstanding));
                          setRepaymentDate(todayInput());
                          setRepaymentError('');
                        }}
                      >
                        Rembourser
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {showForm && (
        <Modal title="Nouvelle opération" onClose={() => setShowForm(false)} wide>
          <form onSubmit={submitTransaction} className="space-y-4">
            <Field label="Type d’opération">
              <SelectInput value={type} onChange={(event) => changeType(event.target.value as TransactionType)}>
                {MAIN_TYPES.map((item) => <option key={item} value={item}>{TRANSACTION_LABELS[item]}</option>)}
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

            {(type === 'expense' || type === 'admin_fee' || type === 'penalty') && (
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

            {type === 'expense' && metrics.totalAdminFees < Number(amount || 0) && (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Attention : les frais administratifs disponibles sont inférieurs à cette dépense.</p>
            )}
            {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <Button type="submit" className="w-full">Enregistrer l’opération</Button>
          </form>
        </Modal>
      )}

      {selectedCredit && selectedCreditStatus && activeAvec && (
        <Modal title="Enregistrer un remboursement" onClose={() => setRepaymentCreditId(null)}>
          <div className="mb-4 rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
            <p className="font-semibold">{memberName(members, selectedCredit.memberId)}</p>
            <p>Reste dû : {formatMoney(selectedCreditStatus.outstanding, activeAvec.currency)}</p>
            <p>Échéance : {formatDate(selectedCredit.dueDate)}</p>
          </div>
          <form onSubmit={submitRepayment} className="space-y-4">
            <Field label="Montant remboursé"><TextInput autoFocus type="number" min="0.01" step="0.01" value={repaymentAmount} onChange={(event) => setRepaymentAmount(event.target.value)} required /></Field>
            <Field label="Date"><TextInput type="date" value={repaymentDate} onChange={(event) => setRepaymentDate(event.target.value)} required /></Field>
            {repaymentError && <p className="text-sm text-red-600">{repaymentError}</p>}
            <Button type="submit" className="w-full">Enregistrer le remboursement</Button>
          </form>
        </Modal>
      )}
    </div>
  );
}
