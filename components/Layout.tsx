
import React from 'react';
import { LayoutDashboard, FileText, ShieldAlert, Settings, ClipboardCheck, Database, Menu, Bell, MessageSquareText, LogOut, Users, BellRing, Calendar, Sparkles, BookOpen } from 'lucide-react';
import { APP_LAST_UPDATE } from '../constants';
import { UserProfile, LanguageCode } from '../types';
import { t } from '../utils/translations';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  user: UserProfile;
  onLogout: () => void;
  theme: 'light' | 'dark';
  language: LanguageCode;
  unreadCount?: number;
  deadlineCount?: number;
}

const Layout: React.FC<LayoutProps> = ({ children, activeTab, setActiveTab, user, onLogout, theme, language, unreadCount = 0, deadlineCount = 0 }) => {
  // Logical Workflow Order:
  // 1. Overview
  // 2. The Input (Watch)
  // 3. The Work (Compliance & Planning)
  // 4. The Output (Clients)
  // 5. Support Tools (AI & Alerts)
  // 6. Config & Admin
  const navItems = [
    { id: 'dashboard', label: t('nav.dashboard', language), icon: LayoutDashboard },
    { id: 'feed', label: t('nav.feed', language), icon: FileText },
    { id: 'compliance', label: t('nav.compliance', language), icon: ClipboardCheck },
    { id: 'notifications', label: t('nav.notifications', language), icon: BellRing },
    { id: 'guide', label: 'Guide d\'Utilisation', icon: BookOpen },
    { id: 'sources', label: t('nav.sources', language), icon: Database },
    { id: 'settings', label: t('nav.settings', language), icon: Settings },
  ];

  return (
    <div className={`flex h-screen overflow-hidden ${theme === 'dark' ? 'dark bg-slate-900 text-white' : 'bg-gray-50'}`}>
      {/* Sidebar */}
      <div className="w-64 bg-slate-900 text-white flex flex-col shadow-xl border-r border-slate-700">
        <div className="p-6 border-b border-slate-700">
          <h1 className="text-xl font-bold tracking-wider flex items-center gap-2">
            <span className="text-blue-400">TERRAT</span> SENTINELLE
          </h1>
          <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-wide">Cartographie des Opérations d'Audit</p>
        </div>

        <nav className="flex-1 overflow-y-auto py-4">
          <ul className="space-y-1 px-3">
            {navItems.map((item) => (
              <li key={item.id}>
                <button
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors relative ${activeTab === item.id
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                >
                  <item.icon size={18} className={activeTab === item.id ? "text-white" : "text-slate-400 group-hover:text-white"} />
                  {item.label}

                  {item.id === 'notifications' && unreadCount > 0 && (
                    <span className="absolute right-3 bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full ring-2 ring-slate-900">
                      {unreadCount}
                    </span>
                  )}

                  {item.id === 'calendar' && deadlineCount > 0 && (
                    <span className="absolute right-3 bg-blue-400 text-slate-900 text-[10px] font-black px-1.5 py-0.5 rounded-full">
                      {deadlineCount}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="p-4 border-t border-slate-700 bg-slate-900 z-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-xs font-bold border border-blue-400/30 text-white">
              {user.initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate text-white">{user.name}</p>
              <p className="text-xs text-slate-400 truncate">{user.role}</p>
            </div>
            <button
              onClick={onLogout}
              className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-md transition-colors"
              title="Déconnexion"
            >
              <LogOut size={16} />
            </button>
          </div>

          <div className="pt-3 border-t border-slate-800 text-center space-y-2">
            <p className="text-[10px] text-slate-500 leading-tight">
              Développé et réalisé par <br />
              <span className="font-semibold text-slate-400">Operations.Sync™</span>
            </p>
            <p className="text-[9px] text-slate-600">
              Dernière mise à jour : {APP_LAST_UPDATE}
            </p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden bg-inherit">
        <header className={`${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-100 text-gray-800'} shadow-sm h-16 flex items-center justify-between px-6 z-10 border-b transition-colors`}>
          <div className="flex items-center gap-4">
            <button className="lg:hidden text-gray-500">
              <Menu size={24} />
            </button>
            <h2 className="text-lg font-semibold capitalize">
              {navItems.find(i => i.id === activeTab)?.label}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setActiveTab('notifications')}
              className={`relative p-2 rounded-full transition-colors ${theme === 'dark' ? 'text-slate-400 hover:bg-slate-700' : 'text-gray-500 hover:bg-gray-100'}`}
            >
              <Bell size={20} />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full border border-white flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className={`flex-1 overflow-auto p-6 ${theme === 'dark' ? 'bg-slate-900' : 'bg-gray-50'} transition-colors`}>
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
