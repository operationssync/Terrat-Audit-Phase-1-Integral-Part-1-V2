
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Send, Bot, User, Loader2, Sparkles, Trash2, Database, Globe, ExternalLink, Brain, Copy, Check, MessageSquare, Plus, Clock, ChevronLeft, ChevronRight, Search, LayoutList, History } from 'lucide-react';
import { RegulationUpdate, UserProfile, ChatSession, ChatMessage } from '../types';
import { chatWithSentinelStream } from '../services/geminiService';

interface SentinelChatProps {
  regulations: RegulationUpdate[];
  user: UserProfile;
}

const STORAGE_KEY = 'sentinel_chat_history_v1';

const SentinelChat: React.FC<SentinelChatProps> = ({ regulations, user }) => {
  // Persistence Logic
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  });

  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    sessions.length > 0 ? sessions[0].id : null
  );

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const activeSession = useMemo(() => 
    sessions.find(s => s.id === activeSessionId) || null
  , [sessions, activeSessionId]);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  }, [sessions]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeSession?.messages, loading]);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const createNewSession = () => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: "Nouvelle Requête Audit",
      messages: [{
        id: 'welcome-' + Date.now(),
        role: 'model',
        content: `Bonjour ${user.name.split(' ')[0]}. Je suis prêt. J'ai indexé **${regulations.length} sources** pour cette session. Quel point de conformité souhaitez-vous éclaircir ?`,
        timestamp: new Date().toISOString()
      }],
      lastUpdate: new Date().toISOString()
    };
    setSessions(prev => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
  };

  const deleteSession = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (window.confirm("Supprimer définitivement cette conversation ?")) {
      setSessions(prev => prev.filter(s => s.id !== id));
      if (activeSessionId === id) {
        setActiveSessionId(sessions.length > 1 ? sessions.find(s => s.id !== id)?.id || null : null);
      }
    }
  };

  const clearAllHistory = () => {
    if (window.confirm("Effacer tout l'historique de recherche ?")) {
      setSessions([]);
      setActiveSessionId(null);
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim() || loading) return;

    let currentSessionId = activeSessionId;
    let currentSessions = [...sessions];

    // If no session exists, create one
    if (!currentSessionId) {
        const newId = Date.now().toString();
        const newSession: ChatSession = {
            id: newId,
            title: input.length > 30 ? input.substring(0, 30) + "..." : input,
            messages: [],
            lastUpdate: new Date().toISOString()
        };
        currentSessions = [newSession, ...currentSessions];
        currentSessionId = newId;
        setSessions(currentSessions);
        setActiveSessionId(newId);
    }

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date().toISOString()
    };

    // Update title if it's the first user message
    const updatedSessions = currentSessions.map(s => {
      if (s.id === currentSessionId) {
        const isFirstUserMsg = !s.messages.some(m => m.role === 'user');
        return {
          ...s,
          title: isFirstUserMsg ? (input.length > 35 ? input.substring(0, 35) + "..." : input) : s.title,
          messages: [...s.messages, userMsg],
          lastUpdate: new Date().toISOString()
        };
      }
      return s;
    });

    setSessions(updatedSessions);
    setInput('');
    setLoading(true);

    const botMsgId = (Date.now() + 1).toString();
    const initialBotMsg: ChatMessage = {
        id: botMsgId,
        role: 'model',
        content: '',
        timestamp: new Date().toISOString(),
        sources: []
    };

    // Add empty bot message for streaming
    setSessions(prev => prev.map(s => 
        s.id === currentSessionId ? { ...s, messages: [...s.messages, initialBotMsg] } : s
    ));

    try {
      const activeSess = updatedSessions.find(s => s.id === currentSessionId);
      const history = activeSess?.messages.slice(0, -1).map(m => ({ role: m.role, content: m.content })) || [];
      const stream = chatWithSentinelStream(userMsg.content, regulations, history, user);

      let fullContent = '';
      let lastSources: string[] = [];

      for await (const chunk of stream) {
        fullContent += chunk.text;
        lastSources = chunk.sources;
        setSessions(prev => prev.map(s => 
            s.id === currentSessionId 
                ? { 
                    ...s, 
                    messages: s.messages.map(m => 
                        m.id === botMsgId ? { ...m, content: fullContent, sources: lastSources } : m
                    ) 
                } 
                : s
        ));
      }
    } catch (error) {
      console.error(error);
      setSessions(prev => prev.map(s => 
        s.id === currentSessionId 
            ? { 
                ...s, 
                messages: s.messages.map(m => 
                    m.id === botMsgId ? { ...m, content: "Une erreur technique a interrompu l'analyse." } : m
                ) 
            } 
            : s
      ));
    } finally {
      setLoading(false);
    }
  };

  const filteredSessions = useMemo(() => {
    return sessions.filter(s => s.title.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [sessions, searchTerm]);

  return (
    <div className="flex h-full gap-4 overflow-hidden">
       {/* Sidebar: Chat History */}
       <div className={`${isSidebarOpen ? 'w-80' : 'w-0'} transition-all duration-300 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col overflow-hidden shrink-0 shadow-2xl`}>
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-white font-black text-xs uppercase tracking-widest flex items-center gap-2">
                  <History size={14} className="text-blue-400" /> Historique Audit
              </h3>
              <button onClick={createNewSession} className="p-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors" title="Nouvelle session">
                  <Plus size={16} />
              </button>
          </div>

          <div className="p-3">
              <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={14} />
                  <input 
                    type="text" 
                    placeholder="Chercher une requête..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-slate-800 border-0 rounded-lg py-2 pl-9 pr-4 text-xs text-white focus:ring-1 focus:ring-blue-500 outline-none"
                  />
              </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
              {filteredSessions.length > 0 ? (
                  filteredSessions.map(sess => (
                      <button
                        key={sess.id}
                        onClick={() => setActiveSessionId(sess.id)}
                        className={`w-full text-left p-3 rounded-xl transition-all group flex items-start gap-3 ${
                            activeSessionId === sess.id 
                            ? 'bg-slate-800 border border-slate-700 shadow-inner' 
                            : 'hover:bg-slate-800/50 text-slate-400 border border-transparent'
                        }`}
                      >
                          <div className={`mt-1 shrink-0 ${activeSessionId === sess.id ? 'text-blue-400' : 'text-slate-600'}`}>
                              <MessageSquare size={16} />
                          </div>
                          <div className="flex-1 min-w-0">
                              <p className={`text-xs font-bold truncate ${activeSessionId === sess.id ? 'text-white' : 'text-slate-300'}`}>
                                  {sess.title}
                              </p>
                              <div className="flex items-center justify-between mt-1">
                                  <span className="text-[9px] text-slate-500 flex items-center gap-1 font-mono">
                                      <Clock size={8} /> {new Date(sess.lastUpdate).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
                                  </span>
                                  <button 
                                    onClick={(e) => deleteSession(e, sess.id)}
                                    className="p-1 opacity-0 group-hover:opacity-100 hover:text-red-400 transition-all"
                                  >
                                      <Trash2 size={12} />
                                  </button>
                              </div>
                          </div>
                      </button>
                  ))
              ) : (
                  <div className="text-center py-10 px-4">
                      <p className="text-xs text-slate-500 italic">Aucune session trouvée.</p>
                  </div>
              )}
          </div>

          {sessions.length > 0 && (
              <div className="p-4 border-t border-slate-800">
                  <button 
                    onClick={clearAllHistory}
                    className="w-full py-2 text-[10px] font-black uppercase text-slate-500 hover:text-red-400 transition-colors flex items-center justify-center gap-2"
                  >
                      <Trash2 size={12} /> Vider l'historique
                  </button>
              </div>
          )}
       </div>

       {/* Toggle Sidebar Button (Vertical Strip) */}
       <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="w-4 h-full hover:bg-blue-50/50 flex items-center justify-center text-slate-300 hover:text-blue-600 transition-all shrink-0 rounded-lg group"
          title={isSidebarOpen ? "Fermer l'historique" : "Ouvrir l'historique"}
       >
           {isSidebarOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
       </button>

       {/* Main Chat Area */}
       <div className="flex-1 bg-white rounded-2xl shadow-xl border border-gray-100 flex flex-col overflow-hidden relative">
          <div className="p-4 bg-white border-b border-gray-100 flex items-center justify-between shrink-0">
             <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                    <Sparkles size={20} />
                </div>
                <div>
                   <h2 className="text-sm font-black text-gray-800 uppercase tracking-widest">Sentinelle Reasoning</h2>
                   <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter">
                      Mode : Audit Expert • Index Local : {regulations.length} docs
                   </p>
                </div>
             </div>
             {!activeSessionId && (
                 <button onClick={createNewSession} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-black uppercase shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all flex items-center gap-2">
                     <Plus size={14} /> Nouvelle Analyse
                 </button>
             )}
          </div>

          {/* Messages Area */}
          <div 
            ref={scrollContainerRef}
            className="flex-1 overflow-y-auto p-6 space-y-8 bg-slate-50/20 custom-scrollbar"
          >
            {activeSession ? (
                activeSession.messages.map((msg) => (
                  <div 
                    key={msg.id} 
                    className={`flex gap-5 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'} animate-in fade-in slide-in-from-bottom-2 duration-300`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm transition-transform hover:scale-105 ${
                      msg.role === 'user' ? 'bg-slate-800 text-white' : 'bg-gradient-to-br from-blue-600 to-indigo-700 text-white'
                    }`}>
                      {msg.role === 'user' ? <User size={20} /> : <Bot size={22} />}
                    </div>
                    
                    <div className={`flex flex-col max-w-[85%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                      <div className={`px-5 py-4 rounded-2xl text-sm leading-relaxed shadow-sm relative group ${
                        msg.role === 'user' 
                          ? 'bg-blue-600 text-white rounded-tr-none' 
                          : 'bg-white border border-slate-200 text-slate-800 rounded-tl-none'
                      }`}>
                        {loading && msg.role === 'model' && msg.content === '' && (
                            <div className="flex items-center gap-3 text-indigo-500 font-bold py-2">
                                <Brain size={18} className="animate-bounce" />
                                <span className="text-xs uppercase tracking-widest">Réflexion Audit...</span>
                            </div>
                        )}
                        
                        <div className="prose prose-sm max-w-none prose-slate">
                            <p className="whitespace-pre-wrap font-sans">
                                {msg.content}
                                {loading && msg.id === activeSession.messages[activeSession.messages.length-1].id && <span className="inline-block w-1.5 h-4 ml-1 bg-blue-400 animate-pulse align-middle"></span>}
                            </p>
                        </div>

                        {msg.role === 'model' && msg.content && (
                          <button 
                            onClick={() => copyToClipboard(msg.content, msg.id)}
                            className="absolute bottom-2 right-2 p-1.5 bg-gray-50 text-gray-400 hover:text-blue-600 rounded-md border border-gray-100 opacity-0 group-hover:opacity-100 transition-all"
                            title="Copier le texte"
                          >
                            {copiedId === msg.id ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
                          </button>
                        )}

                        {msg.sources && msg.sources.length > 0 && (
                            <div className="mt-4 pt-3 border-t border-gray-100">
                                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1">
                                    <Globe size={10} /> Sources externes consultées
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    {msg.sources.map((url, i) => (
                                        <a 
                                            key={i} 
                                            href={url} 
                                            target="_blank" 
                                            rel="noopener noreferrer"
                                            className="text-[10px] bg-blue-50 text-blue-600 px-2 py-1 rounded border border-blue-100 hover:bg-blue-100 flex items-center gap-1 transition-colors"
                                        >
                                            Source {i+1} <ExternalLink size={8} />
                                        </a>
                                    ))}
                                </div>
                            </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-2 px-1">
                          <span className="text-[10px] text-gray-400 font-medium">
                            {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                      </div>
                    </div>
                  </div>
                ))
            ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-10">
                    <div className="w-24 h-24 bg-blue-50 rounded-3xl flex items-center justify-center text-blue-400 mb-6 shadow-inner ring-1 ring-blue-100">
                        <LayoutList size={48} />
                    </div>
                    <h3 className="text-xl font-black text-gray-800 mb-2">Prêt pour une nouvelle analyse</h3>
                    <p className="text-sm text-gray-400 max-w-xs leading-relaxed">
                        Sélectionnez une conversation précédente ou posez votre question ci-dessous pour démarrer.
                    </p>
                    <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-3 w-full max-w-lg">
                        {[
                            "Quelles sont les dernières AD FAA ?",
                            "Résumé des obligations PART-IS",
                            "Actualités DGAC 2025",
                            "Comparer EASA vs FAA sur Part-145"
                        ].map(q => (
                            <button 
                                key={q}
                                onClick={() => { setInput(q); }}
                                className="p-3 bg-white border border-gray-200 rounded-xl text-[11px] font-bold text-gray-600 hover:border-blue-500 hover:text-blue-600 transition-all text-left shadow-sm"
                            >
                                {q}
                            </button>
                        ))}
                    </div>
                </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-4 bg-white border-t border-gray-100">
            <form onSubmit={handleSend} className="relative flex items-center gap-3">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Décrivez votre besoin technique ou réglementaire..."
                className="w-full py-4 pl-5 pr-14 bg-gray-50 border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm font-medium"
                disabled={loading}
              />
              <button 
                type="submit" 
                disabled={!input.trim() || loading}
                className={`p-4 rounded-xl text-white shadow-lg transition-all transform active:scale-95 ${
                    !input.trim() || loading 
                    ? 'bg-gray-300 cursor-not-allowed' 
                    : 'bg-gradient-to-br from-blue-600 to-indigo-600 hover:shadow-blue-200'
                }`}
              >
                {loading ? <Loader2 className="animate-spin" size={20} /> : <Send size={20} />}
              </button>
            </form>
          </div>
       </div>
    </div>
  );
};

export default SentinelChat;
