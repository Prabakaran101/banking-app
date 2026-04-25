import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { fmtCurrency, fmtDateTime, txBadge } from '../utils/format';
import Modal from '../components/Modal';

const fetchTx   = async (page) => { const { data } = await api.get(`/transactions?page=${page}&limit=20`); return data; };
const fetchAccs = async () => { const { data } = await api.get('/accounts'); return data; };

export default function Transactions() {
  const { user }     = useAuth();
  const qc           = useQueryClient();
  const [page, setPage]   = useState(1);
  const [modal, setModal] = useState(null); // 'transfer' | 'withdraw' | 'deposit'
  const [form, setForm]   = useState({});

  const { data: txData, isLoading } = useQuery({ queryKey: ['transactions', page], queryFn: () => fetchTx(page) });
  const { data: accs = [] }         = useQuery({ queryKey: ['accounts'],            queryFn: fetchAccs });

  const mutation = useMutation({
    mutationFn: (payload) => api.post(`/transactions/${modal}`, payload),
    onSuccess: (_, vars) => {
      toast.success(`${modal.charAt(0).toUpperCase() + modal.slice(1)} successful!`);
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setModal(null); setForm({});
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Transaction failed'),
  });

  const myAccs = accs.filter(a => a.status === 'active');

  const handleSubmit = (e) => {
    e.preventDefault();
    const amt = parseFloat(form.amount);
    if (!amt || amt <= 0) return toast.error('Enter a valid amount');
    mutation.mutate({ ...form, amount: amt });
  };

  const fc = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <div className="page-wrap fade-up">
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1.5rem', flexWrap:'wrap', gap:10 }}>
        <h1 className="page-title" style={{ margin:0 }}>Transactions</h1>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          <button className="btn btn-outline btn-sm" onClick={() => { setModal('withdraw'); setForm({}); }}>Withdraw</button>
          <button className="btn btn-outline btn-sm" onClick={() => { setModal('transfer'); setForm({}); }}>Transfer</button>
          {(user.role === 'admin' || user.role === 'manager') && (
            <button className="btn btn-primary btn-sm" onClick={() => { setModal('deposit'); setForm({}); }}>Deposit</button>
          )}
        </div>
      </div>

      <div className="card">
        {isLoading ? (
          <div style={{ padding:'2rem', textAlign:'center', color:'var(--text-3)' }}>Loading…</div>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Reference</th>
                    <th>Type</th>
                    <th>From</th>
                    <th>To</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {txData?.data?.length === 0 && (
                    <tr><td colSpan={7} style={{ textAlign:'center', color:'var(--text-3)', padding:'2rem' }}>No transactions found</td></tr>
                  )}
                  {txData?.data?.map(tx => (
                    <tr key={tx.id}>
                      <td style={{ fontSize:'0.83rem', color:'var(--text-2)', whiteSpace:'nowrap' }}>{fmtDateTime(tx.created_at)}</td>
                      <td style={{ fontSize:'0.78rem', fontFamily:'monospace', color:'var(--text-3)' }}>{tx.transaction_ref?.slice(0,8)}…</td>
                      <td><span className={`badge ${txBadge(tx.transaction_type)}`}>{tx.transaction_type}</span></td>
                      <td style={{ fontSize:'0.85rem' }}>{tx.from_account_number || '—'}</td>
                      <td style={{ fontSize:'0.85rem' }}>{tx.to_account_number   || '—'}</td>
                      <td style={{ fontWeight:600 }}>{fmtCurrency(tx.amount)}</td>
                      <td><span className={`badge badge-${tx.status === 'completed' ? 'success' : tx.status === 'failed' ? 'danger' : 'warning'}`}>{tx.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {txData?.pages > 1 && (
              <div style={{ display:'flex', justifyContent:'center', alignItems:'center', gap:12, padding:'1rem' }}>
                <button className="btn btn-outline btn-sm" disabled={page===1} onClick={() => setPage(p => p-1)}>← Prev</button>
                <span style={{ fontSize:'0.85rem', color:'var(--text-2)' }}>Page {page} of {txData.pages}</span>
                <button className="btn btn-outline btn-sm" disabled={page===txData.pages} onClick={() => setPage(p => p+1)}>Next →</button>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Modals ── */}
      <Modal open={!!modal} onClose={() => { setModal(null); setForm({}); }}
             title={modal === 'transfer' ? 'Transfer funds' : modal === 'deposit' ? 'Make a deposit' : 'Withdraw funds'}>
        <form onSubmit={handleSubmit} style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>

          {/* Source account (withdraw / transfer) */}
          {(modal === 'withdraw' || modal === 'transfer') && (
            <div className="form-group">
              <label className="form-label">From account</label>
              <select value={form.account_id||''} onChange={fc('account_id')} required>
                <option value="">Select account</option>
                {myAccs.map(a => (
                  <option key={a.id} value={a.id}>{a.account_number} — {fmtCurrency(a.balance)}</option>
                ))}
              </select>
            </div>
          )}

          {/* Deposit target */}
          {modal === 'deposit' && (
            <div className="form-group">
              <label className="form-label">To account</label>
              <select value={form.account_id||''} onChange={fc('account_id')} required>
                <option value="">Select account</option>
                {accs.filter(a=>a.status==='active').map(a => (
                  <option key={a.id} value={a.id}>{a.account_number} ({a.full_name})</option>
                ))}
              </select>
            </div>
          )}

          {/* Transfer from + to */}
          {modal === 'transfer' && (
            <div className="form-group">
              <label className="form-label">Destination account number</label>
              <input placeholder="SCBK0001XXXXXX" value={form.to_account_number||''} onChange={fc('to_account_number')} required />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Amount (USD)</label>
            <input type="number" min="0.01" step="0.01" placeholder="0.00" value={form.amount||''} onChange={fc('amount')} required />
          </div>

          <div className="form-group">
            <label className="form-label">Description (optional)</label>
            <input placeholder="e.g. Rent payment" value={form.description||''} onChange={fc('description')} />
          </div>

          <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
            {mutation.isPending ? <span className="spin-icon">⟳</span> : null}
            {mutation.isPending ? 'Processing…' : 'Confirm'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
