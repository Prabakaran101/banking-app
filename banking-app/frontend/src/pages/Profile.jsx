import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { fmtDate } from '../utils/format';

export default function Profile() {
  const { user: authUser } = useAuth();
  const qc = useQueryClient();
  const [form, setForm]     = useState({ full_name:'', phone:'', address:'' });
  const [editing, setEditing] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ['profile'],
    queryFn: () => api.get('/users/profile').then(r => r.data),
  });

  useEffect(() => {
    if (profile) setForm({ full_name: profile.full_name, phone: profile.phone||'', address: profile.address||'' });
  }, [profile]);

  const updateMut = useMutation({
    mutationFn: (d) => api.put('/users/profile', d),
    onSuccess: () => {
      toast.success('Profile updated');
      qc.invalidateQueries({ queryKey:['profile'] });
      setEditing(false);
    },
    onError: (e) => toast.error(e.response?.data?.error || 'Failed'),
  });

  const fc = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <div className="page-wrap fade-up" style={{ maxWidth:600 }}>
      <h1 className="page-title">My Profile</h1>
      {profile && (
        <div className="card" style={{ padding:'2rem' }}>
          <div style={{ display:'flex', alignItems:'center', gap:'1rem', marginBottom:'1.75rem' }}>
            <div style={{
              width:64, height:64, borderRadius:'50%',
              background:'var(--navy)', color:' var(--gold)',
              display:'flex', alignItems:'center', justifyContent:'center',
              fontSize:'1.5rem', fontWeight:700, flexShrink:0
            }}>
              {profile.full_name?.[0]}
            </div>
            <div>
              <div style={{ fontSize:'1.2rem', fontWeight:600 }}>{profile.full_name}</div>
              <span className={`badge badge-${profile.role === 'admin' ? 'danger' : profile.role === 'manager' ? 'warning' : 'info'}`}>
                {profile.role}
              </span>
            </div>
          </div>

          {!editing ? (
            <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
              {[['Email', profile.email], ['Phone', profile.phone||'—'], ['Address', profile.address||'—'], ['Member since', fmtDate(profile.created_at)]].map(([label, value]) => (
                <div key={label} style={{ display:'flex', gap:'1rem', paddingBottom:'0.75rem', borderBottom:'1px solid var(--border)' }}>
                  <div style={{ width:130, fontSize:'0.85rem', color:'var(--text-2)', fontWeight:500 }}>{label}</div>
                  <div style={{ flex:1 }}>{value}</div>
                </div>
              ))}
              <button className="btn btn-outline btn-sm" style={{ alignSelf:'flex-start', marginTop:8 }} onClick={() => setEditing(true)}>
                Edit profile
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); updateMut.mutate(form); }}
                  style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
              <div className="form-group">
                <label className="form-label">Full name</label>
                <input value={form.full_name} onChange={fc('full_name')} required />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input value={form.phone} onChange={fc('phone')} />
              </div>
              <div className="form-group">
                <label className="form-label">Address</label>
                <input value={form.address} onChange={fc('address')} />
              </div>
              <div style={{ display:'flex', gap:8 }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={updateMut.isPending}>
                  {updateMut.isPending ? 'Saving…' : 'Save changes'}
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(false)}>Cancel</button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
