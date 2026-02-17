
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Layout from './components/Layout';
import LoginScreen from './components/LoginScreen';
import Dashboard from './components/Dashboard';
import RegulatoryFeed from './components/RegulatoryFeed';
import AnalysisView from './components/AnalysisView';
import SourcesMonitor from './components/SourcesMonitor';
import ComplianceTracker from './components/ComplianceTracker';
import NotificationCenter from './components/NotificationCenter';
import Settings from './components/Settings';
import UserGuide from './components/UserGuide';
import { MOCK_REGULATIONS, OFFICIAL_SOURCES, MOCK_CLIENTS, MOCK_USERS } from './constants';
import { RegulationUpdate, AnalysisResult, MonitoredSource, UserProfile, Client, BackupConfig, LanguageCode, ImpactNotification, ImpactLevel, DocType, RegulationSource } from './types';
import { Search, Command, X, ArrowRight } from 'lucide-react';
import { handleOAuthCallback, getGoogleSheetsConnection, getLinksToTrack, saveScannedRegulation, listSpreadsheetsInFolder, readSheetData, ensureSheetStructure, getScannedRegulations } from './services/googleSheetsService';
import { scanRegulatorySource } from './services/geminiService';

const STORAGE_KEYS = {
  REGS: 'sentinel_regulations_v2',
  CLIENTS: 'sentinel_clients_v2',
  NOTIFS: 'sentinel_notifications_v2',
  THEME: 'sentinel_theme_v2',
  BACKUP: 'sentinel_backup_config_v2'
};

