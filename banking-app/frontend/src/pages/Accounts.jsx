import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { fmtCurrency, fmtDate } from '../utils/format';
import Modal from '../components/Modal';

const fetchAccounts = async () => { const { data } = await api.get('/accounts'); return data; };
const fetchUsers    = async () => { const { data } = await api.get('/users');    return data; };

export default function Accounts() {
  const { user } = useAuth();
  const qc       = useQueryClient();
  const [modal, setModal] = useState(false);
  const [form,  setForm]  = useState({ user_id:'', account_type:'savings', initial_balance:'' });

  const { data: accounts = [], isLoading } = useQuery({ queryKey:['accounts'], queryFn: fetchAccounts });
  const { data: users    = [] }            = useQuery({ queryKey:['users'],    queryFn: fetchUsers,
    enabled: user.role !== 'customer' });

  const createMut = useMutation({
    mutationFn: (d) => api.post('/accounts', d),
    onSuccess: () => { toast.success('Account created'); qc.invalidateQueries({ queryKey:['accounts'] }); setModal(false); },
    onError:   (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/accounts/${id}/status`, { status }),
    onSuccess: () => { toast.success('Status updated'); qc.invalidateQueries({ queryKey:['accounts'] }); },
    onError:   (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const fc = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <div className="page-wrap fade-up">
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1.5rem', flexWrap:'wrap', gap:10 }}>
        <h1 className="page-title" style={{ margin:0 }}>Accounts</h1>
        {(user.role === 'admin' || user.role === 'manager') && (
          <button className="btn btn-primary btn-sm" onClick={() => setModal(true)}>+ New account</button>
        )}
      </div>

      <div className="card">
        {isLoading ? (
          <div style={{ padding:'2rem', textAlign:'center', color:'var(--text-3)' }}>Loading…</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Account number</th>
                  {user.role !== 'customer' && <th>Customer</th>}
                  <th>Type</th>
                  <th>Balance</th>
                  <th>Currency</th>
                  <th>Status</th>
                  <th>Opened</th>
                  {user.role !== 'customer' && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {accounts.length === 0 && (
                  <tr><td colSpan={8} style={{ textAlign:'center', color:'var(--text-3)', padding:'2rem' }}>No accounts found</td></tr>
                )}
                {accounts.map(acc => (
                  <tr key={acc.id}>
                    <td style={{ fontFamily:'monospace', fontSize:'0.85rem' }}>{acc.account_number}</td>
                    {user.role !== 'customer' && <td>{acc.full_name}<br/><span style={{ fontSize:'0.75rem', color:'var(--text-3)' }}>{acc.email}</span></td>}
                    <td style={{ textTransform:'capitalize' }}>{acc.account_type.replace('_',' ')}</td>
                    <td style={{ fontWeight:600 }}>{fmtCurrency(acc.balance)}</td>
                    <td>{acc.currency}</td>
                    <td><span className={`badge badge-${acc.status === 'active' ? 'success' : acc.status === 'frozen' ? 'warning' : 'danger'}`}>{acc.status}</span></td>
                    <td style={{ fontSize:'0.83rem', color:'var(--text-2)' }}>{fmtDate(acc.created_at)}</td>
                    {user.role !== 'customer' && (
                      <td>
                        {acc.status === 'active'
                          ? <button className="btn btn-sm btn-outline" style={{ color:'var(--warning)', borderColor:'var(--warning)' }}
                              onClick={() => statusMut.mutate({ id:acc.id, status:'frozen' })}>Freeze</button>
                          : acc.status === 'frozen'
                          ? <button className="btn btn-sm btn-outline"
                              onClick={() => statusMut.mutate({ id:acc.id, status:'active' })}>Unfreeze</button>
                          : null}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title="Create new account">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate({ ...form, initial_balance: parseFloat(form.initial_balance)||0 }); }}
              style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
          <div className="form-group">
            <label className="form-label">Customer</label>
            <select value={form.user_id} onChange={fc('user_id')} required>
              <option value="">Select customer</option>
              {users.filter(u => u.role === 'customer').map(u => (
                <option key={u.id} value={u.id}>{u.full_name} — {u.email}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Account type</label>
            <select value={form.account_type} onChange={fc('account_type')}>
              {['savings','current','fixed_deposit'].map(t => <option key={t} value={t}>{t.replace('_',' ')}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Initial balance (USD)</label>
            <input type="number" min="0" step="0.01" placeholder="0.00" value={form.initial_balance} onChange={fc('initial_balance')} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={createMut.isPending}>
            {createMut.isPending ? 'Creating…' : 'Create account'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
