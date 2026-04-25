import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { fmtDate } from '../utils/format';

export default function Users() {
  const qc = useQueryClient();
  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.get('/users').then(r => r.data)
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, is_active }) => api.patch(`/users/${id}/status`, { is_active }),
    onSuccess: () => { toast.success('User status updated'); qc.invalidateQueries({ queryKey:['users'] }); },
    onError:   (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  return (
    <div className="page-wrap fade-up">
      <h1 className="page-title">Users</h1>
      <div className="card">
        {isLoading ? (
          <div style={{ padding:'2rem', textAlign:'center', color:'var(--text-3)' }}>Loading…</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Phone</th>
                  <th>Accounts</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td style={{ fontWeight:500 }}>{u.full_name}</td>
                    <td style={{ color:'var(--text-2)', fontSize:'0.875rem' }}>{u.email}</td>
                    <td><span className={`badge badge-${u.role === 'admin' ? 'danger' : u.role === 'manager' ? 'warning' : 'info'}`}>{u.role}</span></td>
                    <td style={{ color:'var(--text-2)', fontSize:'0.85rem' }}>{u.phone || '—'}</td>
                    <td style={{ textAlign:'center' }}>{u.account_count}</td>
                    <td><span className={`badge badge-${u.is_active ? 'success' : 'neutral'}`}>{u.is_active ? 'active' : 'inactive'}</span></td>
                    <td style={{ fontSize:'0.83rem', color:'var(--text-2)' }}>{fmtDate(u.created_at)}</td>
                    <td>
                      {u.role !== 'admin' && (
                        <button
                          className={`btn btn-sm ${u.is_active ? 'btn-danger' : 'btn-outline'}`}
                          onClick={() => toggleMut.mutate({ id:u.id, is_active: !u.is_active })}
                          disabled={toggleMut.isPending}
                        >
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