const App: React.FC = () => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem(STORAGE_KEYS.THEME) as any) || 'light');
  const [language, setLanguage] = useState<LanguageCode>('fr-FR');

  const [regulations, setRegulations] = useState<RegulationUpdate[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.REGS);
    return saved ? JSON.parse(saved) : []; // Default to empty, wait for sync
  });

  const [clients, setClients] = useState<Client[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CLIENTS);
    return saved ? JSON.parse(saved) : MOCK_CLIENTS;
  });

  const [notifications, setNotifications] = useState<ImpactNotification[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.NOTIFS);
    return saved ? JSON.parse(saved) : [];
  });

  const [selectedRegulation, setSelectedRegulation] = useState<RegulationUpdate | null>(null);
  const [complianceTargetId, setComplianceTargetId] = useState<string | null>(null);
  const [targetClientId, setTargetClientId] = useState<string | null>(null);
  const [filterClientsByRegulationId, setFilterClientsByRegulationId] = useState<string | null>(null);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [cmdSearch, setCmdSearch] = useState('');

  const [teamMembers, setTeamMembers] = useState<UserProfile[]>(MOCK_USERS);
  const [sources, setSources] = useState<MonitoredSource[]>(OFFICIAL_SOURCES);
  const [backupConfig, setBackupConfig] = useState<BackupConfig>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.BACKUP);
    return saved ? JSON.parse(saved) : {
      enabled: true, frequency: 'daily', folderId: '', lastBackup: null,
      history: []
    };
  });

  const [isScanning, setIsScanning] = useState(false);

  useEffect(() => { localStorage.setItem(STORAGE_KEYS.REGS, JSON.stringify(regulations)); }, [regulations]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.CLIENTS, JSON.stringify(clients)); }, [clients]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.NOTIFS, JSON.stringify(notifications)); }, [notifications]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.THEME, theme); }, [theme]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.BACKUP, JSON.stringify(backupConfig)); }, [backupConfig]);

  // Handle Google Sheets OAuth callback
  useEffect(() => {
    const handleCallback = async () => {
      if (window.location.search.includes('code=') && window.location.search.includes('state=')) {
        const success = await handleOAuthCallback();
        if (success) {
          // Optionally show a success message or redirect
          console.log('Google Sheets connected successfully');
        }
      }
    };
    handleCallback();
  }, []);

  const handleUpdateRegulation = useCallback((updatedReg: RegulationUpdate) => {
    setRegulations(prev => {
      const index = prev.findIndex(r => r.id === updatedReg.id);
      if (index === -1) return [updatedReg, ...prev];
      const oldReg = prev[index];
      const newRegs = [...prev];
      newRegs[index] = updatedReg;

      const wasComplete = oldReg.analysis?.completedActions?.length === oldReg.analysis?.requiredActions?.length;
      const isComplete = updatedReg.analysis?.completedActions?.length === updatedReg.analysis?.requiredActions?.length;

      if (!wasComplete && isComplete && updatedReg.status === 'Analysé') {
        const systemNotif: ImpactNotification = {
          id: `sys-${Date.now()}`,
          regId: updatedReg.id,
          regTitle: `Dossier prêt : ${updatedReg.reference || updatedReg.title}`,
          impactLevel: 'System',
          message: 'Toutes les actions de conformité ont été validées. Le livrable est prêt.',
          date: new Date().toLocaleDateString('fr-FR'),
          isRead: false,
          timestamp: Date.now()
        };
        setNotifications(n => [systemNotif, ...n]);
      }
      return newRegs;
    });
  }, []);

  // Fixed: Implemented missing handleOpenComplianceAction callback
  const handleOpenComplianceAction = useCallback((id: string) => {
    setComplianceTargetId(id);
  }, []);

  const handleAnalysisComplete = useCallback((id: string, result: AnalysisResult) => {
    setRegulations(prev => prev.map(r => r.id === id ? {
      ...r,
      status: 'Analysé',
      analysis: { ...result, completedActions: [], actionCompletionDates: {}, lastModified: new Date().toLocaleString('fr-FR') }
    } : r));

    const reg = regulations.find(r => r.id === id);
    if (reg) {
      const affectedClients = clients.filter(c => c.status === 'Active' && c.tags?.some(t => reg.tags?.includes(t)));
      const newNotifs: ImpactNotification[] = affectedClients.map(client => ({
        id: `${id}-${client.id}-${Date.now()}`,
        regId: id,
        clientId: client.id,
        regTitle: reg.title,
        clientName: client.name,
        impactLevel: result.impactLevel,
        date: reg.date,
        isRead: false,
        timestamp: Date.now()
      }));
      if (newNotifs.length > 0) setNotifications(prev => [...newNotifs, ...prev]);
    }

    setSelectedRegulation(null);
    setComplianceTargetId(id);
    setActiveTab('compliance');
  }, [clients, regulations]);

  const handleNavigateToReg = useCallback((regId: string) => {
    const reg = regulations.find(r => r.id === regId);
    if (!reg) return;

    if (reg.status === 'Analysé') {
      setComplianceTargetId(regId);
      setActiveTab('compliance');
    } else {
      setSelectedRegulation(reg);
      setActiveTab('feed');
    }
  }, [regulations]);

  const upcomingDeadlineCount = useMemo(() => {
    const today = new Date();
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    return regulations.filter(r => {
      if (r.status !== 'Analysé' || !r.analysis?.deadline) return false;
      const [d, m, y] = r.analysis.deadline.split('/');
      const deadlineDate = new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
      return deadlineDate >= today && deadlineDate <= endOfMonth && (r.analysis.completedActions?.length || 0) < (r.analysis.requiredActions.length);
    }).length;
  }, [regulations]);

  const unreadCount = useMemo(() => notifications.filter(n => !n.isRead).length, [notifications]);

  const filteredCommandItems = useMemo(() => {
    if (!cmdSearch) return [];
    const lower = cmdSearch.toLowerCase();
    const res: any[] = [];
    clients.filter(c => c.name.toLowerCase().includes(lower)).forEach(c => res.push({ type: 'Client', name: c.name, id: c.id, target: 'clients' }));
    regulations.filter(r => r.title.toLowerCase().includes(lower) || r.reference?.toLowerCase().includes(lower)).forEach(r => res.push({ type: 'Règlement', name: r.reference || r.id, sub: r.title, id: r.id, target: 'feed' }));
    return res.slice(0, 8);
  }, [cmdSearch, clients, regulations]);

  const handleScanRegulations = async () => {
    if (!backupConfig.folderId) return;
    setIsScanning(true);

    try {
      const connection = getGoogleSheetsConnection();
      if (!connection.connected) {
        alert("Veuillez connecter Google Sheets dans l'onglet Sources de Données.");
        return;
      }

      const spreadsheets = await listSpreadsheetsInFolder(backupConfig.folderId);
      const trackerSheet = spreadsheets.find(s => s.name === 'tracker_data');
      if (!trackerSheet) {
        console.error("Tracker sheet not found");
        return;
      }

      // Ensure "Scanned Regulations" sheet exists
      await ensureSheetStructure(trackerSheet.id);

      // 1. Get links
      const links = await getLinksToTrack(trackerSheet.id);
      console.log(`Found ${links.length} links to scan.`);

      // 2. Scan each link
      for (const link of links) {
        console.log(`Scanning ${link.url}...`);
        const result = await scanRegulatorySource(link.url, link.description);

        if (result) {
          // 3. Save to sheet
          await saveScannedRegulation(trackerSheet.id, result);

          // 4. Update local state (convert to RegulationUpdate)
          const newReg: RegulationUpdate = {
            id: `scan-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            date: result.date,
            reference: result.reference,
            title: result.title,
            source: (result.source as any) || RegulationSource.OTHER,
            contentSnippet: result.summary,
            url: result.url,
            type: DocType.HTML,
            status: 'Nouveau',
            tags: ['Scanned']
          };

          setRegulations(prev => [newReg, ...prev]);
        }
      }

    } catch (error) {
      console.error("Scan failed:", error);
      alert("Erreur lors du scan. Vérifiez la console et la connexion.");
    } finally {
      setIsScanning(false);
    }
  };

  const fetchRegulations = useCallback(async () => {
    if (!backupConfig.folderId) return;
    try {
      const connection = getGoogleSheetsConnection();
      if (!connection.connected) return;

      const spreadsheets = await listSpreadsheetsInFolder(backupConfig.folderId);
      const trackerSheet = spreadsheets.find(s => s.name === 'tracker_data');
      if (!trackerSheet) return;

      await ensureSheetStructure(trackerSheet.id);
      const scannedRegs = await getScannedRegulations(trackerSheet.id);

      // Convert to RegulationUpdate
      const updates: RegulationUpdate[] = scannedRegs.map(r => ({
        id: r.id,
        date: r.date,
        reference: r.reference,
        title: r.title,
        source: r.source as any,
        contentSnippet: r.summary,
        url: r.url,
        type: DocType.HTML,
        status: 'Nouveau',
        tags: ['Scanned']
      }));

      // Overwrite existing regulations with data from sheet
      setRegulations(updates);
      console.log("Synced regulations from sheet (replaced local state).");

    } catch (error) {
      console.error("Failed to sync regulations:", error);
    }
  }, [backupConfig.folderId]);

  // Initial Sync on Load if connected
  useEffect(() => {
    fetchRegulations();
  }, [fetchRegulations]);

  const renderContent = () => {
    if (selectedRegulation) return <AnalysisView regulation={selectedRegulation} clients={clients} onBack={() => setSelectedRegulation(null)} onAnalysisComplete={handleAnalysisComplete} />;

    switch (activeTab) {
      case 'dashboard': return <Dashboard regulations={regulations} clients={clients} notifications={notifications} onNavigate={setActiveTab} />;
      case 'feed': return <RegulatoryFeed regulations={regulations} clients={clients} onSelect={setSelectedRegulation} onUpload={() => { }} onViewActions={(id) => { const reg = regulations.find(r => r.id === id); if (reg) setSelectedRegulation(reg); }} onViewImpactedClients={(regId) => { setFilterClientsByRegulationId(regId); setActiveTab('clients'); }} onScan={handleScanRegulations} isScanning={isScanning} onSync={fetchRegulations} />;
      case 'analysis': return selectedRegulation ? <AnalysisView regulation={selectedRegulation} onBack={() => setSelectedRegulation(null)} onUpdate={handleUpdateRegulation} users={teamMembers} /> : null;
      case 'notifications': return <NotificationCenter notifications={notifications} clients={clients} onMarkRead={(id) => setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n))} onMarkAllRead={() => setNotifications(prev => prev.map(n => ({ ...n, isRead: true })))} onNavigateToReg={handleNavigateToReg} onNavigateToClient={(id) => { setTargetClientId(id); setActiveTab('sources'); }} />;
      case 'compliance': return <ComplianceTracker regulations={regulations} onUpdateRegulation={handleUpdateRegulation} initialTargetId={complianceTargetId} onClearTarget={() => setComplianceTargetId(null)} users={teamMembers} />;
      case 'sources': return <SourcesMonitor sources={sources} onAddSource={s => setSources(prev => [s, ...prev])} backupConfig={backupConfig} clients={clients} onUpdateClients={setClients} users={teamMembers} />;
      case 'guide': return <UserGuide />;
      case 'settings': return <Settings user={user!} users={teamMembers} onUpdateUsers={setTeamMembers} onLogout={() => setUser(null)} theme={theme} onThemeChange={setTheme} clients={clients} onUpdateClients={setClients} backupConfig={backupConfig} onUpdateBackupConfig={setBackupConfig} onTriggerBackup={() => { }} language={language} onLanguageChange={setLanguage} triggers={[]} onUpdateTriggers={() => { }} regulations={regulations} />;
      default: return <div className="flex items-center justify-center h-full text-gray-400">Section en construction</div>;
    }
  };

  if (!user) return <LoginScreen onLogin={setUser} users={teamMembers} />;

  return (
    <Layout activeTab={activeTab} setActiveTab={tab => { setActiveTab(tab); setSelectedRegulation(null); }} user={user} onLogout={() => setUser(null)} theme={theme} language={language} unreadCount={unreadCount} deadlineCount={upcomingDeadlineCount}>
      {renderContent()}

      {showCommandPalette && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-start justify-center pt-24 p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in slide-in-from-top-4 duration-300">
            <div className="p-4 border-b border-slate-100 flex items-center gap-3">
              <Search className="text-slate-400" size={20} />
              <input
                autoFocus
                placeholder="Rechercher partout... (Esc pour fermer)"
                className="flex-1 bg-transparent border-0 outline-none text-lg font-medium text-slate-800"
                value={cmdSearch}
                onChange={e => setCmdSearch(e.target.value)}
                onKeyDown={e => e.key === 'Escape' && setShowCommandPalette(false)}
              />
            </div>

            <div className="max-h-[400px] overflow-y-auto">
              {cmdSearch ? (
                filteredCommandItems.length > 0 ? (
                  <div className="p-2 space-y-1">
                    {filteredCommandItems.map((item: any, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          if (item.target === 'clients') setTargetClientId(item.id);
                          else handleOpenComplianceAction(item.id);
                          setActiveTab(item.target);
                          setShowCommandPalette(false);
                          setCmdSearch('');
                        }}
                        className="w-full text-left p-3 rounded-xl hover:bg-blue-50 transition-colors group flex items-center justify-between"
                      >
                        <div>
                          <span className="text-[10px] font-black uppercase text-blue-600 tracking-widest block mb-0.5">{item.type}</span>
                          <p className="font-bold text-slate-800">{item.name}</p>
                          {item.sub && <p className="text-xs text-slate-400 truncate">{item.sub}</p>}
                        </div>
                        <ArrowRight size={16} className="text-slate-200 group-hover:text-blue-500 group-hover:translate-x-1 transition-all" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="p-12 text-center text-slate-400">
                    <Search size={40} className="mx-auto mb-4 opacity-20" />
                    <p>Aucun résultat pour "{cmdSearch}"</p>
                  </div>
                )
              ) : (
                <div className="p-8 text-center text-slate-400">
                  <p className="text-sm">Chercher un client ou une référence EASA...</p>
                </div>
              )}
            </div>
            <div className="p-3 bg-slate-50 border-t border-slate-100 flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              <span>Index Sentinelle : {regulations.length + clients.length} entités</span>
              <div className="flex gap-4">
                <span className="flex items-center gap-1"><Command size={10} /> + K : Basculer</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default App;
