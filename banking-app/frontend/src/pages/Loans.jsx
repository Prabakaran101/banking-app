import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { fmtCurrency, fmtDate } from '../utils/format';
import Modal from '../components/Modal';

const RATES = { personal: 9.5, home: 7.2, auto: 8.0, education: 6.5 };

const calcEMI = (principal, type, months) => {
  const r = RATES[type] / 1200;
  if (!r || !months || !principal) return 0;
  return (principal * r * Math.pow(1+r, months)) / (Math.pow(1+r, months) - 1);
};

export default function Loans() {
  const { user }  = useAuth();
  const qc        = useQueryClient();
  const [modal, setModal] = useState(false);
  const [form,  setForm]  = useState({ account_id:'', loan_type:'personal', principal:'', tenure_months:'' });

  const { data: loans    = [], isLoading } = useQuery({ queryKey:['loans'],    queryFn: () => api.get('/loans').then(r => r.data) });
  const { data: accounts = [] }            = useQuery({ queryKey:['accounts'], queryFn: () => api.get('/accounts').then(r => r.data) });

  const applyMut = useMutation({
    mutationFn: (d) => api.post('/loans', d),
    onSuccess: (res) => {
      toast.success(`Loan application submitted! EMI: ${fmtCurrency(res.data.emi)}/mo`);
      qc.invalidateQueries({ queryKey:['loans'] });
      setModal(false); setForm({ account_id:'', loan_type:'personal', principal:'', tenure_months:'' });
    },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/loans/${id}/status`, { status }),
    onSuccess: (_, vars) => { toast.success(`Loan ${vars.status}`); qc.invalidateQueries({ queryKey:['loans'] }); },
    onError:   (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const fc      = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));
  const myAccs  = accounts.filter(a => a.status === 'active' && (user.role !== 'customer' || a.user_id === user.id));
  const emi     = calcEMI(parseFloat(form.principal), form.loan_type, parseInt(form.tenure_months));

  const statusColor = { pending:'warning', approved:'info', active:'success', closed:'neutral', rejected:'danger' };

  return (
    <div className="page-wrap fade-up">
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1.5rem', flexWrap:'wrap', gap:10 }}>
        <h1 className="page-title" style={{ margin:0 }}>Loans</h1>
        <button className="btn btn-primary btn-sm" onClick={() => setModal(true)}>+ Apply for loan</button>
      </div>

      <div className="card">
        {isLoading ? (
          <div style={{ padding:'2rem', textAlign:'center', color:'var(--text-3)' }}>Loading…</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  {user.role !== 'customer' && <th>Customer</th>}
                  <th>Principal</th>
                  <th>Rate %</th>
                  <th>Tenure</th>
                  <th>EMI / mo</th>
                  <th>Status</th>
                  <th>Applied</th>
                  {(user.role === 'admin' || user.role === 'manager') && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {loans.length === 0 && (
                  <tr><td colSpan={9} style={{ textAlign:'center', color:'var(--text-3)', padding:'2rem' }}>No loans found</td></tr>
                )}
                {loans.map(loan => (
                  <tr key={loan.id}>
                    <td style={{ textTransform:'capitalize', fontWeight:500 }}>{loan.loan_type}</td>
                    {user.role !== 'customer' && <td>{loan.full_name}<br/><span style={{ fontSize:'0.75rem', color:'var(--text-3)' }}>{loan.account_number}</span></td>}
                    <td style={{ fontWeight:600 }}>{fmtCurrency(loan.principal)}</td>
                    <td>{loan.interest_rate}%</td>
                    <td>{loan.tenure_months} mo</td>
                    <td>{fmtCurrency(loan.emi_amount)}</td>
                    <td><span className={`badge badge-${statusColor[loan.status]||'neutral'}`}>{loan.status}</span></td>
                    <td style={{ fontSize:'0.83rem', color:'var(--text-2)' }}>{fmtDate(loan.created_at)}</td>
                    {(user.role === 'admin' || user.role === 'manager') && (
                      <td>
                        {loan.status === 'pending' && (
                          <div style={{ display:'flex', gap:4 }}>
                            <button className="btn btn-sm" style={{ background:'var(--success)', color:'#fff', padding:'3px 10px' }}
                              onClick={() => updateMut.mutate({ id:loan.id, status:'approved' })}>Approve</button>
                            <button className="btn btn-sm btn-danger" style={{ padding:'3px 10px' }}
                              onClick={() => updateMut.mutate({ id:loan.id, status:'rejected' })}>Reject</button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title="Apply for a loan">
        <form onSubmit={(e) => { e.preventDefault(); applyMut.mutate({ ...form, principal: parseFloat(form.principal), tenure_months: parseInt(form.tenure_months) }); }}
              style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
          <div className="form-group">
            <label className="form-label">Account</label>
            <select value={form.account_id} onChange={fc('account_id')} required>
              <option value="">Select account</option>
              {myAccs.map(a => <option key={a.id} value={a.id}>{a.account_number} — {fmtCurrency(a.balance)}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Loan type</label>
            <select value={form.loan_type} onChange={fc('loan_type')}>
              {Object.entries(RATES).map(([k,v]) => <option key={k} value={k}>{k.charAt(0).toUpperCase()+k.slice(1)} ({v}% p.a.)</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Principal amount (USD)</label>
            <input type="number" min="1000" step="100" placeholder="50000" value={form.principal} onChange={fc('principal')} required />
          </div>
          <div className="form-group">
            <label className="form-label">Tenure (months)</label>
            <input type="number" min="6" max="360" step="6" placeholder="36" value={form.tenure_months} onChange={fc('tenure_months')} required />
          </div>
          {emi > 0 && (
            <div style={{ background:'var(--surface-2)', borderRadius:'var(--radius)', padding:'10px 14px', fontSize:'0.875rem' }}>
              Estimated EMI: <strong>{fmtCurrency(emi)} / month</strong>
            </div>
          )}
          <button type="submit" className="btn btn-primary" disabled={applyMut.isPending}>
            {applyMut.isPending ? 'Submitting…' : 'Submit application'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
