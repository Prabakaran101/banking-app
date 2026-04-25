import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function Login() {
  const { login }    = useAuth();
  const navigate     = useNavigate();
  const [form, setForm]     = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError]   = useState('');

  const handleChange = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(form.email, form.password);
      toast.success(`Welcome back, ${user.full_name.split(' ')[0]}!`);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
    } finally { setLoading(false); }
  };

  const fillDemo = (role) => {
    const creds = {
      admin:    { email: 'admin@securbank.com',   password: 'Admin@123' },
      manager:  { email: 'manager@securbank.com', password: 'Admin@123' },
      customer: { email: 'james@example.com',     password: 'Admin@123' },
    };
    setForm(creds[role]);
  };

  return (
    <div className="auth-page">
      <div className="auth-left">
        <div className="auth-left-content">
          <div className="auth-brand">
            <span className="auth-brand-icon">⬡</span>
            <span className="auth-brand-name">SecurBank</span>
          </div>
          <h1 className="auth-headline">Banking you can trust</h1>
          <p className="auth-sub">Secure, fast, and transparent financial management for individuals and businesses.</p>
          <div className="auth-features">
            {['256-bit SSL encryption', 'Real-time transaction alerts', 'Role-based access control', 'AWS RDS cloud database'].map(f => (
              <div key={f} className="auth-feature-item">
                <span className="auth-feature-check">✓</span> {f}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="auth-right">
        <div className="auth-card fade-up">
          <h2 className="auth-title">Sign in</h2>
          <p className="auth-desc">Access your SecurBank account</p>

          {/* Demo credentials */}
          <div className="demo-creds">
            <p className="demo-label">Demo accounts</p>
            <div className="demo-btns">
              {['admin','manager','customer'].map(r => (
                <button key={r} className="demo-btn" onClick={() => fillDemo(r)} type="button">
                  {r}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            {error && <div className="auth-error">{error}</div>}

            <div className="form-group">
              <label className="form-label">Email address</label>
              <input name="email" type="email" value={form.email} onChange={handleChange}
                     placeholder="you@securbank.com" required autoComplete="email" />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input name="password" type="password" value={form.password} onChange={handleChange}
                     placeholder="••••••••" required autoComplete="current-password" />
            </div>

            <button type="submit" className="btn btn-primary w-full" disabled={loading}>
              {loading ? <span className="spin-icon">⟳</span> : null}
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="auth-switch">
            New customer? <Link to="/register">Open an account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
