import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function Register() {
  const { register }  = useAuth();
  const navigate      = useNavigate();
  const [form, setForm]   = useState({ full_name:'', email:'', password:'', phone:'', address:'' });
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  const handleChange = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      await register(form);
      toast.success('Account created! Please sign in.');
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed.');
    } finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-left">
        <div className="auth-left-content">
          <div className="auth-brand">
            <span className="auth-brand-icon">⬡</span>
            <span className="auth-brand-name">SecurBank</span>
          </div>
          <h1 className="auth-headline">Join SecurBank today</h1>
          <p className="auth-sub">Open a savings account in minutes. No paperwork, no queues.</p>
        </div>
      </div>
      <div className="auth-right">
        <div className="auth-card fade-up">
          <h2 className="auth-title">Create account</h2>
          <p className="auth-desc">A savings account will be opened automatically</p>
          <form onSubmit={handleSubmit} className="auth-form">
            {error && <div className="auth-error">{error}</div>}
            <div className="form-group">
              <label className="form-label">Full name</label>
              <input name="full_name" value={form.full_name} onChange={handleChange} placeholder="Jane Doe" required />
            </div>
            <div className="form-group">
              <label className="form-label">Email address</label>
              <input name="email" type="email" value={form.email} onChange={handleChange} placeholder="jane@email.com" required />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input name="password" type="password" value={form.password} onChange={handleChange} placeholder="Min 8 characters" required minLength={8} />
            </div>
            <div className="form-group">
              <label className="form-label">Phone (optional)</label>
              <input name="phone" value={form.phone} onChange={handleChange} placeholder="+1 555 0100" />
            </div>
            <div className="form-group">
              <label className="form-label">Address (optional)</label>
              <input name="address" value={form.address} onChange={handleChange} placeholder="123 Main St, New York" />
            </div>
            <button type="submit" className="btn btn-primary w-full" disabled={loading}>
              {loading ? <span className="spin-icon">⟳</span> : null}
              {loading ? 'Creating…' : 'Create account'}
            </button>
          </form>
          <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
        </div>
      </div>
    </div>
  );
}
