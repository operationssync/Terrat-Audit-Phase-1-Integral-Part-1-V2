
import React, { useState } from 'react';
import { Client, RegulationUpdate, AutomationSuggestion } from '../types';
import { suggestAutomations, generateCaseStudy } from '../services/geminiService';
import { Sparkles, Brain, GraduationCap, Zap, ChevronRight, User, Loader2, FileText, Download, Send, Globe, Bot, Building2, Lightbulb, TrendingUp } from 'lucide-react';

interface ConsultingAgentsProps {
  clients: Client[];
  regulations: RegulationUpdate[];
}

const ConsultingAgents: React.FC<ConsultingAgentsProps> = ({ clients, regulations }) => {
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [activeAgent, setActiveAgent] = useState<'tutor' | 'mentor' | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | AutomationSuggestion[] | null>(null);

  const selectedClient = clients.find(c => c.id === selectedClientId);

  const handleRunTutor = async () => {
    if (!selectedClient) return;
    setLoading(true);
    setResult(null);
    try {
      // Pick a relevant regulation for the tutor session
      const relevantReg = regulations.find(r => r.tags?.some(t => selectedClient.tags?.includes(t))) || regulations[0];
      const caseStudy = await generateCaseStudy(selectedClient, relevantReg);
      setResult(caseStudy);
      setActiveAgent('tutor');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleRunMentor = async () => {
    if (!selectedClient) return;
    setLoading(true);
    setResult(null);
    try {
      const history = regulations.filter(r => r.tags?.some(t => selectedClient.tags?.includes(t)));
      const suggestions = await suggestAutomations(selectedClient, history);
      setResult(suggestions);
      setActiveAgent('mentor');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
            <Sparkles className="text-indigo-600" size={28} />
            L'Extension Conseil : Agents IA (Phase 3)
          </h2>
          <p className="text-slate-500 text-sm mt-1">Déployez des experts virtuels pour accompagner vos clients dans leur transformation.</p>
        </div>
        <div className="flex gap-2">
           <span className="px-3 py-1 bg-indigo-100 text-indigo-700 text-xs font-black rounded-full uppercase tracking-widest border border-indigo-200">
              Module 6 & 7 Actifs
           </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 flex-1 min-h-0">
        {/* Client Selector Sidebar */}
        <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200">
             <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <Building2 size={14} /> Sélection Client
             </h3>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
             {clients.filter(c => c.status === 'Active').map(client => (
               <button
                  key={client.id}
                  onClick={() => { setSelectedClientId(client.id); setResult(null); setActiveAgent(null); }}
                  className={`w-full text-left p-3 rounded-xl transition-all flex items-center justify-between group ${
                    selectedClientId === client.id 
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' 
                      : 'hover:bg-slate-50 text-slate-600'
                  }`}
               >
                  <div>
                    <p className="text-sm font-bold">{client.name}</p>
                    <p className={`text-[10px] ${selectedClientId === client.id ? 'text-indigo-100' : 'text-slate-400'}`}>
                       {client.tags?.slice(0, 2).join(', ')}
                    </p>
                  </div>
                  <ChevronRight size={14} className={selectedClientId === client.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} />
               </button>
             ))}
          </div>
        </div>

        {/* Workspace */}
        <div className="lg:col-span-3 flex flex-col gap-6 overflow-hidden">
          {!selectedClient ? (
            <div className="flex-1 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-center p-10">
               <div className="w-20 h-20 bg-white rounded-3xl shadow-sm flex items-center justify-center text-slate-300 mb-6">
                  <User size={40} />
               </div>
               <h3 className="text-xl font-black text-slate-800 mb-2">Sélectionnez un client</h3>
               <p className="text-slate-500 max-w-xs">Choisissez un client dans la liste pour commencer une session de consulting assistée par IA.</p>
            </div>
          ) : (
            <>
              {/* Agent Selection Header */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 shrink-0">
                <button 
                  onClick={handleRunTutor}
                  disabled={loading}
                  className={`p-6 rounded-3xl border-2 transition-all text-left flex items-start gap-4 group ${
                    activeAgent === 'tutor' ? 'border-indigo-600 bg-indigo-50/50' : 'border-slate-100 bg-white hover:border-indigo-300 shadow-sm'
                  }`}
                >
                   <div className="p-4 bg-indigo-100 text-indigo-600 rounded-2xl group-hover:scale-110 transition-transform">
                      <GraduationCap size={32} />
                   </div>
                   <div>
                      <h4 className="font-black text-slate-800">Tuteur Réglementaire</h4>
                      <p className="text-xs text-slate-500 mt-1">Génération d'études de cas et coaching technique.</p>
                      <span className="inline-block mt-3 text-[10px] font-black text-indigo-600 uppercase tracking-widest">Lancer l'agent</span>
                   </div>
                </button>

                <button 
                  onClick={handleRunMentor}
                  disabled={loading}
                  className={`p-6 rounded-3xl border-2 transition-all text-left flex items-start gap-4 group ${
                    activeAgent === 'mentor' ? 'border-amber-600 bg-amber-50/50' : 'border-slate-100 bg-white hover:border-amber-300 shadow-sm'
                  }`}
                >
                   <div className="p-4 bg-amber-100 text-amber-600 rounded-2xl group-hover:scale-110 transition-transform">
                      <Zap size={32} />
                   </div>
                   <div>
                      <h4 className="font-black text-slate-800">Mentor Automatisation</h4>
                      <p className="text-xs text-slate-500 mt-1">Audit des besoins IA et roadmap technologique.</p>
                      <span className="inline-block mt-3 text-[10px] font-black text-amber-600 uppercase tracking-widest">Lancer l'agent</span>
                   </div>
                </button>
              </div>

              {/* Interaction Area */}
              <div className="flex-1 bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden flex flex-col relative">
                {loading ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                    <div className="relative mb-6">
                      <div className="w-16 h-16 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin"></div>
                      <Brain className="absolute inset-0 m-auto text-indigo-600" size={24} />
                    </div>
                    <h4 className="text-lg font-black text-slate-800 animate-pulse">
                      {activeAgent === 'tutor' ? "Le Tuteur analyse les règlements..." : "Le Mentor étudie le ROI potentiel..."}
                    </h4>
                  </div>
                ) : result ? (
                  <div className="flex-1 flex flex-col min-h-0">
                    <div className="p-4 bg-slate-900 text-white flex justify-between items-center">
                       <h4 className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
                          {activeAgent === 'tutor' ? <GraduationCap size={14} /> : <Lightbulb size={14} />}
                          Résultat de la session IA : {selectedClient.name}
                       </h4>
                       <div className="flex gap-2">
                          <button className="p-1.5 hover:bg-white/10 rounded transition-colors text-slate-400" title="Télécharger">
                             <Download size={16} />
                          </button>
                       </div>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                       {activeAgent === 'tutor' && typeof result === 'string' && (
                         <div className="prose prose-slate prose-sm max-w-none prose-headings:font-black prose-headings:text-slate-800 prose-p:text-slate-600">
                            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 mb-6 font-mono text-[11px] leading-relaxed">
                               {result.split('\n').map((line, i) => <p key={i}>{line}</p>)}
                            </div>
                         </div>
                       )}

                       {activeAgent === 'mentor' && Array.isArray(result) && (
                         <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {result.map((item, idx) => (
                              <div key={idx} className="flex flex-col p-5 rounded-2xl bg-gradient-to-br from-white to-amber-50 border border-amber-100 shadow-sm hover:shadow-md transition-all group">
                                <div className="flex justify-between items-start mb-4">
                                   <div className="p-2 bg-white rounded-lg text-amber-600 shadow-sm">
                                      <TrendingUp size={20} />
                                   </div>
                                   <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                                      item.complexity === 'Basse' ? 'bg-green-100 text-green-700' :
                                      item.complexity === 'Moyenne' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                                   }`}>
                                      {item.complexity}
                                   </span>
                                </div>
                                <h5 className="font-black text-slate-800 text-sm mb-2 group-hover:text-amber-700 transition-colors">{item.title}</h5>
                                <p className="text-xs text-slate-600 flex-1 leading-relaxed">{item.description}</p>
                                <div className="mt-4 pt-4 border-t border-amber-100">
                                   <p className="text-[9px] font-black text-slate-400 uppercase">ROI Estimé</p>
                                   <p className="text-sm font-bold text-slate-800">{item.estimatedRoi}</p>
                                </div>
                              </div>
                            ))}
                         </div>
                       )}
                    </div>

                    <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3">
                       <button 
                        onClick={() => { setResult(null); setActiveAgent(null); }}
                        className="px-4 py-2 text-xs font-bold text-slate-500 uppercase tracking-widest hover:text-slate-800"
                       >
                        Fermer la session
                       </button>
                       <button className="px-6 py-2 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-indigo-100 hover:bg-indigo-700 flex items-center gap-2">
                          <Send size={14} /> Envoyer au Client
                       </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                    <Bot className="text-slate-200 mb-4" size={64} />
                    <h4 className="text-slate-400 font-bold italic">Sélectionnez un Agent expert pour démarrer l'assistance personnalisée.</h4>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConsultingAgents;
