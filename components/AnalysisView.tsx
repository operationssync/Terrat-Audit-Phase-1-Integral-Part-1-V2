
import React, { useState, useEffect } from 'react';
import { RegulationUpdate, AnalysisResult, ImpactLevel, ServiceLevel, Client } from '../types';
import { analyzeRegulation } from '../services/geminiService';
import { generateClientPDF } from '../services/pdfService';
import { BrainCircuit, Check, ArrowLeft, Loader2, Users, FolderOpen, Table, Bot, Mail, Edit, CheckCircle, RefreshCw, BellRing, Copy, FileText, DownloadCloud, FileSpreadsheet, ExternalLink, Archive, Calendar } from 'lucide-react';
import { INTERNAL_ARCHIVE_DRIVE_LINK } from '../constants';

interface AnalysisViewProps {
  regulation: RegulationUpdate;
  clients: Client[];
  onBack: () => void;
  onAnalysisComplete: (id: string, result: AnalysisResult) => void;
}

const AnalysisView: React.FC<AnalysisViewProps> = ({ regulation, clients, onBack, onAnalysisComplete }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Local state for analysis result if not already in regulation
  const [result, setResult] = useState<AnalysisResult | undefined>(regulation.analysis);
  
  // State for editable Analysis Fields
  const [editableSummary, setEditableSummary] = useState<string>('');
  const [editableImpactDetailed, setEditableImpactDetailed] = useState<string>('');
  const [editableActions, setEditableActions] = useState<string>('');
  const [editableProposal, setEditableProposal] = useState<string>('');
  const [editableDeadline, setEditableDeadline] = useState<string>('');
  
  // State for "Veille 3" processing
  const [syncedVeille3, setSyncedVeille3] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // State for PDF Generation
  const [generatingPDFs, setGeneratingPDFs] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generatedFiles, setGeneratedFiles] = useState<{client: string, fileName: string, folderLink?: string}[]>([]);

  // State for Notification Center
  const [notifiedClients, setNotifiedClients] = useState<string[]>([]);
  const [processingNotifications, setProcessingNotifications] = useState(false);

  // State for Internal Archive (No clients impacted)
  const [internalArchived, setInternalArchived] = useState(false);

  // State for Deliverable Tabs & Email Customization
  const [activeDeliverableTab, setActiveDeliverableTab] = useState<ServiceLevel>(ServiceLevel.LEVEL_3);
  const [selectedEmailClient, setSelectedEmailClient] = useState<Client | null>(null);
  const [customEmailBody, setCustomEmailBody] = useState<string>('');

  // Filter clients by level AND by matching tags (Strict Impact Logic) & not archived
  const isClientImpacted = (client: Client) => {
      return client.status !== 'Archived' && client.status !== 'Deleted' && client.tags?.some(tag => regulation.tags?.includes(tag));
  };

  const level1Clients = clients.filter(c => c.serviceLevel === ServiceLevel.LEVEL_1 && isClientImpacted(c));
  const level2Clients = clients.filter(c => c.serviceLevel === ServiceLevel.LEVEL_2 && isClientImpacted(c));
  const level3Clients = clients.filter(c => c.serviceLevel === ServiceLevel.LEVEL_3 && isClientImpacted(c));
  
  const allImpactedClients = [...level1Clients, ...level2Clients, ...level3Clients];

  // Initialize editable fields when result loads
  useEffect(() => {
      if (result) {
          setEditableSummary(result.summary);
          setEditableImpactDetailed(result.impactDetailed || '');
          setEditableActions(result.requiredActions.join('\n'));
          setEditableProposal(result.manualUpdateProposal || '');
          
          // Deadline handling
          const dateParts = result.deadline?.split('/');
          if (dateParts && dateParts.length === 3) {
              setEditableDeadline(`${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`);
          }
      }
  }, [result]);

  // Auto-select first client when tab changes and regenerate email template
  useEffect(() => {
      const currentList = 
        activeDeliverableTab === ServiceLevel.LEVEL_3 ? level3Clients :
        activeDeliverableTab === ServiceLevel.LEVEL_2 ? level2Clients : 
        level1Clients;
      
      if (currentList.length > 0) {
          setSelectedEmailClient(currentList[0]);
          // Reset custom email to default template when switching tabs/clients context
          setCustomEmailBody(generateDefaultEmail(currentList[0], activeDeliverableTab));
      } else {
          setSelectedEmailClient(null);
          setCustomEmailBody('');
      }
  }, [activeDeliverableTab, result, editableSummary, editableImpactDetailed, editableProposal, editableDeadline]); 

  // Helper to generate default email based on current edited data
  const generateDefaultEmail = (client: Client, level: ServiceLevel) => {
      if (!result) return "En attente d'analyse...";
      
      const date = regulation.date;
      const ref = regulation.reference || regulation.id;
      const title = regulation.title;
      const link = regulation.url || 'N/A';
      // Use editable fields
      const impact = editableImpactDetailed || editableSummary;
      const proposal = editableProposal || 'N/A';
      const clientName = client.name;

      if (level === ServiceLevel.LEVEL_1) {
          return `Objet : Veille réglementaire – Nouvelle publication ${ref}\n\nBonjour ${clientName},\n\nUne nouvelle réglementation a été identifiée et nécessite votre attention :\n\nTableau de synthèse :\n------------------------------------------------\nDate       : ${date}\nRèglement  : ${regulation.source}\nRéférence  : ${ref}\nTitre      : ${title}\nLien source: ${link}\n------------------------------------------------\n\nCordialement,\nL'équipe Terrat Audit`;
      }
      if (level === ServiceLevel.LEVEL_2) {
          return `Objet : Veille réglementaire – Impact détecté pour ${clientName}\n\nBonjour ${clientName},\n\nVoici les dernières évolutions réglementaires impactant votre activité :\n\nTableau de synthèse :\n------------------------------------------------\nDate       : ${date}\nRèglement  : ${regulation.source}\nRéférence  : ${ref}\nTitre      : ${title}\nLien source: ${link}\n\nIMPACT APPROFONDI :\n${impact}\n------------------------------------------------\n\nCordialement,\nL'équipe Terrat Audit`;
      }
      if (level === ServiceLevel.LEVEL_3) {
          return `Objet : ACTION REQUISE – Mise à jour réglementaire ${ref}\n\nBonjour ${clientName},\n\nNous vous partageons une évolution réglementaire critique et nos conseils de mise en œuvre immédiate :\n\nTableau de synthèse :\n------------------------------------------------\nDate       : ${date}\nRèglement  : ${regulation.source}\nRéférence  : ${ref}\nTitre      : ${title}\nLien source: ${link}\n\nIMPACT APPROFONDI :\n${impact}\n\nPROPOSITION DE MISE À JOUR (MANUEL) :\n"${proposal}"\n------------------------------------------------\n\nUn rapport PDF détaillé a été généré et déposé dans votre dossier Drive partagé :\n${client.driveLink || '[Lien Drive Manquant]'}\n\nCordialement,\nL'équipe Terrat Audit`;
      }
      return "";
  };

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);
    try {
      // For demo, we default to Level 3 context to get the most detailed analysis possible for the internal view
      const analysisData = await analyzeRegulation(regulation.title, regulation.fullContent || regulation.contentSnippet, ServiceLevel.LEVEL_3);
      // Store original deadline as well
      const dataWithOriginal = { ...analysisData, originalDeadline: analysisData.deadline };
      setResult(dataWithOriginal);
    } catch (err) {
      setError("L'analyse a échoué. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  };

  const handleSyncVeille3 = () => {
    setSyncing(true);
    // Simulate API call to Google Sheets / Drive
    setTimeout(() => {
        setSyncedVeille3(true);
        setSyncing(false);
    }, 1500);
  };

  const handleGeneratePDFs = async () => {
    if (!result) return;
    setGeneratingPDFs(true);
    setGenerationProgress(0);
    setGeneratedFiles([]);

    const total = allImpactedClients.length;
    
    // Case: No clients impacted -> Generate internal archive PDF
    if (total === 0) {
        setGenerationProgress(50);
        await new Promise(resolve => setTimeout(resolve, 800));
        // Logic handled in the Internal Archive Section usually, but if clicked here:
        setGenerationProgress(100);
        setGeneratingPDFs(false);
        return;
    }

    // Prepare current edited analysis object
    let finalDeadline = result.deadline;
    if (editableDeadline) {
        const [y, m, d] = editableDeadline.split('-');
        finalDeadline = `${d}/${m}/${y}`;
    }

    const finalAnalysis = {
        ...result,
        summary: editableSummary,
        impactDetailed: editableImpactDetailed,
        requiredActions: editableActions.split('\n').filter(a => a.trim() !== ''),
        manualUpdateProposal: editableProposal,
        deadline: finalDeadline
    };

    // Simulate async generation for each client
    for (let i = 0; i < total; i++) {
        const client = allImpactedClients[i];
        
        // Update progress
        setGenerationProgress(Math.round(((i) / total) * 100));

        await new Promise(resolve => setTimeout(resolve, 600)); // Delay to show progress bar moving
        
        try {
            // Generate actual PDF blob using the service with EDITED content
            const pdfBlob = generateClientPDF(client, regulation, finalAnalysis, editableProposal);
            
            // In a real app, we would upload this blob to the client's Drive folder here.
            const fileName = `Conformite_${regulation.reference || regulation.id}_${client.name.replace(/\s+/g, '_')}.pdf`;
            
            setGeneratedFiles(prev => [...prev, { 
                client: client.name, 
                fileName,
                folderLink: client.driveLink 
            }]);
        } catch (e) {
            console.error("Error generating PDF", e);
        }
        
        setGenerationProgress(Math.round(((i + 1) / total) * 100));
    }
    setGeneratingPDFs(false);
  };

  const handleInternalArchive = () => {
      setProcessingNotifications(true);
      setTimeout(() => {
          setInternalArchived(true);
          setProcessingNotifications(false);
      }, 1500);
  };

  const handleNotifyClients = () => {
      setProcessingNotifications(true);
      setTimeout(() => {
          setNotifiedClients(allImpactedClients.map(c => c.id));
          setProcessingNotifications(false);
      }, 2000);
  };

  return (
    <div className="h-full flex flex-col">
      <div className="mb-6 flex items-center gap-4">
        <button onClick={onBack} className="p-2 hover:bg-gray-200 rounded-full transition-colors text-gray-600">
            <ArrowLeft size={20} />
        </button>
        <div>
            <h2 className="text-xl font-bold text-gray-800">Traitement et Personnalisation (Phase de Production)</h2>
            <p className="text-sm text-gray-500">ID : {regulation.id} • {regulation.source} • <span className="font-medium text-blue-600">Phase 2 : Production</span></p>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 xl:grid-cols-2 gap-6 min-h-0">
        {/* Left Column: Analysis Engine (Editable) */}
        <div className="flex flex-col gap-6 overflow-hidden">
            {/* AI Analysis */}
            <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden">
                {!result ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-white to-blue-50/50">
                        <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-4 ring-8 ring-blue-50">
                            <BrainCircuit size={32} />
                        </div>
                        <h3 className="text-lg font-bold text-gray-800 mb-2">Moteur d'Analyse Réglementaire</h3>
                        <p className="text-gray-500 mb-6 max-w-xs leading-relaxed">
                            L'IA va scanner le texte et déterminer l'impact pour les 3 niveaux de service (Veille, Impact, Conseils).
                        </p>
                        <button 
                            onClick={handleAnalyze} 
                            disabled={loading}
                            className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 shadow-lg shadow-blue-200 flex items-center gap-2 transition-all disabled:opacity-70"
                        >
                            {loading ? <Loader2 className="animate-spin" size={20} /> : <BrainCircuit size={20} />}
                            {loading ? 'Traitement en cours...' : "Lancer l'Analyse Complète"}
                        </button>
                        {error && <p className="text-red-500 mt-4 text-sm bg-red-50 px-3 py-1 rounded">{error}</p>}
                    </div>
                ) : (
                    <>
                        <div className="p-4 bg-gray-800 text-white flex justify-between items-center">
                            <h3 className="font-semibold flex items-center gap-2">
                                <BrainCircuit size={18} className="text-blue-400" /> Résultats de l'Analyse (Modifiables)
                            </h3>
                            <span className={`text-xs font-bold px-3 py-1 rounded-full uppercase ${result.impactLevel === ImpactLevel.CRITICAL ? 'bg-red-500 text-white' : 'bg-gray-700 text-gray-200'}`}>
                                {result.impactLevel}
                            </span>
                        </div>
                        <div className="p-6 overflow-y-auto flex-1 space-y-6">
                            {/* Summary Edit */}
                            <div>
                                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                                    <Edit size={12} /> Résumé Exécutif (Niveau 1)
                                </h4>
                                <textarea 
                                    className="w-full h-24 p-3 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={editableSummary}
                                    onChange={(e) => setEditableSummary(e.target.value)}
                                />
                            </div>

                            {/* Impact Edit */}
                            <div>
                                <h4 className="text-xs font-bold text-blue-600 uppercase tracking-wider mb-2 flex items-center gap-2">
                                    <Edit size={12} /> Impact Approfondi (Niveau 2)
                                </h4>
                                <textarea 
                                    className="w-full h-24 p-3 bg-blue-50 border border-blue-100 rounded-lg text-sm text-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={editableImpactDetailed}
                                    onChange={(e) => setEditableImpactDetailed(e.target.value)}
                                />
                            </div>

                            {/* Proposal Edit */}
                            <div>
                                <h4 className="text-xs font-bold text-purple-600 uppercase tracking-wider mb-2 flex items-center gap-2">
                                    <Edit size={12} /> Personnalisation Manuel (Niveau 3)
                                </h4>
                                <textarea 
                                    className="w-full h-32 p-3 bg-purple-50 border border-purple-100 rounded-lg text-sm text-gray-700 font-mono focus:ring-2 focus:ring-purple-500 focus:outline-none"
                                    value={editableProposal}
                                    onChange={(e) => setEditableProposal(e.target.value)}
                                    placeholder="L'IA n'a pas généré de proposition. Saisissez le texte ici..."
                                />
                            </div>

                            {/* Actions Edit */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                                        <Edit size={12} /> Actions Identifiées (1 par ligne)
                                    </h4>
                                    <textarea 
                                        className="w-full h-24 p-3 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700 focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={editableActions}
                                        onChange={(e) => setEditableActions(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                                        <Calendar size={12} /> Échéance
                                    </h4>
                                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                                        <div className="mb-2">
                                            <label className="text-[10px] text-gray-400 uppercase font-bold">Retenue (Modifiable)</label>
                                            <input 
                                                type="date"
                                                value={editableDeadline}
                                                onChange={(e) => setEditableDeadline(e.target.value)}
                                                className="w-full mt-1 bg-white border border-gray-300 rounded px-2 py-1 text-sm font-bold text-gray-800"
                                            />
                                        </div>
                                        {result.originalDeadline && (
                                            <div className="text-[10px] text-gray-500">
                                                Originale : {result.originalDeadline}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>

        {/* Right Column: Processing & Customization */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden">
            <div className="p-4 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
                <div>
                    <h3 className="font-bold text-gray-800 flex items-center gap-2">
                        <Users size={18} className="text-blue-600" /> Centre de Traitement Clients
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">Génération des livrables et synchronisation.</p>
                </div>
                <div className={`px-2 py-1 text-xs font-bold rounded ${allImpactedClients.length > 0 ? 'bg-blue-100 text-blue-700' : 'bg-gray-200 text-gray-600'}`}>
                    {allImpactedClients.length} Clients Impactés
                </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 space-y-8">
                {/* Step 1: Central Tracking Update */}
                <div className="relative border-l-2 border-blue-200 pl-6 pb-2">
                    <span className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-blue-500 border-2 border-white ring-2 ring-blue-50"></span>
                    <h4 className="text-sm font-bold text-gray-800 uppercase mb-3 flex items-center gap-2">
                        1. Mise à jour Outil Central (Veille Réglementaire - Répositoire)
                    </h4>
                    
                    {result ? (
                        <div className="mb-4">
                             <div className="bg-green-50 border border-green-200 rounded-t-lg px-3 py-2 flex items-center gap-2 text-xs font-bold text-green-800">
                                <FileSpreadsheet size={14} /> Fichier "Veille Réglementaire - Répositoire" (Aperçu)
                             </div>
                             <div className="border border-green-200 border-t-0 rounded-b-lg overflow-x-auto shadow-sm">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-gray-100 text-gray-600 font-semibold border-b border-gray-200">
                                        <tr>
                                            <th className="p-2 border-r">Date</th>
                                            <th className="p-2 border-r">Règlement</th>
                                            <th className="p-2 border-r">Référence</th>
                                            <th className="p-2 border-r">Titre</th>
                                            <th className="p-2 border-r bg-blue-50/50">Impact</th>
                                            <th className="p-2 bg-purple-50/50">Proposition</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white">
                                        <tr>
                                            <td className="p-2 border-r font-mono">{regulation.date}</td>
                                            <td className="p-2 border-r">{regulation.source}</td>
                                            <td className="p-2 border-r font-mono">{regulation.reference || regulation.id}</td>
                                            <td className="p-2 border-r truncate max-w-[150px]" title={regulation.title}>{regulation.title}</td>
                                            <td className="p-2 border-r bg-blue-50/20 italic truncate max-w-[100px]" title={editableImpactDetailed || editableSummary}>{editableImpactDetailed || editableSummary}</td>
                                            <td className="p-2 bg-purple-50/20 text-purple-700 truncate max-w-[100px]" title={editableProposal}>{editableProposal || '-'}</td>
                                        </tr>
                                    </tbody>
                                </table>
                             </div>
                             <p className="text-[10px] text-gray-400 mt-2 italic flex items-center gap-1">
                                <FolderOpen size={10} />
                                Simulation : Cette action ajoutera une ligne dans le fichier Google Sheet central partagé.
                             </p>
                        </div>
                    ) : (
                        <div className="bg-gray-50 border border-gray-200 border-dashed rounded-lg p-3 mb-4 text-xs text-center text-gray-400">
                            En attente d'analyse pour générer les données...
                        </div>
                    )}

                    <button 
                        onClick={handleSyncVeille3}
                        disabled={!result || syncing || syncedVeille3}
                        className={`w-full py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                            syncedVeille3 
                                ? 'bg-green-100 text-green-700 border border-green-200 cursor-default' 
                                : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-blue-300 hover:text-blue-600 shadow-sm'
                        }`}
                    >
                        {syncing ? <RefreshCw className="animate-spin" size={16} /> : syncedVeille3 ? <CheckCircle size={16} /> : <FileSpreadsheet size={16} />}
                        {syncedVeille3 ? 'Données Synchronisées' : 'Synchroniser vers "Veille Réglementaire - Répositoire"'}
                    </button>
                </div>

                {allImpactedClients.length > 0 ? (
                    /* FLOW A: IMPACTED CUSTOMERS */
                    <>
                        {/* Step 2: Automated PDF Generation */}
                        <div className="relative border-l-2 border-red-200 pl-6 pb-2">
                            <span className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-red-500 border-2 border-white ring-2 ring-red-50"></span>
                            <h4 className="text-sm font-bold text-gray-800 uppercase mb-3 flex items-center gap-2">
                                2. Archivage Documentaire Automatisé
                            </h4>
                            
                            {/* Progress Bar */}
                            {generatingPDFs && (
                                <div className="mb-3">
                                    <div className="flex justify-between text-xs text-gray-500 mb-1">
                                        <span>Génération des rapports en cours...</span>
                                        <span>{generationProgress}%</span>
                                    </div>
                                    <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                                        <div 
                                            className="bg-red-500 h-2 rounded-full transition-all duration-300 ease-out"
                                            style={{ width: `${generationProgress}%` }}
                                        ></div>
                                    </div>
                                </div>
                            )}

                            <button 
                                onClick={handleGeneratePDFs}
                                disabled={!result || generatingPDFs || generatedFiles.length > 0}
                                className={`w-full py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                                    generatedFiles.length > 0
                                        ? 'bg-green-100 text-green-700 border border-green-200 cursor-default'
                                        : 'bg-white border border-red-200 text-red-600 hover:bg-red-50 shadow-sm'
                                }`}
                            >
                                {generatingPDFs ? <Loader2 className="animate-spin" size={16} /> : generatedFiles.length > 0 ? <CheckCircle size={16} /> : <FileText size={16} />}
                                {generatingPDFs ? `Traitement (${generationProgress}%)` : generatedFiles.length > 0 ? 'PDFs Générés & Sauvegardés' : 'Générer & Sauvegarder les PDFs'}
                            </button>

                            {generatedFiles.length > 0 && (
                                <div className="mt-3 bg-gray-50 rounded border border-gray-200 p-2 max-h-40 overflow-y-auto">
                                    <p className="text-[10px] font-bold text-gray-500 mb-2 uppercase">Fichiers créés et déposés dans le Drive :</p>
                                    {generatedFiles.map((file, idx) => (
                                        <div key={idx} className="flex items-center justify-between text-[11px] text-gray-700 bg-white p-2 mb-1 rounded border border-gray-100 shadow-sm">
                                            <div className="flex items-center gap-2 overflow-hidden">
                                                <FileText size={12} className="text-red-500 shrink-0" />
                                                <span className="truncate font-mono">{file.fileName}</span>
                                            </div>
                                            {file.folderLink && (
                                                <a 
                                                    href={file.folderLink} 
                                                    target="_blank" 
                                                    rel="noopener noreferrer"
                                                    className="flex items-center gap-1 text-[10px] bg-blue-600 text-white px-3 py-1.5 rounded border border-blue-700 hover:bg-blue-700 shrink-0 shadow-sm font-bold transition-colors"
                                                >
                                                    <FolderOpen size={12} /> Ouvrir Dossier
                                                </a>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Step 3: Client Deliverables (Email) */}
                        <div className="relative border-l-2 border-purple-200 pl-6 pb-2">
                            <span className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-purple-500 border-2 border-white ring-2 ring-purple-50"></span>
                            <h4 className="text-sm font-bold text-gray-800 uppercase mb-3">3. Prévisualisation des Emails</h4>
                            
                            {/* Tabs for Deliverables */}
                            <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm flex flex-col">
                                <div className="flex border-b border-gray-200">
                                    <button 
                                        onClick={() => setActiveDeliverableTab(ServiceLevel.LEVEL_3)}
                                        className={`flex-1 py-2 text-xs font-bold uppercase transition-colors ${activeDeliverableTab === ServiceLevel.LEVEL_3 ? 'bg-purple-50 text-purple-700 border-b-2 border-purple-500' : 'text-gray-500 hover:bg-gray-50'}`}
                                    >
                                        Niveau 3 ({level3Clients.length})
                                    </button>
                                    <button 
                                        onClick={() => setActiveDeliverableTab(ServiceLevel.LEVEL_2)}
                                        className={`flex-1 py-2 text-xs font-bold uppercase transition-colors ${activeDeliverableTab === ServiceLevel.LEVEL_2 ? 'bg-blue-50 text-blue-700 border-b-2 border-blue-500' : 'text-gray-500 hover:bg-gray-50'}`}
                                    >
                                        Niveau 2 ({level2Clients.length})
                                    </button>
                                    <button 
                                        onClick={() => setActiveDeliverableTab(ServiceLevel.LEVEL_1)}
                                        className={`flex-1 py-2 text-xs font-bold uppercase transition-colors ${activeDeliverableTab === ServiceLevel.LEVEL_1 ? 'bg-gray-100 text-gray-700 border-b-2 border-gray-500' : 'text-gray-500 hover:bg-gray-50'}`}
                                    >
                                        Niveau 1 ({level1Clients.length})
                                    </button>
                                </div>
                                
                                <div className="flex h-64">
                                    {/* Client Selector Sidebar */}
                                    <div className="w-1/3 border-r border-gray-100 overflow-y-auto bg-gray-50 p-2">
                                        <p className="text-[10px] font-bold text-gray-400 uppercase mb-2 px-1">Destinataires</p>
                                        {((activeDeliverableTab === ServiceLevel.LEVEL_3 ? level3Clients : activeDeliverableTab === ServiceLevel.LEVEL_2 ? level2Clients : level1Clients)).length > 0 ? (
                                            (activeDeliverableTab === ServiceLevel.LEVEL_3 ? level3Clients : activeDeliverableTab === ServiceLevel.LEVEL_2 ? level2Clients : level1Clients).map(client => (
                                                <button
                                                    key={client.id}
                                                    onClick={() => {
                                                        setSelectedEmailClient(client);
                                                        setCustomEmailBody(generateDefaultEmail(client, activeDeliverableTab));
                                                    }}
                                                    className={`w-full text-left px-2 py-2 rounded text-xs font-medium mb-1 transition-colors flex items-center justify-between ${
                                                        selectedEmailClient?.id === client.id 
                                                            ? 'bg-white text-blue-700 shadow-sm ring-1 ring-blue-100' 
                                                            : 'text-gray-600 hover:bg-gray-200'
                                                    }`}
                                                >
                                                    <span className="truncate">{client.name}</span>
                                                    {selectedEmailClient?.id === client.id && <Check size={12} />}
                                                </button>
                                            ))
                                        ) : (
                                            <p className="text-xs text-gray-400 italic px-1">Aucun client impacté.</p>
                                        )}
                                    </div>

                                    {/* Email Preview (EDITABLE) */}
                                    <div className="w-2/3 p-0 bg-gray-50 relative group flex flex-col">
                                        <textarea
                                            className="flex-1 w-full p-4 bg-gray-50 text-xs font-mono text-gray-700 leading-relaxed outline-none resize-none focus:bg-white transition-colors"
                                            value={customEmailBody}
                                            onChange={(e) => setCustomEmailBody(e.target.value)}
                                            placeholder="Sélectionnez un client pour voir et modifier l'email."
                                        />
                                        <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white/80 p-1 rounded shadow-sm">
                                            <span className="text-[10px] text-gray-400 uppercase font-bold mr-1 self-center">Éditable</span>
                                            <Edit size={12} className="text-gray-400" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Step 4: Proactive Notifications */}
                        <div className="relative border-l-2 border-yellow-200 pl-6">
                            <span className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-yellow-500 border-2 border-white ring-2 ring-yellow-50"></span>
                            <h4 className="text-sm font-bold text-gray-800 uppercase mb-3 flex items-center gap-2">
                                4. Action Center (Envoi Automatisé)
                                <span className="bg-yellow-100 text-yellow-800 text-[10px] px-2 py-0.5 rounded-full border border-yellow-200 flex items-center gap-1">
                                    <Bot size={10} /> Prepaid Feature
                                </span>
                            </h4>
                            
                            <button 
                                onClick={handleNotifyClients}
                                disabled={!result || processingNotifications || notifiedClients.length > 0}
                                className={`w-full py-3 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-sm ${
                                    notifiedClients.length > 0
                                        ? 'bg-green-600 text-white cursor-default'
                                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700'
                                }`}
                            >
                                {processingNotifications ? <Loader2 className="animate-spin" size={18} /> : notifiedClients.length > 0 ? <CheckCircle size={18} /> : <BellRing size={18} />}
                                {notifiedClients.length > 0 ? 'Notifications Envoyées' : 'Lancer les Notifications Proactives'}
                            </button>
                            {notifiedClients.length > 0 && (
                                <div className="mt-3 p-2 bg-green-50 border border-green-100 rounded text-xs text-green-700 text-center">
                                    Action terminée : {notifiedClients.length} clients notifiés avec leurs livrables personnalisés.
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    /* FLOW B: NO IMPACTED CUSTOMERS - INTERNAL ARCHIVE */
                    <div className="relative border-l-2 border-gray-300 pl-6 pb-2">
                        <span className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-gray-500 border-2 border-white ring-2 ring-gray-200"></span>
                        <h4 className="text-sm font-bold text-gray-700 uppercase mb-3 flex items-center gap-2">
                            2. Veille Générale / Archive Interne
                        </h4>
                        
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
                            <p className="text-sm text-gray-600 mb-2">
                                Aucun client n'est directement impacté par cette réglementation (selon les tags).
                            </p>
                            <p className="text-xs text-gray-500">
                                Le document sera archivé dans le dossier interne de veille générale pour traçabilité.
                            </p>
                        </div>

                        <button 
                            onClick={handleInternalArchive}
                            disabled={!result || processingNotifications || internalArchived}
                            className={`w-full py-3 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-sm ${
                                internalArchived
                                    ? 'bg-green-100 text-green-700 border border-green-200 cursor-default'
                                    : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
                            }`}
                        >
                            {processingNotifications ? <Loader2 className="animate-spin" size={18} /> : internalArchived ? <CheckCircle size={18} /> : <Archive size={18} />}
                            {internalArchived ? 'Archivé en Interne' : 'Sauvegarder dans Archive Réglementaire'}
                        </button>

                        {internalArchived && (
                            <div className="mt-3 flex items-center justify-between text-[11px] text-gray-700 bg-white p-2 rounded border border-gray-100 shadow-sm">
                                <span className="font-mono">Archive_Veille_Generale_2025.pdf</span>
                                <a 
                                    href={INTERNAL_ARCHIVE_DRIVE_LINK}
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1 text-[10px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded border border-blue-100 hover:bg-blue-100"
                                >
                                    <FolderOpen size={10} /> Ouvrir Dossier Archive
                                </a>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center">
                 <p className="text-xs text-gray-500 italic">Validation finale par Y. Terrat requise</p>
                 <button 
                    onClick={() => {
                        if (result) {
                            let finalDeadline = result.deadline;
                            if (editableDeadline) {
                                const [y, m, d] = editableDeadline.split('-');
                                finalDeadline = `${d}/${m}/${y}`;
                            }

                            const updatedAnalysis = {
                                ...result,
                                summary: editableSummary,
                                impactDetailed: editableImpactDetailed,
                                requiredActions: editableActions.split('\n').filter(a => a.trim() !== ''),
                                manualUpdateProposal: editableProposal,
                                deadline: finalDeadline
                            };
                            onAnalysisComplete(regulation.id, updatedAnalysis);
                        }
                    }}
                    disabled={!result}
                    className="px-6 py-2 bg-gray-900 text-white rounded-lg text-sm font-bold hover:bg-gray-800 flex items-center gap-2 disabled:opacity-50"
                 >
                    <Check size={16} /> Clôturer le Dossier
                 </button>
            </div>
        </div>
      </div>
    </div>
  );
};

export default AnalysisView;
