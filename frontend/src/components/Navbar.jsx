import { useContext } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { Upload, Shield, LogOut, LayoutDashboard } from 'lucide-react';

const Navbar = () => {
  const { user, logout } = useContext(AuthContext);
  const location = useLocation();

  const linkClass = (path) =>
    location.pathname === path ? 'nav-link nav-link--active' : 'nav-link';

  return (
    <nav className="navbar">
      <div className="container navbar__inner">
        <Link to="/dashboard" className="navbar__brand">
          <div className="navbar__logo">
            <Shield color="#fff" size={22} />
          </div>
          <div>
            <span className="navbar__title">Contract Intel</span>
            <span className="navbar__tagline">AI Legal Review</span>
          </div>
        </Link>

        <div className="navbar__links">
          <Link to="/dashboard" className={linkClass('/dashboard')}>
            <LayoutDashboard size={18} />
            <span className="hide-mobile">Dashboard</span>
          </Link>
          <Link to="/upload" className={linkClass('/upload')}>
            <Upload size={18} />
            <span className="hide-mobile">Upload</span>
          </Link>
          <div className="navbar__divider" />
          <div className="navbar__user">
            <div className="navbar__user-info">
              <p className="navbar__user-name">{user?.name}</p>
            </div>
            <div className="navbar__avatar">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <button type="button" onClick={logout} className="navbar__logout" title="Sign out">
              <LogOut size={20} />
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
