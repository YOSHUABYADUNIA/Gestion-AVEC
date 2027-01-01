import { useMemo, useState, type FormEvent } from 'react';
import { TransactionFormModal } from '../components/TransactionFormModal';
import { Badge, Button, Card, EmptyState, Field, Modal, SelectInput, TextInput } from '../components/ui';
import { getCreditStatus } from '../services/avecCalculator';
import { useApp } from '../store/AppStore';
import { TRANSACTION_LABELS, type Transaction, type TransactionType } from '../types';
import { formatDate, formatMoney, memberName, todayInput, uid } from '../utils';

export function TransactionsPage() {
  const { data, activeAvec, metrics, addTransaction, updateTransaction, deleteTransaction } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [repaymentCreditId, setRepaymentCreditId] = useState<string | null>(null);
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

  function closeForm() {
    setShowForm(false);
    setEditingTransaction(null);
  }

  async function saveOperation(operation: Transaction) {
    if (editingTransaction) await updateTransaction(operation);
    else await addTransaction(operation);
  }

  async function removeOperation(transaction: Transaction) {
    const warning = transaction.type === 'credit' ? ' Les remboursements liés seront également supprimés.' : '';
    if (!window.confirm(`Supprimer cette opération ?${warning}`)) return;
    await deleteTransaction(transaction.id);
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Contributions</h1>
          <p className="text-sm text-slate-500">Opérations de {activeAvec.name}</p>
        </div>
        <Button onClick={() => { setEditingTransaction(null); setShowForm(true); }}>+ Nouvelle opération</Button>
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
            const status = transaction.type === 'credit'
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
                  <p className="text-lg font-bold text-slate-900">{formatMoney(transaction.amount, activeAvec.currency)}</p>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <Button variant="ghost" className="min-h-9 px-2 py-1 text-xs" onClick={() => { setEditingTransaction(transaction); setShowForm(true); }}>Modifier</Button>
                  <Button variant="ghost" className="min-h-9 px-2 py-1 text-xs text-red-600" onClick={() => removeOperation(transaction)}>Supprimer</Button>
                  {transaction.type === 'credit' && status && status.outstanding > 0 && (
                    <Button
                      variant="secondary"
                      className="min-h-9 px-3 py-1 text-xs"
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
              </Card>
            );
          })}
        </div>
      )}

      {showForm && (
        <TransactionFormModal initial={editingTransaction} onClose={closeForm} onSave={saveOperation} />
      )}

      {selectedCredit && selectedCreditStatus && (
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
