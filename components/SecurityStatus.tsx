import React, { useState } from 'react';
import { ShieldCheck, Lock, Users, FileCheck, AlertTriangle, X, CheckCircle, Activity, Key, RefreshCw, ShieldAlert, Eye, Settings, Power, BookOpen, ChevronRight, ArrowRight } from 'lucide-react';

const SECURITY_RESOLUTIONS: Record<string, { title: string, steps: string[] }> = {
    '2 comptes inactifs détectés': {
        title: 'Procédure : Gestion des Comptes Inactifs',
        steps: [
            'Accédez à la console d\'administration Google Workspace (admin.google.com).',
            'Allez dans "Annuaire" > "Utilisateurs".',
            'Cliquez sur "Ajouter un filtre" et sélectionnez "Dernière connexion".',
            'Définissez la période sur "Avant le [Date d\'il y a 90 jours]".',
            'Sélectionnez les utilisateurs listés (ex: a.martin, j.doe).',
            'Cliquez sur "Plus" > "Suspendre l\'utilisateur" pour bloquer l\'accès sans supprimer les données.',
            'Envoyez un email au manager concerné pour confirmation de suppression.'
        ]
    },
    'Règle enfreinte : DLP-PART145-RESTRICTED': {
        title: 'Procédure : Réponse Incident DLP',
        steps: [
            'Identifiez le fichier partagé dans le log d\'audit Drive.',
            'Contactez immédiatement l\'utilisateur propriétaire (stagiaire@terrat-audit.com).',
            'Dans l\'outil d\'audit, sélectionnez l\'événement et cliquez sur "Révoquer le partage externe".',
            'Vérifiez si le fichier a été téléchargé par le destinataire externe.',
            'Ouvrir une action corrective (AC) dans le système Qualité.'
        ]
    }
};

