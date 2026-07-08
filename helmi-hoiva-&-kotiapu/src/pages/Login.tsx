import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { 
  signInWithPopup, 
  GoogleAuthProvider
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useNavigate, Navigate } from 'react-router-dom';
import { LogIn, Loader2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const Login: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [loginLoading, setLoginLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (authLoading) return null;
  if (user) return <Navigate to="/" />;

  const handleGoogleLogin = async () => {
    setLoginLoading(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      navigate('/');
    } catch (error: any) {
      console.error("Login error:", error);
      if (error.code === 'auth/popup-closed-by-user') {
        setError(t.home.popupClosed);
      } else {
        setError(t.home.loginError);
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const { language } = useLanguage();

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 bg-gray-50 py-12">
      <div className="max-w-md w-full bg-white p-8 md:p-12 rounded-3xl shadow-xl border border-gray-100">
        <motion.div 
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bg-blue-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-8"
        >
          <LogIn className="w-10 h-10 text-blue-600" />
        </motion.div>
        
        <h1 className="text-3xl font-bold text-gray-900 mb-2 text-center">
          {t.common.login}
        </h1>
        <p className="text-gray-600 mb-8 text-center">
          {language === 'fi' ? "Kirjaudu sisään hallitaksesi varauksia." : "Sign in to manage your bookings."}
        </p>
        
        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-6 p-4 bg-red-50 border border-red-100 rounded-xl flex items-center text-red-600 text-sm text-left"
            >
              <AlertCircle className="w-5 h-5 mr-3 flex-shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <button 
          onClick={handleGoogleLogin}
          disabled={loginLoading}
          className="w-full py-4 bg-white border border-gray-200 text-gray-700 font-bold rounded-xl hover:bg-gray-50 transition-all flex items-center justify-center shadow-sm disabled:opacity-50 disabled:cursor-not-allowed mb-4"
        >
          {loginLoading ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : (
            <>
              <img 
                src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" 
                alt="Google" 
                className="w-6 h-6 mr-3"
              />
              {t.login.googleSignIn}
            </>
          )}
        </button>

        <p className="text-center text-xs text-gray-400 mt-8">
          {language === 'fi' 
            ? "Käytämme Google-kirjautumista varmistaaksemme turvallisen ja helpon pääsyn palveluun." 
            : "We use Google Sign-In to ensure secure and easy access to the service."}
        </p>
      </div>
    </div>
  );
};

export default Login;
