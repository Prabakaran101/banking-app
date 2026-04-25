import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { fmtCurrency, fmtDate, txBadge } from '../utils/format';
import './Dashboard.css';

const fetchDashboard = async () => {
  const { data } = await api.get('/dashboard');
  return data;
};

export default function Dashboard() {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: fetchDashboard });

  if (isLoading) return <DashSkeleton />;

  return user.role === 'customer'
    ? <CustomerDash data={data} user={user} />
    : <ManagerDash  data={data} />;
}

/* ─── Customer Dashboard ─── */
function CustomerDash({ data, user }) {
  return (
    <div className="page-wrap fade-up">
      <div className="dash-greeting">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>
            Good day, {user.full_name.split(' ')[0]} 👋
          </h1>
          <p style={{ color: 'var(--text-2)', fontSize: '0.9rem' }}>
            Here's a summary of your finances
          </p>
        </div>
      </div>

      {/* Total balance */}
      <div className="balance-hero">
        <p className="balance-label">Total balance across all accounts</p>
        <p className="balance-amount">{fmtCurrency(data.totalBalance)}</p>
      </div>

      {/* Accounts */}
      <h2 className="section-title">Your accounts</h2>
      <div className="accounts-grid">
        {data.accounts.map(acc => (
          <div key={acc.id} className="account-card">
            <div className="acc-top">
              <div>
                <div className="acc-type">{acc.account_type.replace('_',' ')}</div>
                <div className="acc-number">{acc.account_number}</div>
              </div>
              <span className={`badge badge-${acc.status === 'active' ? 'success' : 'danger'}`}>
                {acc.status}
              </span>
            </div>
            <div className="acc-balance">{fmtCurrency(acc.balance)}</div>
            <div className="acc-currency">{acc.currency}</div>
          </div>
        ))}
      </div>

      {/* Recent transactions */}
      <h2 className="section-title" style={{ marginTop: '2rem' }}>Recent transactions</h2>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.recentTransactions.length === 0 && (
                <tr><td colSpan={5} style={{ textAlign:'center', color:'var(--text-3)', padding:'2rem' }}>No transactions yet</td></tr>
              )}
              {data.recentTransactions.map(tx => (
                <tr key={tx.id}>
                  <td style={{ color:'var(--text-2)', fontSize:'0.85rem' }}>{fmtDate(tx.created_at)}</td>
                  <td><span className={`badge ${txBadge(tx.transaction_type)}`}>{tx.transaction_type}</span></td>
                  <td>{tx.description || '—'}</td>
                  <td style={{ fontWeight:600 }}>{fmtCurrency(tx.amount)}</td>
                  <td><span className={`badge badge-${tx.status === 'completed' ? 'success' : 'warning'}`}>{tx.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Loans */}
      {data.loans.length > 0 && (
        <>
          <h2 className="section-title" style={{ marginTop: '2rem' }}>Active loans</h2>
          <div className="accounts-grid">
            {data.loans.map(loan => (
              <div key={loan.id} className="card" style={{ padding:'1.25rem' }}>
                <div className="acc-type" style={{ marginBottom:8 }}>{loan.loan_type} loan</div>
                <div style={{ fontSize:'1.25rem', fontWeight:600 }}>{fmtCurrency(loan.principal)}</div>
                <div style={{ color:'var(--text-2)', fontSize:'0.85rem', marginTop:4 }}>
                  EMI: {fmtCurrency(loan.emi_amount)} / mo · {loan.tenure_months} months
                </div>
                <span className={`badge badge-${loan.status === 'active' ? 'success' : loan.status === 'pending' ? 'warning' : 'info'}`}
                      style={{ marginTop:8 }}>
                  {loan.status}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ─── Manager / Admin Dashboard ─── */
function ManagerDash({ data }) {
  const stats = [
    { label: 'Total customers',  value: data.totalUsers,    icon: '◉', color: '#3b82f6' },
    { label: 'Total accounts',   value: data.totalAccounts, icon: '▣', color: '#0e9f6e' },
    { label: 'Total deposits',   value: fmtCurrency(data.totalDeposits), icon: '⊕', color: '#c9a84c', big: true },
    { label: 'Pending loans',    value: data.pendingLoans,  icon: '◎', color: '#c27803' },
  ];

  return (
    <div className="page-wrap fade-up">
      <h1 className="page-title">Manager Overview</h1>

      <div className="stats-grid">
        {stats.map(s => (
          <div key={s.label} className="stat-card">
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:8 }}>
              <span className="stat-label">{s.label}</span>
              <span style={{ fontSize:'1.3rem', color: s.color }}>{s.icon}</span>
            </div>
            <div className={`stat-value ${s.big ? 'stat-value-sm' : ''}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Chart */}
      {data.monthlyTx.length > 0 && (
        <div className="card" style={{ padding:'1.5rem', marginTop:'1.5rem' }}>
          <h2 className="section-title">Monthly transaction volume (last 6 months)</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.monthlyTx} margin={{ top:0, right:0, bottom:0, left:10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="month" tick={{ fontSize:12 }} />
              <YAxis tick={{ fontSize:12 }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
              <Tooltip formatter={v => [`$${Number(v).toLocaleString()}`, 'Volume']} />
              <Bar dataKey="volume" fill="var(--navy)" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Recent users */}
      <h2 className="section-title" style={{ marginTop:'2rem' }}>Recent registrations</h2>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th></tr>
            </thead>
            <tbody>
              {data.recentUsers.map(u => (
                <tr key={u.id}>
                  <td style={{ fontWeight:500 }}>{u.full_name}</td>
                  <td style={{ color:'var(--text-2)' }}>{u.email}</td>
                  <td><span className={`badge badge-${u.role === 'admin' ? 'danger' : u.role === 'manager' ? 'warning' : 'info'}`}>{u.role}</span></td>
                  <td><span className={`badge badge-${u.is_active ? 'success' : 'neutral'}`}>{u.is_active ? 'active' : 'inactive'}</span></td>
                  <td style={{ color:'var(--text-2)', fontSize:'0.85rem' }}>{fmtDate(u.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function DashSkeleton() {
  return (
    <div className="page-wrap">
      <div className="skeleton" style={{ height:40, width:280, marginBottom:24 }} />
      <div className="stats-grid">
        {[1,2,3,4].map(i => <div key={i} className="skeleton stat-card" style={{ height:100 }} />)}
      </div>
    </div>
  );
}
