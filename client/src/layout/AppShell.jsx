import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import Icon from '../components/Icons.jsx';
import { Notice } from '../components/Feedback.jsx';

const pageNames = {
  '/dashboard': 'Overview',
  '/tickets': 'Tickets',
  '/tickets/new': 'Create ticket',
};

export default function AppShell() {
  const { user, logout, isAdmin } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState(null);
  const location = useLocation();
  const title = location.pathname.startsWith('/tickets/')
    ? 'Ticket details'
    : pageNames[location.pathname] || 'CloudOps Desk';

  const handleLogout = () => {
    logout();
  };

  return (
    <div className="app-shell">
      {menuOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">C</span>
          <span>CloudOps <small>DESK</small></span>
          <button className="sidebar-close" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><Icon name="close" /></button>
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          <NavLink to="/dashboard" onClick={() => setMenuOpen(false)}><Icon name="grid" /> Overview</NavLink>
          <NavLink to="/tickets" onClick={() => setMenuOpen(false)}><Icon name="ticket" /> Tickets</NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="workspace-chip"><span className="online-dot" /><span><b>IT Operations</b><small>Support workspace</small></span></div>
          <button className="profile-button" onClick={handleLogout} title="Sign out">
            <span className="avatar">{user?.name?.slice(0, 1).toUpperCase() || 'U'}</span>
            <span className="profile-copy"><b>{user?.name}</b><small>{isAdmin ? 'Administrator' : 'Support user'}</small></span>
            <Icon name="logout" size={17} />
          </button>
        </div>
      </aside>
      <section className="workspace">
        <header className="topbar">
          <button className="menu-toggle" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Icon name="menu" /></button>
          <div className="breadcrumbs"><span>Workspace</span><Icon name="chevron" size={15} /><strong>{title}</strong></div>
          <div className="topbar-user"><span className="online-dot" /> {user?.name}</div>
        </header>
        <main className="page-content"><Outlet context={{ setNotice }} /></main>
      </section>
      <Notice notice={notice} onDismiss={() => setNotice(null)} />
    </div>
  );
}
