import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Layout.css';

const NAV = [
  { to: '/',            label: 'Dashboard',    icon: '◈',  exact: true },
  { to: '/accounts',    label: 'Accounts',     icon: '▣' },
  { to: '/transactions',label: 'Transactions', icon: '⇄' },
  { to: '/loans',       label: 'Loans',        icon: '◎' },
  { to: '/users',       label: 'Users',        icon: '⊞',  roles: ['admin','manager'] },
  { to: '/profile',     label: 'Profile',      icon: '◉' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate         = useNavigate();
  const [open, setOpen]  = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };

  const links = NAV.filter(n => !n.roles || n.roles.includes(user?.role));

  return (
    <div className="layout">
      {/* Sidebar */}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <span className="brand-icon">⬡</span>
          <span className="brand-name">SecurBank</span>
        </div>

        <nav className="sidebar-nav">
          {links.map(({ to, label, icon, exact }) => (
            <NavLink
              key={to}
              to={to}
              end={exact}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setOpen(false)}
            >
              <span className="nav-icon">{icon}</span>
              <span className="nav-label">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-avatar">{user?.full_name?.[0] || 'U'}</div>
            <div className="user-info">
              <div className="user-name">{user?.full_name}</div>
              <div className="user-role">{user?.role}</div>
            </div>
          </div>
          <button className="logout-btn" onClick={handleLogout} title="Sign out">⏻</button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {open && <div className="overlay" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="main-wrap">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setOpen(o => !o)}>☰</button>
          <div className="topbar-title">SecurBank Portal</div>
          <span className={`role-badge badge badge-${user?.role === 'admin' ? 'danger' : user?.role === 'manager' ? 'warning' : 'info'}`}>
            {user?.role}
          </span>
        </header>
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
