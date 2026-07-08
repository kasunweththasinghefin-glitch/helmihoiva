import React from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { useAuth } from '../hooks/useAuth';
import { useSettings } from '../hooks/useSettings';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, Globe, LogIn, LogOut, LayoutDashboard } from 'lucide-react';
import { auth } from '../lib/firebase';
import { signOut } from 'firebase/auth';
import Logo from './Logo';

const Header: React.FC = () => {
  const { language, setLanguage, t } = useLanguage();
  const { user, profile, isAdmin, isStaff } = useAuth();
  const { settings } = useSettings();
  const [isOpen, setIsOpen] = React.useState(false);
  const navigate = useNavigate();

  const getLogoUrl = (url: string | null | undefined) => {
    if (!url) return null;
    if (url.startsWith('data:')) return url;
    return `${url}${url.includes('?') ? '&' : '?'}v=3`;
  };

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-gray-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex-shrink-0 flex items-center">
            <Link to="/" className="flex items-center space-x-2 group">
              <Logo src={getLogoUrl(settings?.logoUrl)} className="w-9 h-9 group-hover:scale-105 transition-transform" />
              <span className="text-xl font-bold text-gray-900">
                {settings?.companyName || t.common.companyName}
              </span>
            </Link>
          </div>

          {/* Desktop Nav */}
          <nav className="hidden md:flex space-x-8 items-center">
            <Link to="/" className="text-gray-600 hover:text-gray-900 font-medium">{t.common.home}</Link>
            
            {user && !isAdmin && !isStaff && (
              <Link to="/my-bookings" className="text-gray-600 hover:text-gray-900 font-medium">
                {t.common.myBookings}
              </Link>
            )}
            
            {(isAdmin || isStaff) && (
              <Link 
                to={isAdmin ? "/admin" : "/staff"} 
                className="flex items-center text-blue-600 hover:text-blue-700 font-medium"
              >
                <LayoutDashboard className="w-4 h-4 mr-1" />
                {isAdmin ? t.common.adminPortal : t.common.staffPortal}
              </Link>
            )}

            <button 
              onClick={() => setLanguage(language === 'fi' ? 'en' : 'fi')}
              className="flex items-center text-gray-600 hover:text-gray-900 font-medium"
            >
              <Globe className="w-4 h-4 mr-1" />
              {language.toUpperCase()}
            </button>

            {user ? (
              <button 
                onClick={handleLogout}
                className="flex items-center text-gray-600 hover:text-gray-900 font-medium"
              >
                <LogOut className="w-4 h-4 mr-1" />
                {t.common.logout}
              </button>
            ) : (
              <Link 
                to="/login" 
                className="flex items-center bg-blue-600 text-white px-4 py-2 rounded-full hover:bg-blue-700 transition-colors"
              >
                <LogIn className="w-4 h-4 mr-1" />
                {t.common.login}
              </Link>
            )}
          </nav>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center space-x-4">
            <button 
              onClick={() => setLanguage(language === 'fi' ? 'en' : 'fi')}
              className="p-2 text-gray-600"
            >
              <Globe className="w-5 h-5" />
            </button>
            <button onClick={() => setIsOpen(!isOpen)} className="p-2 text-gray-600">
              {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Nav */}
      {isOpen && (
        <div className="md:hidden bg-white border-b border-gray-100">
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
            <Link to="/" className="block px-3 py-2 text-gray-600 hover:text-gray-900 font-medium">{t.common.home}</Link>
            
            {user && !isAdmin && !isStaff && (
              <Link to="/my-bookings" className="block px-3 py-2 text-gray-600 hover:text-gray-900 font-medium">
                {t.common.myBookings}
              </Link>
            )}
            
            {(isAdmin || isStaff) && (
              <Link 
                to={isAdmin ? "/admin" : "/staff"} 
                className="block px-3 py-2 text-blue-600 font-medium"
              >
                {isAdmin ? t.common.admin : t.common.staff}
              </Link>
            )}

            {user ? (
              <button 
                onClick={handleLogout}
                className="block w-full text-left px-3 py-2 text-gray-600 font-medium"
              >
                {t.common.logout}
              </button>
            ) : (
              <Link 
                to="/login" 
                className="block px-3 py-2 text-blue-600 font-medium"
              >
                {t.common.login}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