const SecurityStatus: React.FC = () => {
  const [activeBreach, setActiveBreach] = useState(false);
  const [showApiModal, setShowApiModal] = useState(false);
  const [selectedModule, setSelectedModule] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);

  // API State
  const [apiStatus, setApiStatus] = useState<'connected' | 'revoked'>('connected');
  const [apiLoading, setApiLoading] = useState(false);

  // Resolution Guide State
  const [selectedGuide, setSelectedGuide] = useState<{ title: string, steps: string[] } | null>(null);

  // Mock data for detailed views
  const moduleDetails: Record<string, any> = {
    'dlp': {
        title: 'Prévention Perte de Données (DLP)',
        logs: [
            { time: '10:45', event: 'Scan sortant Gmail', status: 'OK', detail: 'Aucun mot-clé sensible détecté' },
            { time: '10:30', event: 'Scan Drive "Manuels"', status: 'OK', detail: 'Vérification PII négative' },
            { time: '09:15', event: 'Règle "Part-145 Confidential" mise à jour', status: 'Info', detail: 'Admin: Yann Terrat' },
        ]
    },
    'access': {
        title: 'Contrôle d\'Accès & Identité',
        logs: [
            { time: '10:55', event: 'Login Succès', status: 'OK', detail: 'yann.terrat@terrat-audit.com (2FA)' },
            { time: '09:00', event: 'Revue périodique des droits', status: 'Warning', detail: '2 comptes inactifs détectés' },
            { time: 'Hier', event: 'Nouvel utilisateur ajouté', status: 'Info', detail: 'audit.guest@partner.com' },
        ]
    },
    'integrity': {
        title: 'Intégrité Documentaire',
        logs: [
            { time: '11:00', event: 'Hash Check: MOE-REV-24.pdf', status: 'Verified', detail: 'Signature valide (SHA-256)' },
            { time: '10:00', event: 'Versionning Drive', status: 'OK', detail: 'Historique des versions cohérent' },
        ]
    }
  };

  const handleSimulateBreach = () => {
    setActiveBreach(true);
  };

  const handleResolveBreach = () => {
    setResolving(true);
    setTimeout(() => {
        setActiveBreach(false);
        setResolving(false);
    }, 2000);
  };

  const handleToggleApiAccess = () => {
      setApiLoading(true);
      setTimeout(() => {
          setApiStatus(prev => prev === 'connected' ? 'revoked' : 'connected');
          setApiLoading(false);
      }, 1500);
  };

  const handleLogClick = (log: any) => {
      if (log.status === 'Warning' && SECURITY_RESOLUTIONS[log.detail]) {
          setSelectedGuide(SECURITY_RESOLUTIONS[log.detail]);
      }
  };

  return (
    <div className="space-y-6 relative">
        <div className="flex justify-between items-center mb-4">
             <h2 className="text-2xl font-bold text-gray-800">Centre de Sécurité & Conformité</h2>
             {!activeBreach && (
                 <button 
                    onClick={handleSimulateBreach}
                    className="px-4 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm font-medium hover:bg-gray-200 flex items-center gap-2"
                 >
                    <Activity size={16} /> Simuler une Menace
                 </button>
             )}
        </div>

        {/* Main Status Banner */}
        <div className={`rounded-2xl p-8 text-white shadow-xl transition-all duration-500 ${
            activeBreach ? 'bg-gradient-to-r from-red-700 to-red-900 animate-pulse' : 'bg-gradient-to-r from-blue-700 to-blue-900'
        }`}>
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div>
                    <h2 className="text-3xl font-bold mb-2 flex items-center gap-3">
                        {activeBreach ? (
                            <>
                                <AlertTriangle size={32} className="text-yellow-300" />
                                ALERTE DE SÉCURITÉ CRITIQUE
                            </>
                        ) : (
                            'Bouclier de Sécurité Workspace'
                        )}
                    </h2>
                    <p className={`max-w-xl text-lg ${activeBreach ? 'text-red-100' : 'text-blue-200'}`}>
                        {activeBreach 
                            ? "Une violation potentielle des politiques de données a été détectée. Action immédiate requise." 
                            : "Surveillance active de Google Workspace pour les fuites de données et l'intégrité réglementaire."
                        }
                    </p>
                </div>
                <div className={`flex items-center gap-4 p-4 rounded-xl backdrop-blur-sm border ${
                    activeBreach ? 'bg-red-950/30 border-red-500/50' : 'bg-white/10 border-white/20'
                }`}>
                    <div className={`p-3 rounded-full ${activeBreach ? 'bg-red-600 animate-bounce' : 'bg-green-500'}`}>
                        {activeBreach ? <ShieldAlert size={32} /> : <ShieldCheck size={32} />}
                    </div>
                    <div>
                        <p className={`text-xs uppercase tracking-wider font-bold ${activeBreach ? 'text-red-200' : 'text-blue-200'}`}>Statut Global</p>
                        <p className="text-xl font-bold">{activeBreach ? 'Menace Active' : 'Sécurisé & Conforme'}</p>
                    </div>
                </div>
            </div>
        </div>

        {/* Incident Response Panel (Visible only on Breach) */}
        {activeBreach && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 animate-in slide-in-from-top-4">
                <h3 className="text-lg font-bold text-red-900 flex items-center gap-2 mb-4">
                    <AlertTriangle size={20} /> Incident Détecté : Partage Externe Non Autorisé
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white p-4 rounded-lg border border-red-100 shadow-sm">
                        <h4 className="text-xs font-bold text-gray-500 uppercase mb-3">Détails de l'incident</h4>
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between border-b border-gray-100 pb-2">
                                <span className="text-gray-600">Fichier concerné :</span>
                                <span className="font-mono font-medium text-red-700">Manuel_MOE_Rev24.pdf</span>
                            </div>
                            <div className="flex justify-between border-b border-gray-100 pb-2">
                                <span className="text-gray-600">Utilisateur source :</span>
                                <span className="font-medium text-gray-800">stagiaire@terrat-audit.com</span>
                            </div>
                            <div className="flex justify-between border-b border-gray-100 pb-2">
                                <span className="text-gray-600">Destinataire externe :</span>
                                <span className="font-medium text-gray-800">unknown@gmail.com</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-600">Règle enfreinte :</span>
                                <span className="font-medium text-red-600">DLP-PART145-RESTRICTED</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-4 rounded-lg border border-red-100 shadow-sm flex flex-col justify-between">
                        <div>
                            <h4 className="text-xs font-bold text-gray-500 uppercase mb-3">Actions Recommandées & Solutions</h4>
                            <p className="text-sm text-gray-600 mb-4">
                                Le système a bloqué le partage mais le lien est toujours actif. Il est recommandé de révoquer les droits immédiatement.
                            </p>
                            <button 
                                onClick={() => setSelectedGuide(SECURITY_RESOLUTIONS['Règle enfreinte : DLP-PART145-RESTRICTED'])}
                                className="text-sm text-red-600 hover:text-red-800 underline flex items-center gap-1 mb-4"
                            >
                                <BookOpen size={14} /> Voir la procédure manuelle
                            </button>
                        </div>
                        <button 
                            onClick={handleResolveBreach}
                            disabled={resolving}
                            className="w-full py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold flex items-center justify-center gap-2 transition-all shadow-sm"
                        >
                            {resolving ? (
                                <>
                                    <RefreshCw className="animate-spin" size={18} /> Application des correctifs...
                                </>
                            ) : (
                                <>
                                    <ShieldAlert size={18} /> Révoquer l'accès & Isoler l'utilisateur
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        )}

        {/* Interactive Modules Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <button 
                onClick={() => setSelectedModule('dlp')}
                className={`bg-white p-6 rounded-xl border shadow-sm hover:shadow-md transition-all text-left group ${
                    activeBreach ? 'border-red-300 ring-2 ring-red-100' : 'border-gray-200 hover:border-blue-300'
                }`}
            >
                <div className="flex items-center justify-between mb-4">
                    <div className={`flex items-center gap-3 ${activeBreach ? 'text-red-600' : 'text-blue-600'}`}>
                        <Lock size={24} />
                        <h3 className="font-bold text-gray-800 group-hover:text-blue-700">Prévention Perte (DLP)</h3>
                    </div>
                    <Eye size={16} className="text-gray-300 group-hover:text-blue-500" />
                </div>
                <p className="text-sm text-gray-500 mb-4">
                    Scan des envois Gmail et partages Drive pour contenu restreint des manuels Part-145.
                </p>
                <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className={`${activeBreach ? 'bg-red-500' : 'bg-green-500'} h-2 rounded-full`} style={{ width: activeBreach ? '45%' : '100%' }}></div>
                </div>
                <p className={`text-xs mt-2 font-medium ${activeBreach ? 'text-red-600' : 'text-green-600'}`}>
                    {activeBreach ? 'Règles violées détectées' : '100% Surveillé'}
                </p>
            </button>

            <button 
                onClick={() => setSelectedModule('access')}
                className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all text-left hover:border-blue-300 group"
            >
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3 text-blue-600">
                        <Users size={24} />
                        <h3 className="font-bold text-gray-800 group-hover:text-blue-700">Contrôle d'Accès</h3>
                    </div>
                    <Eye size={16} className="text-gray-300 group-hover:text-blue-500" />
                </div>
                <p className="text-sm text-gray-500 mb-4">
                    Audit des permissions utilisateurs sur les dossiers réglementaires. Aucun partage externe détecté.
                </p>
                <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className="bg-green-500 h-2 rounded-full" style={{ width: '98%' }}></div>
                </div>
                <p className="text-xs text-green-600 mt-2 font-medium">2 Invités Externes à Revoir</p>
            </button>

            <button 
                onClick={() => setSelectedModule('integrity')}
                className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all text-left hover:border-blue-300 group"
            >
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3 text-blue-600">
                        <FileCheck size={24} />
                        <h3 className="font-bold text-gray-800 group-hover:text-blue-700">Intégrité Documentaire</h3>
                    </div>
                    <Eye size={16} className="text-gray-300 group-hover:text-blue-500" />
                </div>
                <p className="text-sm text-gray-500 mb-4">
                    Vérification du contrôle de version et des signatures électroniques sur les mises à jour récentes.
                </p>
                <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className="bg-green-500 h-2 rounded-full" style={{ width: '100%' }}></div>
                </div>
                <p className="text-xs text-green-600 mt-2 font-medium">Vérifié</p>
            </button>
        </div>

        {/* API Connection UI */}
        <div className={`bg-gray-50 rounded-xl border border-dashed border-gray-300 p-8 flex flex-col items-center justify-center text-center transition-colors ${apiStatus === 'revoked' ? 'bg-red-50 border-red-200' : ''}`}>
            {apiStatus === 'connected' ? (
                <>
                    <h3 className="text-gray-800 font-bold mb-2 flex items-center gap-2">
                        <Activity size={18} className="text-green-600" /> Intégration API Google Workspace
                    </h3>
                    <p className="text-gray-500 text-sm max-w-md mb-6">
                        Connecté via Compte de Service (client_id: 1045...8821). Portées incluses : Drive (Lecture seule), Gmail (Métadonnées), Admin Directory.
                    </p>
                </>
            ) : (
                <>
                     <h3 className="text-red-800 font-bold mb-2 flex items-center gap-2">
                        <ShieldAlert size={18} /> Intégration API Désactivée
                    </h3>
                    <p className="text-red-500 text-sm max-w-md mb-6">
                        La connexion à Google Workspace est révoquée. Les scans de sécurité automatiques sont suspendus.
                    </p>
                </>
            )}
            
            <button 
                onClick={() => setShowApiModal(true)}
                className="px-4 py-2 bg-white border border-gray-300 rounded shadow-sm text-sm text-gray-700 hover:bg-gray-50 font-medium flex items-center gap-2"
            >
                <Key size={14} /> Gérer les Identifiants API
            </button>
        </div>

        {/* Module Detail Modal */}
        {selectedModule && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 flex flex-col max-h-[90vh]">
                    <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center shrink-0">
                        <h3 className="font-bold text-gray-800 flex items-center gap-2">
                            <Activity size={18} /> {moduleDetails[selectedModule].title}
                        </h3>
                        <button onClick={() => setSelectedModule(null)} className="text-gray-400 hover:text-gray-600">
                            <X size={20} />
                        </button>
                    </div>
                    <div className="p-6 overflow-y-auto">
                        <h4 className="text-xs font-bold text-gray-500 uppercase mb-4">Derniers Logs d'Activité</h4>
                        <div className="space-y-3">
                            {moduleDetails[selectedModule].logs.map((log: any, i: number) => {
                                const isWarning = log.status === 'Warning';
                                const hasGuide = SECURITY_RESOLUTIONS[log.detail];
                                
                                return (
                                <div 
                                    key={i} 
                                    onClick={() => isWarning && hasGuide ? handleLogClick(log) : null}
                                    className={`flex items-center justify-between p-3 rounded border transition-colors ${
                                        isWarning && hasGuide 
                                            ? 'bg-orange-50 border-orange-200 cursor-pointer hover:bg-orange-100 group' 
                                            : 'bg-gray-50 border-gray-100'
                                    }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <span className="text-xs font-mono text-gray-400">{log.time}</span>
                                        <div>
                                            <p className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                                                {log.event}
                                                {isWarning && hasGuide && (
                                                    <span className="text-[10px] text-orange-600 bg-white px-1.5 rounded border border-orange-200 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                                                        <BookOpen size={10} /> Voir solution
                                                    </span>
                                                )}
                                            </p>
                                            <p className="text-xs text-gray-500">{log.detail}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className={`text-xs px-2 py-1 rounded font-bold ${
                                            log.status === 'OK' || log.status === 'Verified' ? 'bg-green-100 text-green-700' :
                                            log.status === 'Warning' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'
                                        }`}>
                                            {log.status}
                                        </span>
                                        {isWarning && hasGuide && <ChevronRight size={16} className="text-orange-400" />}
                                    </div>
                                </div>
                            )})}
                        </div>
                    </div>
                    <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end shrink-0">
                        <button onClick={() => setSelectedModule(null)} className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-300">Fermer</button>
                    </div>
                </div>
            </div>
        )}

        {/* API Settings Modal */}
        {showApiModal && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95">
                    <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                        <h3 className="font-bold text-gray-800 flex items-center gap-2">
                            <Settings size={18} /> Configuration API Google Workspace
                        </h3>
                        <button onClick={() => setShowApiModal(false)} className="text-gray-400 hover:text-gray-600">
                            <X size={20} />
                        </button>
                    </div>
                    <div className="p-6 space-y-6">
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase block mb-2">Statut de la Connexion</label>
                            {apiStatus === 'connected' ? (
                                <div className="flex items-center gap-2 text-green-600 bg-green-50 p-3 rounded border border-green-100">
                                    <CheckCircle size={18} />
                                    <span className="font-medium text-sm">Authentifié (Service Account)</span>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 text-red-600 bg-red-50 p-3 rounded border border-red-100">
                                    <X size={18} />
                                    <span className="font-medium text-sm">Accès Révoqué (Déconnecté)</span>
                                </div>
                            )}
                        </div>
                        
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase block mb-2">Scopes (Permissions)</label>
                            <div className={`space-y-2 ${apiStatus === 'revoked' ? 'opacity-50 grayscale' : ''}`}>
                                <div className="flex items-center justify-between p-2 border border-gray-200 rounded">
                                    <span className="text-sm font-mono text-gray-600">https://www.googleapis.com/auth/drive.readonly</span>
                                    <span className="text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-500">Actif</span>
                                </div>
                                <div className="flex items-center justify-between p-2 border border-gray-200 rounded">
                                    <span className="text-sm font-mono text-gray-600">https://www.googleapis.com/auth/gmail.metadata</span>
                                    <span className="text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-500">Actif</span>
                                </div>
                                <div className="flex items-center justify-between p-2 border border-gray-200 rounded">
                                    <span className="text-sm font-mono text-gray-600">https://www.googleapis.com/auth/admin.directory.user.readonly</span>
                                    <span className="text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-500">Actif</span>
                                </div>
                            </div>
                        </div>

                        <div className="pt-2">
                             <button 
                                onClick={handleToggleApiAccess}
                                disabled={apiLoading}
                                className={`w-full py-3 rounded font-bold text-sm transition-colors flex items-center justify-center gap-2 ${
                                    apiStatus === 'connected' 
                                        ? 'bg-white border border-red-200 text-red-600 hover:bg-red-50' 
                                        : 'bg-blue-600 text-white hover:bg-blue-700'
                                }`}
                             >
                                 {apiLoading ? (
                                     <RefreshCw className="animate-spin" size={16} />
                                 ) : apiStatus === 'connected' ? (
                                     <>
                                        <Power size={16} /> Révoquer les accès API
                                     </>
                                 ) : (
                                     <>
                                        <RefreshCw size={16} /> Reconnecter l'API
                                     </>
                                 )}
                             </button>
                             {apiStatus === 'revoked' && (
                                 <p className="text-xs text-center text-gray-500 mt-2">
                                     Cliquez pour régénérer le token d'accès et reprendre la surveillance.
                                 </p>
                             )}
                        </div>
                    </div>
                </div>
            </div>
        )}

        {/* Resolution Guide Overlay */}
        {selectedGuide && (
             <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-end">
                 <div className="w-full max-w-md h-full bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
                     <div className="p-4 border-b border-gray-100 bg-blue-50 flex justify-between items-center">
                         <h4 className="font-bold text-blue-900 flex items-center gap-2">
                             <BookOpen size={18} /> Guide de Résolution
                         </h4>
                         <button onClick={() => setSelectedGuide(null)} className="text-blue-400 hover:text-blue-700">
                             <X size={20} />
                         </button>
                     </div>
                     <div className="p-6 overflow-y-auto">
                         <h3 className="font-bold text-lg text-gray-800 mb-6">{selectedGuide.title}</h3>
                         <div className="space-y-6">
                             {selectedGuide.steps.map((step, idx) => (
                                 <div key={idx} className="flex gap-4">
                                     <div className="flex flex-col items-center">
                                        <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 font-bold text-sm flex items-center justify-center shrink-0 border border-blue-200">
                                            {idx + 1}
                                        </div>
                                        {idx < selectedGuide.steps.length - 1 && (
                                            <div className="w-0.5 bg-blue-100 h-full mt-2"></div>
                                        )}
                                     </div>
                                     <p className="text-sm text-gray-600 pt-1 leading-relaxed">{step}</p>
                                 </div>
                             ))}
                         </div>
                     </div>
                     <div className="p-4 border-t border-gray-200 mt-auto bg-gray-50">
                         <button 
                            onClick={() => setSelectedGuide(null)} 
                            className="w-full py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2"
                         >
                             <CheckCircle size={18} /> J'ai appliqué la solution
                         </button>
                     </div>
                 </div>
             </div>
        )}
    </div>
  );
};

export default SecurityStatus;