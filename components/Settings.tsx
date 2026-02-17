
import React, { useState, useEffect } from 'react';
import { UserProfile, Client, ApiConnector, BackupConfig, LanguageCode, ComplianceTrigger, TriggerEvent, TriggerAction, ImpactLevel, RegulationSource, BackupHistoryItem } from '../types';
import {
    User, Bell, Cpu, Shield, Info, Save, CheckCircle, LogOut, Globe, Mail, Moon, Key, FileCheck,
    Calendar, ListChecks, Plus, X, Trash2, Plug, Users, Cloud, HardDrive, RefreshCw, Archive,
    RotateCcw, ShieldAlert, Zap, Settings as SettingsIcon, AlertTriangle, ArrowRight, Play,
    History, Check, Search, Filter, Clock, Languages, Sun, Briefcase, ChevronDown, Download,
    Database, CloudUpload, FileSpreadsheet, Link as LinkIcon, UserPlus, ToggleLeft, ToggleRight,
    Timer, Building, Tag, ShieldQuestion, HelpCircle, Folder as FolderIcon
} from 'lucide-react';
import { APP_LAST_UPDATE, TIMEZONES } from '../constants';
import { t } from '../utils/translations';
import { exportToCSV, exportToJSON } from '../services/backupService';
import {
    signInWithGoogle,
    getGoogleSheetsConnection,
    disconnectGoogleSheets,
    isGoogleClientIdConfigured,
    listFolders,
    GoogleSheetsConnection
} from '../services/googleSheetsService';

interface SettingsProps {
    user: UserProfile;
    users: UserProfile[];
    onUpdateUsers: (users: UserProfile[]) => void;
    onLogout: () => void;
    theme: 'light' | 'dark';
    onThemeChange: (theme: 'light' | 'dark') => void;
    clients: Client[];
    onUpdateClients: (clients: Client[]) => void;
    backupConfig: BackupConfig;
    onUpdateBackupConfig: (config: BackupConfig) => void;
    onTriggerBackup: () => void;
    language: LanguageCode;
    onLanguageChange: (lang: LanguageCode) => void;
    triggers: ComplianceTrigger[];
    onUpdateTriggers: (triggers: ComplianceTrigger[]) => void;
    regulations: any[];
}

