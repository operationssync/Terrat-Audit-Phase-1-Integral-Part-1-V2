
import React, { useState, useEffect } from 'react';
import { UserProfile } from '../types';
import { Lock, ArrowRight, ShieldCheck, LogOut } from 'lucide-react';
import { signInWithGoogle, getGoogleSheetsConnection, getCurrentUserProfile, disconnectGoogleSheets, refreshSessionProfile } from '../services/googleSheetsService';

interface LoginScreenProps {
  onLogin: (user: UserProfile) => void;
  users: UserProfile[]; // kept for compatibility if needed, or removed if unused in App.tsx
}

const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [loading, setLoading] = useState(false);
  const [googleUser, setGoogleUser] = useState<{ name: string; email: string; picture?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [googleUser]);

  useEffect(() => {
    // Check if already connected and refresh profile to get latest picture
    const initUser = async () => {
      const user = getCurrentUserProfile();
      if (user) {
        setGoogleUser(user);
        // Background refresh to get picture if missing or changed
        const fresh = await refreshSessionProfile();
        if (fresh) setGoogleUser(fresh);
      }
    };
    initUser();

    // Listen for connection events
    const handleConnect = () => {
      const updatedUser = getCurrentUserProfile();
      if (updatedUser) setGoogleUser(updatedUser);
      setLoading(false);
    };
    window.addEventListener('google-sheets-connected', handleConnect);
    return () => window.removeEventListener('google-sheets-connected', handleConnect);
  }, []);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
      // user update handled by event listener
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Échec de la connexion Google");
      setLoading(false);
    }
  };

  const handleEnterPortal = () => {
    if (googleUser) {
      // Create a UserProfile from Google data
      const profile: UserProfile = {
        id: googleUser.email, // Use email as ID for simplicity
        name: googleUser.name,
        email: googleUser.email,
        role: 'Utilisateur Connecté', // Default role
        initials: googleUser.name.substring(0, 2).toUpperCase(),
        status: 'Active'
      };
      onLogin(profile);
    }
  };

  const handleDisconnect = () => {
    disconnectGoogleSheets();
    setGoogleUser(null);
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-900 to-slate-900 p-8 text-center">
          <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-4 backdrop-blur-sm border border-blue-400/30">
            <ShieldCheck className="text-blue-400" size={32} />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-wider">
            <span className="text-blue-400">TERRAT</span> SENTINELLE
          </h1>
          <p className="text-blue-200/60 text-sm mt-2">Portail Sécurisé d'Opérations d'Audit</p>
        </div>

        {/* Auth Section */}
        <div className="p-8 flex-1 flex flex-col items-center justify-center min-h-[300px]">

          {error && (
            <div className="w-full mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm text-center">
              {error}
            </div>
          )}

          {!googleUser ? (
            <div className="w-full space-y-6 text-center">
              <p className="text-gray-600 mb-6">Veuillez vous identifier pour accéder au portail.</p>

              <button
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-4 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-bold rounded-xl shadow-sm transition-all flex items-center justify-center gap-3 group relative"
              >
                {loading ? (
                  <div className="animate-spin h-5 w-5 border-2 border-blue-600 border-t-transparent rounded-full"></div>
                ) : (
                  <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-6 h-6" />
                )}
                <span>Se connecter avec Google</span>
              </button>
            </div>
          ) : (
            <div className="w-full space-y-6 text-center animate-in fade-in zoom-in duration-300">
              <div className="flex flex-col items-center gap-3">
                {googleUser.picture && !imageError ? (
                  <img
                    src={googleUser.picture}
                    alt={googleUser.name}
                    className="w-20 h-20 rounded-full border-4 border-blue-100 shadow-md object-cover"
                    onError={() => setImageError(true)}
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 text-2xl font-bold border-4 border-blue-50 shadow-md">
                    {googleUser.name
                      .split(' ')
                      .map(n => n[0])
                      .join('')
                      .substring(0, 2)
                      .toUpperCase()}
                  </div>
                )}
                <div>
                  <h2 className="text-xl font-bold text-gray-800">Bienvenue, {googleUser.name}</h2>
                  <p className="text-sm text-gray-500">{googleUser.email}</p>
                </div>
              </div>

              <div className="pt-4 space-y-3">
                <button
                  onClick={handleEnterPortal}
                  className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2 group"
                >
                  Accéder au Portail <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                </button>

                <button
                  onClick={handleDisconnect}
                  className="text-sm text-gray-400 hover:text-gray-600 flex items-center justify-center gap-1 mx-auto"
                >
                  <LogOut size={14} /> Se déconnecter
                </button>
              </div>
            </div>
          )}

        </div>

        <div className="p-4 bg-gray-50 border-t border-gray-100 text-center">
          <p className="text-xs text-gray-400">© 2025 Operations.Sync™ - Accès Restreint</p>
        </div>
      </div>
    </div>
  );
};

export default LoginScreen;
