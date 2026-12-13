import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './AdminNav.css';

const NAV_ITEMS = [
  { label: 'Admin Overview',     path: '/admin/dashboard',        icon: '⊞' },
  { label: 'Learning Interface', path: '/admin/learning',         icon: '◈' },
  { label: 'Student Activity',   path: '/admin/student-activity', icon: '◉' },
  { label: 'Feedback Resolver',  path: '/admin/feedback',         icon: '◆' },
  { label: 'User Management',    path: '/admin/users',            icon: '◎' },
  { label: 'Learning Analytics', path: '/admin/analytics',        icon: '▣' },
  { label: 'Test Analytics',     path: '/admin/test-analytics',   icon: '◇' },
  { label: 'Notifications',      path: '/admin/notifications',    icon: '◑' },
  { label: 'Admin Profile',      path: '/admin/profile',          icon: '◐' },
  { label: 'Settings',           path: '/admin/settings',         icon: '⊙' },
];

const AdminNav: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <header className="adm-nav">
      <div className="adm-nav__brand" onClick={() => navigate('/admin/dashboard')}>
        <span className="adm-nav__logo">⚡</span>
        <span className="adm-nav__title">SysMind <span className="adm-nav__badge">Admin</span></span>
      </div>

      <div className="adm-nav__right">
        <span className="adm-nav__user">{user?.username}</span>
        <button className="adm-nav__burger" onClick={() => setOpen(o => !o)} aria-label="Menu">
          <span/><span/><span/>
        </button>
      </div>

      {open && (
        <div className="adm-nav__overlay" onClick={() => setOpen(false)}>
          <nav className="adm-nav__drawer" onClick={e => e.stopPropagation()}>
            <div className="adm-nav__drawer-header">
              <span>⚡ SysMind Admin</span>
              <button onClick={() => setOpen(false)}>✕</button>
            </div>
            <ul className="adm-nav__list">
              {NAV_ITEMS.map(item => (
                <li key={item.path}>
                  <button
                    className={`adm-nav__item${pathname.startsWith(item.path) ? ' adm-nav__item--active' : ''}`}
                    onClick={() => { navigate(item.path); setOpen(false); }}
                  >
                    <span className="adm-nav__item-icon">{item.icon}</span>
                    {item.label}
                  </button>
                </li>
              ))}
              <li className="adm-nav__divider"/>
              <li>
                <button className="adm-nav__item adm-nav__item--logout" onClick={handleLogout}>
                  <span className="adm-nav__item-icon">⊗</span>Logout
                </button>
              </li>
            </ul>
          </nav>
        </div>
      )}
    </header>
  );
};

export default AdminNav;