const Settings: React.FC<SettingsProps> = ({
    user,
    users,
    onUpdateUsers,
    onLogout,
    theme,
    onThemeChange,
    clients,
    onUpdateClients,
    backupConfig,
    onUpdateBackupConfig,
    onTriggerBackup,
    language,
    onLanguageChange,
    triggers: initialTriggers,
    onUpdateTriggers,
    regulations
}) => {
    const [activeTab, setActiveTab] = useState('general');
    const [saved, setSaved] = useState(false);
    const [isBackingUp, setIsBackingUp] = useState(false);
    const [googleSheetsConnection, setGoogleSheetsConnection] = useState<GoogleSheetsConnection>(getGoogleSheetsConnection());
    const [isConnecting, setIsConnecting] = useState(false);
    const [connectionError, setConnectionError] = useState<string | null>(null);

    // Folder Selection State
    const [showFolderSelector, setShowFolderSelector] = useState(false);
    const [availableFolders, setAvailableFolders] = useState<Array<{ id: string; name: string }>>([]);
    const [isLoadingFolders, setIsLoadingFolders] = useState(false);
    const [manualDriveLinkMode, setManualDriveLinkMode] = useState(false);

    // States for dynamic sections
    const [profileData, setProfileData] = useState<Partial<UserProfile>>(user);
    const [localTriggers, setLocalTriggers] = useState<ComplianceTrigger[]>(initialTriggers.length > 0 ? initialTriggers : [
        { id: 't1', name: 'Notification Client Auto (100%)', event: 'action_completed', action: 'send_email_client', enabled: true },
        { id: 't2', name: 'Alerte Retard Échéance', event: 'deadline_missed', action: 'escalate_impact', enabled: true },
        { id: 't3', name: 'Assignation Auto Nouveaux Docs', event: 'new_doc_scanned', action: 'auto_assign', enabled: false }
    ]);

    // Preferences Audit state
    const [auditPrefs, setAuditPrefs] = useState({
        defaultSla: 3,
        standardDepts: ['Qualité', 'Technique', 'SGS', 'Production', 'Logistique'],
        criticalThreshold: 24, // hours
        autoArchiveMonths: 12
    });

    const handleSave = () => {
        onUpdateUsers(users.map(u => u.id === user.id ? { ...u, ...profileData } : u));
        onUpdateTriggers(localTriggers);
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
    };

    const toggleTrigger = (id: string) => {
        setLocalTriggers(prev => prev.map(t => t.id === id ? { ...t, enabled: !t.enabled } : t));
    };

    const handleGlobalExport = (format: 'csv' | 'json') => {
        const data = {
            exportDate: new Date().toISOString(),
            user: user.name,
            clients: clients,
            regulations: regulations
        };
        if (format === 'json') {
            exportToJSON(data, `terrat_audit_full_export_${new Date().getTime()}`);
        } else {
            exportToCSV(clients, `export_clients_${new Date().getTime()}`);
            exportToCSV(regulations, `export_veille_${new Date().getTime()}`);
        }
    };

    // Fix: Defined missing runBackup function to handle the trigger and local loading state
    const runBackup = async () => {
        setIsBackingUp(true);
        try {
            await onTriggerBackup();
        } catch (error) {
            console.error("Backup operation failed", error);
        } finally {
            setIsBackingUp(false);
        }
    };

    // Google Sheets OAuth handlers
    useEffect(() => {
        // Check connection status on mount
        setGoogleSheetsConnection(getGoogleSheetsConnection());

        const handleConnectionUpdate = () => {
            setGoogleSheetsConnection(getGoogleSheetsConnection());
            setIsConnecting(false);
        };

        window.addEventListener('google-sheets-connected', handleConnectionUpdate);
        window.addEventListener('google-sheets-disconnected', handleConnectionUpdate);

        // Check for connection updates periodically
        const checkInterval = setInterval(() => {
            const connection = getGoogleSheetsConnection();
            if (connection.connected !== googleSheetsConnection.connected) {
                setGoogleSheetsConnection(connection);
                setIsConnecting(false);
            }
        }, 1000);

        return () => {
            clearInterval(checkInterval);
            window.removeEventListener('google-sheets-connected', handleConnectionUpdate);
            window.removeEventListener('google-sheets-disconnected', handleConnectionUpdate);
        };
    }, [googleSheetsConnection.connected]);

    const handleConnectGoogleSheets = async () => {
        if (!isGoogleClientIdConfigured()) {
            setConnectionError(
                'Google Client ID non configuré.\n\n' +
                'Le développeur de l\'application doit configurer GOOGLE_CLIENT_ID dans les variables d\'environnement.\n\n' +
                'Obtenez votre Client ID depuis: https://console.cloud.google.com/apis/credentials'
            );
            return;
        }

        setConnectionError(null);
        setIsConnecting(true);
        try {
            await signInWithGoogle();
            // Connection will be updated via event listener
            setConnectionError(null);
        } catch (error) {
            console.error('Error connecting to Google Sheets:', error);
            const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue';
            setConnectionError(errorMessage);
            setIsConnecting(false);
        }
    };

    const handleDisconnectGoogleSheets = () => {
        if (confirm('Êtes-vous sûr de vouloir déconnecter votre compte Google Sheets ?')) {
            disconnectGoogleSheets();
            setGoogleSheetsConnection(getGoogleSheetsConnection());
        }
    };

    const handleOpenFolderSelection = async () => {
        if (!googleSheetsConnection.connected) {
            alert('Veuillez d\'abord connecter votre compte Google.');
            return;
        }

        setIsLoadingFolders(true);
        setShowFolderSelector(true);

        try {
            const folders = await listFolders();
            setAvailableFolders(folders);
        } catch (error) {
            console.error('Error fetching folders:', error);
            alert('Impossible de récupérer la liste des dossiers.');
            setShowFolderSelector(false);
        } finally {
            setIsLoadingFolders(false);
        }
    };

    const handleSelectFolder = (folder: { id: string, name: string }) => {
        onUpdateBackupConfig({ ...backupConfig, folderId: folder.id });
        setShowFolderSelector(false);
    };

    const [folderSearch, setFolderSearch] = useState('');

    const filteredFolders = availableFolders.filter(folder =>
        folder.name.toLowerCase().includes(folderSearch.toLowerCase())
    );

    const tabs = [
        { id: 'general', label: t('settings.tab.general', language), icon: User },
        { id: 'team', label: t('settings.tab.team', language), icon: Users },
        { id: 'automation', label: t('settings.tab.automation', language), icon: Zap },
        { id: 'integrations', label: t('settings.tab.integrations', language), icon: Cpu },
        { id: 'audit', label: t('settings.tab.audit', language), icon: Shield },
        { id: 'about', label: t('settings.tab.about', language), icon: Info },
    ];

    const renderContent = () => {
        switch (activeTab) {
            case 'general':
                return (
                    <div className="space-y-8 animate-in fade-in slide-in-from-right-4">
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="p-6 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                                <h3 className="text-sm font-black text-gray-800 uppercase tracking-widest flex items-center gap-2">
                                    <User size={18} className="text-blue-600" /> Profil Utilisateur
                                </h3>
                            </div>
                            <div className="p-8 grid grid-cols-1 md:grid-cols-4 gap-8">
                                <div className="flex flex-col items-center gap-4">
                                    <div className="w-24 h-24 rounded-3xl bg-blue-600 text-white flex items-center justify-center text-3xl font-black shadow-2xl shadow-blue-100">
                                        {profileData.initials}
                                    </div>
                                    <button className="text-[10px] font-black uppercase text-blue-600 hover:underline">Changer l'avatar</button>
                                </div>
                                <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block pl-1">Nom Complet</label>
                                        <input type="text" value={profileData.name} onChange={e => setProfileData({ ...profileData, name: e.target.value })} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block pl-1">Email Professionnel</label>
                                        <input type="email" value={profileData.email} onChange={e => setProfileData({ ...profileData, email: e.target.value })} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block pl-1">Initiales</label>
                                        <input type="text" maxLength={2} value={profileData.initials} onChange={e => setProfileData({ ...profileData, initials: e.target.value.toUpperCase() })} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block pl-1">Fuseau Horaire</label>
                                        <select value={profileData.timezone} onChange={e => setProfileData({ ...profileData, timezone: e.target.value })} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none">
                                            {TIMEZONES.map(tz => <option key={tz.value} value={tz.value}>{tz.label}</option>)}
                                        </select>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="p-6 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                                <h3 className="text-sm font-black text-gray-800 uppercase tracking-widest flex items-center gap-2">
                                    <Languages size={18} className="text-blue-600" /> Préférences Régionales
                                </h3>
                            </div>
                            <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block pl-1">Langue de l'interface</label>
                                    <select value={language} onChange={e => onLanguageChange(e.target.value as any)} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold outline-none">
                                        <option value="fr-FR">Français (France)</option>
                                        <option value="en-US">English (US)</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block pl-1">Thème visuel</label>
                                    <div className="flex gap-2">
                                        <button onClick={() => onThemeChange('light')} className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-black uppercase border transition-all ${theme === 'light' ? 'bg-blue-600 text-white border-blue-600 shadow-lg' : 'bg-gray-50 text-gray-400 border-gray-200'}`}>
                                            <Sun size={14} /> Clair
                                        </button>
                                        <button onClick={() => onThemeChange('dark')} className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-black uppercase border transition-all ${theme === 'dark' ? 'bg-slate-800 text-white border-slate-800 shadow-lg' : 'bg-gray-50 text-gray-400 border-gray-200'}`}>
                                            <Moon size={14} /> Sombre
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                );

            case 'team':
                return (
                    <div className="space-y-8 animate-in fade-in slide-in-from-right-4">
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="p-6 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                                <h3 className="text-sm font-black text-gray-800 uppercase tracking-widest flex items-center gap-2">
                                    <Users size={18} className="text-blue-600" /> Gestion de l'Équipe Audit
                                </h3>
                                <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-100">
                                    <UserPlus size={14} /> Inviter un membre
                                </button>
                            </div>
                            <div className="divide-y divide-gray-50">
                                {users.map(u => (
                                    <div key={u.id} className="p-6 flex items-center justify-between group hover:bg-gray-50 transition-all">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center font-black text-sm">
                                                {u.initials}
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <p className="font-bold text-gray-800">{u.name}</p>
                                                    {u.id === user.id && <span className="px-1.5 py-0.5 bg-blue-100 text-blue-600 rounded text-[8px] font-black uppercase">Vous</span>}
                                                </div>
                                                <p className="text-xs text-gray-500">{u.role} • {u.email}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4">
                                            <div className="text-right hidden md:block">
                                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Zone</p>
                                                <p className="text-xs text-gray-600">{u.timezone}</p>
                                            </div>
                                            <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button className="p-2 hover:bg-white rounded-lg border border-transparent hover:border-gray-200 text-gray-400 hover:text-blue-600 transition-all"><SettingsIcon size={16} /></button>
                                                <button className="p-2 hover:bg-white rounded-lg border border-transparent hover:border-gray-200 text-gray-400 hover:text-red-600 transition-all"><Archive size={16} /></button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                );

            case 'automation':
                return (
                    <div className="space-y-8 animate-in fade-in slide-in-from-right-4">
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="p-6 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                                <h3 className="text-sm font-black text-gray-800 uppercase tracking-widest flex items-center gap-2">
                                    <Zap size={18} className="text-blue-600" /> Flux d'Automatisation (Triggers)
                                </h3>
                                <div className="px-3 py-1 bg-green-50 text-green-600 rounded-full text-[10px] font-black uppercase">Système IA Actif</div>
                            </div>
                            <div className="p-6 space-y-4">
                                {localTriggers.map(trigger => (
                                    <div key={trigger.id} className="p-5 rounded-2xl border border-gray-100 bg-white shadow-sm flex items-center justify-between group hover:border-blue-200 transition-all">
                                        <div className="flex items-center gap-4">
                                            <div className={`p-3 rounded-xl ${trigger.enabled ? 'bg-blue-50 text-blue-600' : 'bg-gray-50 text-gray-400'}`}>
                                                <Zap size={20} />
                                            </div>
                                            <div>
                                                <p className="font-bold text-gray-800">{trigger.name}</p>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Événement:</span>
                                                    <span className="text-[10px] font-bold text-blue-600 px-2 bg-blue-50 rounded-full">{trigger.event}</span>
                                                    <ArrowRight size={10} className="text-gray-300" />
                                                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Action:</span>
                                                    <span className="text-[10px] font-bold text-indigo-600 px-2 bg-indigo-50 rounded-full">{trigger.action}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <button onClick={() => toggleTrigger(trigger.id)} className={`transition-all ${trigger.enabled ? 'text-blue-600' : 'text-gray-300'}`}>
                                            {trigger.enabled ? <ToggleRight size={40} /> : <ToggleLeft size={40} />}
                                        </button>
                                    </div>
                                ))}
                                <button className="w-full py-4 border-2 border-dashed border-gray-100 rounded-2xl text-xs font-black uppercase text-gray-400 hover:text-blue-600 hover:border-blue-100 hover:bg-blue-50/30 transition-all flex items-center justify-center gap-2">
                                    <Plus size={16} /> Créer une nouvelle règle métier
                                </button>
                            </div>
                        </div>
                    </div>
                );

            case 'integrations':
                return (
                    <div className="space-y-8 animate-in fade-in slide-in-from-right-4">
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="p-6 bg-gradient-to-r from-blue-600 to-blue-800 text-white flex justify-between items-center">
                                <div>
                                    <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                                        <Cloud size={20} /> Synchronisation Google Drive
                                    </h3>
                                    <p className="text-xs text-blue-100 mt-1">Sauvegarde automatique de la base de données Terrat Audit</p>
                                </div>
                                <div className="flex items-center gap-2 px-3 py-1 bg-white/20 rounded-full text-[10px] font-black uppercase">
                                    <CheckCircle size={12} className="text-green-300" /> Connecté
                                </div>
                            </div>

                            <div className="p-8 space-y-8">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Dossier de Destination (ID)</label>
                                                <div className="flex items-center gap-3">
                                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                                        <input
                                                            type="radio"
                                                            checked={!manualDriveLinkMode}
                                                            onChange={() => setManualDriveLinkMode(false)}
                                                            className="text-blue-600 focus:ring-blue-500 w-3 h-3"
                                                        />
                                                        <span className="text-xs font-medium text-gray-600">Sélectionner</span>
                                                    </label>
                                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                                        <input
                                                            type="radio"
                                                            checked={manualDriveLinkMode}
                                                            onChange={() => setManualDriveLinkMode(true)}
                                                            className="text-blue-600 focus:ring-blue-500 w-3 h-3"
                                                        />
                                                        <span className="text-xs font-medium text-gray-600">URL Manuelle</span>
                                                    </label>
                                                </div>
                                            </div>

                                            {manualDriveLinkMode ? (
                                                <div className="relative">
                                                    <HardDrive className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                                    <input
                                                        type="text"
                                                        placeholder="Collez l'URL du dossier Google Drive ici..."
                                                        value={backupConfig.folderId}
                                                        onChange={(e) => {
                                                            let val = e.target.value;
                                                            // Basic extraction logic if full URL is pasted
                                                            if (val.includes('/folders/')) {
                                                                const parts = val.split('/folders/');
                                                                if (parts[1]) {
                                                                    val = parts[1].split('?')[0].split('/')[0];
                                                                }
                                                            }
                                                            onUpdateBackupConfig({ ...backupConfig, folderId: val })
                                                        }}
                                                        className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono focus:ring-2 focus:ring-blue-500 outline-none"
                                                    />
                                                </div>
                                            ) : (
                                                <div className="flex gap-2">
                                                    <div className="flex-1 relative">
                                                        <HardDrive className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                                        <input type="text" readOnly value={backupConfig.folderId} className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono text-gray-500 outline-none cursor-not-allowed" />
                                                    </div>
                                                    <button onClick={handleOpenFolderSelection} className="px-4 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100 transition-colors border border-blue-100 flex items-center justify-center">
                                                        <LinkIcon size={18} />
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        {!backupConfig.folderId && (
                                            <div className="bg-amber-50 rounded-xl border border-amber-200 p-4 flex items-start gap-3">
                                                <AlertTriangle size={20} className="text-amber-600 mt-0.5 flex-shrink-0" />
                                                <div className="flex-1">
                                                    <h5 className="text-xs font-black text-amber-800 uppercase mb-1">Aucun dossier configuré</h5>
                                                    <p className="text-xs text-amber-700 leading-relaxed">
                                                        Veuillez sélectionner un dossier Google Drive pour activer la synchronisation automatique.
                                                        Cliquez sur l'icône de lien à droite du champ pour parcourir vos dossiers.
                                                    </p>
                                                </div>
                                            </div>
                                        )}

                                    </div>

                                    <div className="bg-slate-50 rounded-2xl border border-slate-100 p-6 flex flex-col justify-between">
                                        <div>
                                            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Statut</h4>
                                            <div className="space-y-3">
                                                <div className="flex justify-between items-center text-xs">
                                                    <span className="text-slate-500 font-bold">Dernière réussite :</span>
                                                    <span className="font-black text-slate-800">{backupConfig.lastBackup || '22/02/2025 09:00'}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Google Sheets OAuth Integration */}
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className={`p-6 flex justify-between items-center ${googleSheetsConnection.connected
                                ? 'bg-gradient-to-r from-green-600 to-green-800'
                                : 'bg-gradient-to-r from-gray-600 to-gray-800'
                                } text-white`}>
                                <div>
                                    <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                                        <FileSpreadsheet size={20} /> Connexion Google Sheets
                                    </h3>
                                    <p className="text-xs opacity-90 mt-1">Accédez et synchronisez vos données avec Google Sheets</p>
                                </div>
                                <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-black uppercase ${googleSheetsConnection.connected
                                    ? 'bg-white/20'
                                    : 'bg-white/10'
                                    }`}>
                                    {googleSheetsConnection.connected ? (
                                        <>
                                            <CheckCircle size={12} className="text-green-300" /> Connecté
                                        </>
                                    ) : (
                                        <>
                                            <X size={12} className="text-gray-300" /> Non connecté
                                        </>
                                    )}
                                </div>
                            </div>

                            <div className="p-8 space-y-6">
                                {googleSheetsConnection.connected ? (
                                    <div className="space-y-4">
                                        <div className="bg-green-50 rounded-2xl border border-green-100 p-6">
                                            <div className="space-y-3">
                                                <div className="flex justify-between items-center">
                                                    <span className="text-xs text-gray-600 font-bold">Compte connecté :</span>
                                                    <span className="text-sm font-black text-gray-800">{googleSheetsConnection.email || 'Compte Google'}</span>
                                                </div>
                                                {googleSheetsConnection.lastSync && (
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-xs text-gray-600 font-bold">Dernière synchronisation :</span>
                                                        <span className="text-sm font-black text-green-600">
                                                            {new Date(googleSheetsConnection.lastSync).toLocaleString('fr-FR')}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <button
                                            onClick={handleDisconnectGoogleSheets}
                                            className="w-full py-3 rounded-xl text-xs font-black uppercase bg-red-600 text-white hover:bg-red-700 transition-all shadow-lg shadow-red-100 flex items-center justify-center gap-2"
                                        >
                                            <X size={16} /> Déconnecter Google Sheets
                                        </button>
                                    </div>
                                ) : (
                                    <div className="space-y-6">
                                        <div className="bg-blue-50 rounded-2xl border border-blue-100 p-6">
                                            <div className="flex items-start gap-3">
                                                <Info size={20} className="text-blue-600 mt-0.5" />
                                                <div className="flex-1">
                                                    <h4 className="text-xs font-black text-blue-800 uppercase mb-2">Connexion avec Google</h4>
                                                    <p className="text-xs text-blue-700 leading-relaxed">
                                                        Connectez-vous avec votre compte Google pour accéder à vos Google Sheets.
                                                        Aucune configuration supplémentaire n'est nécessaire.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        {!isGoogleClientIdConfigured() && (
                                            <div className="bg-amber-50 rounded-2xl border border-amber-100 p-4">
                                                <div className="flex items-start gap-3">
                                                    <AlertTriangle size={18} className="text-amber-600 mt-0.5" />
                                                    <div className="flex-1">
                                                        <h5 className="text-[10px] font-black text-amber-800 uppercase mb-1">Configuration manquante</h5>
                                                        <p className="text-xs text-amber-700 leading-relaxed">
                                                            Le Client ID Google n'est pas configuré. Veuillez contacter l'administrateur système.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {connectionError && (
                                            <div className="bg-red-50 rounded-2xl border border-red-200 p-6">
                                                <div className="flex items-start gap-3">
                                                    <AlertTriangle size={20} className="text-red-600 mt-0.5 flex-shrink-0" />
                                                    <div className="flex-1">
                                                        <h5 className="text-xs font-black text-red-800 uppercase mb-2">Erreur de connexion</h5>
                                                        <p className="text-xs text-red-700 leading-relaxed whitespace-pre-line mb-4">
                                                            {connectionError}
                                                        </p>
                                                        {connectionError.includes('Accès refusé') && (
                                                            <div className="space-y-2 mt-4 pt-4 border-t border-red-200">
                                                                <p className="text-[10px] font-black text-red-800 uppercase">Configuration requise :</p>
                                                                <ol className="text-xs text-red-700 space-y-1 list-decimal list-inside">
                                                                    <li>Allez sur <a href="https://console.cloud.google.com/apis/credentials/consent" target="_blank" rel="noopener noreferrer" className="underline font-bold">OAuth Consent Screen</a></li>
                                                                    <li>Configurez l'écran de consentement (nom de l'app, logo, etc.)</li>
                                                                    <li>Ajoutez votre email dans "Test users" (si l'app est en mode test)</li>
                                                                    <li>Vérifiez que <code className="bg-red-100 px-1 rounded">{window.location.origin}</code> est dans les origines JavaScript autorisées</li>
                                                                    <li>Activez les APIs Google Sheets et Google Drive</li>
                                                                </ol>
                                                                <div className="flex gap-2 mt-3">
                                                                    <a
                                                                        href="https://console.cloud.google.com/apis/credentials/consent"
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="text-xs font-black text-red-700 hover:underline flex items-center gap-1"
                                                                    >
                                                                        Ouvrir OAuth Consent Screen <ArrowRight size={12} />
                                                                    </a>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <button
                                                        onClick={() => setConnectionError(null)}
                                                        className="text-red-400 hover:text-red-600 transition-colors"
                                                    >
                                                        <X size={16} />
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        <button
                                            onClick={handleConnectGoogleSheets}
                                            disabled={isConnecting || !isGoogleClientIdConfigured()}
                                            className={`w-full py-4 rounded-xl text-sm font-black uppercase flex items-center justify-center gap-3 transition-all shadow-lg ${isConnecting || !isGoogleClientIdConfigured()
                                                ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none'
                                                : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-blue-300'
                                                }`}
                                        >
                                            {isConnecting ? (
                                                <>
                                                    <RefreshCw className="animate-spin" size={20} /> Connexion en cours...
                                                </>
                                            ) : (
                                                <>
                                                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                                                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                                                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                                                    </svg>
                                                    Se connecter avec Google
                                                </>
                                            )}
                                        </button>

                                        <div className="text-center">
                                            <p className="text-[10px] text-gray-500">
                                                En vous connectant, vous autorisez l'application à accéder à vos Google Sheets
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                        {/* Folder Selection Modal */}
                        {showFolderSelector && (
                            <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
                                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
                                    <div className="p-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                                        <h3 className="text-sm font-black text-gray-800 uppercase tracking-widest flex items-center gap-2">
                                            <HardDrive size={16} className="text-blue-600" /> Sélectionner un dossier
                                        </h3>
                                        <button onClick={() => setShowFolderSelector(false)} className="text-gray-400 hover:text-gray-600">
                                            <X size={20} />
                                        </button>
                                    </div>

                                    {/* Search Bar */}
                                    <div className="p-3 border-b border-gray-100">
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                            <input
                                                type="text"
                                                placeholder="Rechercher un dossier..."
                                                value={folderSearch}
                                                onChange={(e) => setFolderSearch(e.target.value)}
                                                className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                            />
                                        </div>
                                    </div>

                                    <div className="max-h-[50vh] overflow-y-auto p-2">
                                        {isLoadingFolders ? (
                                            <div className="py-12 flex flex-col items-center justify-center text-gray-400 gap-3">
                                                <RefreshCw className="animate-spin" size={32} />
                                                <p className="text-xs font-bold uppercase tracking-widest">Chargement des dossiers...</p>
                                            </div>
                                        ) : filteredFolders.length > 0 ? (
                                            <div className="space-y-1">
                                                {filteredFolders.map(folder => (
                                                    <button
                                                        key={folder.id}
                                                        onClick={() => handleSelectFolder(folder)}
                                                        className={`w-full text-left p-3 rounded-xl hover:bg-blue-50 transition-colors group flex items-center gap-3 ${backupConfig.folderId === folder.id ? 'bg-blue-50 border border-blue-100' : 'border border-transparent'}`}
                                                    >
                                                        <div className={`p-2 rounded-lg ${backupConfig.folderId === folder.id ? 'bg-blue-200 text-blue-700' : 'bg-gray-100 text-gray-500 group-hover:bg-blue-100 group-hover:text-blue-600'}`}>
                                                            <FolderIcon size={18} />
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <p className={`text-sm font-bold truncate ${backupConfig.folderId === folder.id ? 'text-blue-900' : 'text-gray-700'}`}>{folder.name}</p>
                                                            <p className="text-[10px] text-gray-400 font-mono truncate">{folder.id}</p>
                                                        </div>
                                                        {backupConfig.folderId === folder.id && <CheckCircle size={16} className="text-blue-600" />}
                                                    </button>
                                                ))}
                                            </div>
                                        ) : folderSearch ? (
                                            <div className="py-12 flex flex-col items-center justify-center text-gray-400 gap-3">
                                                <Search size={32} className="opacity-20" />
                                                <p className="text-xs font-bold uppercase tracking-widest">Aucun résultat</p>
                                                <p className="text-xs text-gray-500">Essayez un autre terme de recherche</p>
                                            </div>
                                        ) : (
                                            <div className="py-12 flex flex-col items-center justify-center text-gray-400 gap-3">
                                                <FolderIcon size={32} className="opacity-20" />
                                                <p className="text-xs font-bold uppercase tracking-widest">Aucun dossier trouvé</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                );

            case 'audit':
                return (
                    <div className="space-y-8 animate-in fade-in slide-in-from-right-4">
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="p-6 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                                <h3 className="text-sm font-black text-gray-800 uppercase tracking-widest flex items-center gap-2">
                                    <Shield size={18} className="text-blue-600" /> Préférences d'Audit & SLAs
                                </h3>
                            </div>
                            <div className="p-8 space-y-8">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block pl-1">Délai de traitement standard (jours)</label>
                                            <div className="flex items-center gap-4">
                                                <Timer size={20} className="text-blue-500" />
                                                <input type="range" min="1" max="14" value={auditPrefs.defaultSla} onChange={e => setAuditPrefs({ ...auditPrefs, defaultSla: parseInt(e.target.value) })} className="flex-1" />
                                                <span className="w-12 text-center font-black text-blue-600 bg-blue-50 py-1 rounded-lg">{auditPrefs.defaultSla}j</span>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block pl-1">Seuil Alerte Critique (heures)</label>
                                            <input type="number" value={auditPrefs.criticalThreshold} onChange={e => setAuditPrefs({ ...auditPrefs, criticalThreshold: parseInt(e.target.value) })} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" />
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block pl-1">Départements Clients (Impacts)</label>
                                        <div className="flex flex-wrap gap-2">
                                            {auditPrefs.standardDepts.map(dept => (
                                                <div key={dept} className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold border border-slate-200">
                                                    <Building size={12} /> {dept}
                                                    <button className="text-slate-400 hover:text-red-500"><X size={10} /></button>
                                                </div>
                                            ))}
                                            <button className="px-3 py-1.5 border-2 border-dashed border-gray-200 rounded-xl text-[10px] font-black uppercase text-gray-400 hover:text-blue-600 hover:border-blue-200 transition-all flex items-center gap-1">
                                                <Plus size={12} /> Ajouter
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden p-8">
                            <div className="flex items-center gap-4 text-orange-600 bg-orange-50 p-4 rounded-2xl border border-orange-100">
                                <AlertTriangle size={24} />
                                <p className="text-xs font-bold leading-relaxed">
                                    Ces paramètres impactent directement les calculs de criticité du Dashboard et les rapports PDF envoyés aux clients. Toute modification doit être validée par le Responsable Conformité.
                                </p>
                            </div>
                        </div>
                    </div>
                );

            case 'about':
                return (
                    <div className="space-y-8 animate-in fade-in slide-in-from-right-4">
                        <div className="bg-slate-900 rounded-[2.5rem] p-10 text-white relative overflow-hidden shadow-2xl">
                            <div className="absolute top-0 right-0 p-10 opacity-10"><Shield size={180} /></div>
                            <div className="relative z-10">
                                <div className="flex items-center gap-4 mb-8">
                                    <div className="p-4 bg-blue-600 rounded-3xl shadow-xl shadow-blue-900/50">
                                        <SettingsIcon size={40} className="text-white" />
                                    </div>
                                    <div>
                                        <h2 className="text-3xl font-black tracking-tighter">SENTINELLE <span className="text-blue-500">v2.1.0-pro</span></h2>
                                        <p className="text-slate-400 text-sm font-bold uppercase tracking-widest">Aeronautical Compliance OS</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                    <div className="space-y-6">
                                        <p className="text-slate-300 text-sm leading-relaxed italic">
                                            "Sentinelle est le système d'exploitation de nouvelle génération conçu pour transformer la veille réglementaire passive en intelligence d'audit proactive."
                                        </p>
                                        <div className="flex gap-3">
                                            <div className="px-4 py-2 bg-white/5 rounded-xl border border-white/10">
                                                <p className="text-[10px] text-slate-500 font-black uppercase">Statut</p>
                                                <p className="text-xs font-bold text-green-400">Stable</p>
                                            </div>
                                            <div className="px-4 py-2 bg-white/5 rounded-xl border border-white/10">
                                                <p className="text-[10px] text-slate-500 font-black uppercase">Moteur IA</p>
                                                <p className="text-xs font-bold">Gemini 3 Pro</p>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="space-y-4">
                                        <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Crédits & Réalisation</h4>
                                        <div className="space-y-2">
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-slate-400">Propriété intellectuelle :</span>
                                                <span className="font-bold text-blue-400">Yann Terrat / Audit Expert</span>
                                            </div>
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-slate-400">Développement System :</span>
                                                <span className="font-bold">Operations.Sync™</span>
                                            </div>
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-slate-400">Dernière mise à jour :</span>
                                                <span className="font-bold text-slate-200">{APP_LAST_UPDATE}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="p-6 bg-white rounded-3xl border border-gray-100 shadow-sm flex flex-col items-center text-center group hover:border-blue-500 transition-all">
                                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform"><HelpCircle size={24} /></div>
                                <h5 className="font-black text-slate-800 text-xs uppercase mb-2">Centre d'aide</h5>
                                <p className="text-[10px] text-slate-500 leading-relaxed mb-4">Documentation complète sur l'utilisation du Reasoning Engine.</p>
                                <button className="text-[10px] font-black text-blue-600 uppercase hover:underline">Accéder aux guides</button>
                            </div>
                            <div className="p-6 bg-white rounded-3xl border border-gray-100 shadow-sm flex flex-col items-center text-center group hover:border-indigo-500 transition-all">
                                <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform"><Key size={24} /></div>
                                <h5 className="font-black text-slate-800 text-xs uppercase mb-2">Sécurité des Données</h5>
                                <p className="text-[10px] text-slate-500 leading-relaxed mb-4">Détails sur le chiffrement AES-256 et la conformité RGPD.</p>
                                <button className="text-[10px] font-black text-indigo-600 uppercase hover:underline">Lire le livre blanc</button>
                            </div>
                            <div className="p-6 bg-white rounded-3xl border border-gray-100 shadow-sm flex flex-col items-center text-center group hover:border-slate-800 transition-all">
                                <div className="w-12 h-12 bg-slate-50 text-slate-800 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform"><ShieldAlert size={24} /></div>
                                <h5 className="font-black text-slate-800 text-xs uppercase mb-2">Statut Juridique</h5>
                                <p className="text-[10px] text-slate-500 leading-relaxed mb-4">Conditions générales d'utilisation et limitations de responsabilité.</p>
                                <button className="text-[10px] font-black text-slate-800 uppercase hover:underline">Mentions légales</button>
                            </div>
                        </div>
                    </div>
                );

            default:
                return <div className="text-center py-20 text-gray-400 italic">Contenu standard des paramètres ({activeTab}).</div>;
        }
    };

    return (
        <div className="flex h-full gap-6">
            <div className="w-64 shrink-0">
                <h2 className="text-2xl font-black text-gray-800 mb-1 uppercase tracking-tight">Configuration</h2>
                <p className="text-sm text-gray-500 mb-8">Pilotage du système Sentinelle</p>
                <nav className="space-y-1">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-black uppercase tracking-tight transition-all ${activeTab === tab.id
                                ? 'bg-blue-600 text-white shadow-xl shadow-blue-100 border-blue-500'
                                : 'text-gray-600 hover:bg-white'
                                }`}
                        >
                            <tab.icon size={18} strokeWidth={2.5} />
                            {tab.label}
                        </button>
                    ))}
                </nav>

                <div className="mt-8 p-4 bg-red-50 rounded-2xl border border-red-100">
                    <button onClick={onLogout} className="w-full flex items-center gap-3 px-2 py-1 text-xs font-black text-red-600 uppercase hover:underline">
                        <LogOut size={16} /> Déconnexion
                    </button>
                </div>
            </div>

            <div className="flex-1 min-w-0 flex flex-col relative pb-20">
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {renderContent()}
                </div>

                {activeTab !== 'about' && (
                    <div className="sticky bottom-0 bg-white/80 backdrop-blur p-4 border border-gray-200 flex justify-between items-center shadow-2xl rounded-3xl mx-4 transform -translate-y-6 z-10">
                        <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest pl-4">Modifications système prêtes</p>
                        <button onClick={handleSave} className={`px-8 py-3 rounded-2xl text-sm font-black uppercase text-white flex items-center gap-2 transition-all ${saved ? 'bg-green-500' : 'bg-gray-900 hover:bg-black'}`}>
                            {saved ? <Check size={18} /> : <Save size={18} />}
                            {saved ? 'Enregistré' : 'Sauvegarder les modifications'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Settings;
