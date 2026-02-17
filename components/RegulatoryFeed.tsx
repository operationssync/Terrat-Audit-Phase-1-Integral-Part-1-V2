
import React, { useState, useMemo, useRef, memo } from 'react';
import { RegulationUpdate, RegulationSource, ImpactLevel, Client } from '../types';
import { ChevronLeft, ChevronRight, Download, Filter, Search, Calendar, Database, Eye, Upload, ExternalLink, Link as LinkIcon, AlertCircle, ArrowRightCircle, Users, X, Check, Square, CheckSquare, ListFilter } from 'lucide-react';

interface RegulatoryFeedProps {
  regulations: RegulationUpdate[];
  clients: Client[];
  onSelect: (reg: RegulationUpdate) => void;
  onUpload?: (files: FileList) => void;
  onViewImpactedClients?: (regId: string) => void;
  onScan?: () => void;
  onSync?: () => void;
  isScanning?: boolean;
}

// Optimized Row Component
const RegRow = memo(({
  reg,
  impactedCount,
  onSelect,
  onViewActions,
  onViewImpactedClients,
  getImpactBadgeColor
}: {
  reg: RegulationUpdate,
  impactedCount: number,
  onSelect: any,
  onViewActions: any,
  onViewImpactedClients: any,
  getImpactBadgeColor: any
}) => (
  <tr className="hover:bg-blue-50/30 transition-colors">
    <td className="px-4 py-3 text-sm text-gray-600 border-r border-gray-100 align-top">
      <div className="flex items-center gap-1.5">
        <Calendar size={12} className="text-gray-400" />
        {reg.date}
      </div>
    </td>
    <td className="px-4 py-3 text-sm font-medium border-r border-gray-100 align-top">
      <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${reg.source === 'EASA' ? 'bg-blue-50 text-blue-700' :
        reg.source === 'FAA' ? 'bg-red-50 text-red-700' :
          'bg-gray-100 text-gray-700'
        }`}>
        {reg.source}
      </span>
    </td>
    <td className="px-4 py-3 text-sm text-gray-600 font-mono border-r border-gray-100 align-top">
      {reg.reference || reg.id}
    </td>
    <td className="px-4 py-3 text-sm text-gray-800 font-medium border-r border-gray-100 align-top">
      <div className="line-clamp-3">{reg.title}</div>
    </td>
    <td className="px-4 py-3 text-center border-r border-gray-100 align-top">
      {reg.url ? (
        <a href={reg.url} target="_blank" rel="noopener noreferrer" className="inline-flex p-1.5 bg-blue-50 text-blue-600 rounded hover:bg-blue-100 transition-colors">
          <ExternalLink size={16} />
        </a>
      ) : <span className="text-gray-300">-</span>}
    </td>
    <td className="px-4 py-3 text-center border-r border-gray-100 align-top bg-blue-50/20">
      {impactedCount > 0 ? (
        <button
          onClick={() => onViewImpactedClients && onViewImpactedClients(reg.id)}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-bold hover:bg-orange-200 transition-colors shadow-sm border border-orange-200"
        >
          <Users size={12} /> {impactedCount}
        </button>
      ) : (
        <span className="text-xs text-gray-400 italic">Aucun</span>
      )}
    </td>
    <td className="px-4 py-3 text-sm text-gray-600 border-r border-gray-100 align-top">
      <div className="line-clamp-4">{reg.contentSnippet}</div>
    </td>
    <td className="px-4 py-3 text-sm text-gray-600 border-r border-gray-100 align-top bg-yellow-50/30">
      {reg.level3Advice ? (
        <div className="line-clamp-4 italic text-gray-700">{reg.level3Advice}</div>
      ) : (
        <span className="text-xs text-gray-400 italic">En attente d'analyse approfondie</span>
      )}
    </td>
    <td className="px-4 py-3 border-r border-gray-100 align-top">
      {reg.analysis?.impactLevel ? (
        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-bold border ${getImpactBadgeColor(reg.analysis.impactLevel)}`}>
          {reg.analysis.impactLevel}
        </span>
      ) : <span className="text-xs text-gray-400">Non défini</span>}
    </td>
    <td className="px-4 py-3 text-xs text-gray-600 border-r border-gray-100 align-top">
      {reg.analysis?.summary ? (
        <div className="line-clamp-3">{reg.analysis.summary}</div>
      ) : (
        <button onClick={() => onSelect(reg)} className="text-blue-600 font-bold hover:underline">Lancer l'analyse</button>
      )}
    </td>
    <td className="px-4 py-3 text-center border-r border-gray-100 align-top">
      {reg.complianceDocUrl ? (
        <a href={reg.complianceDocUrl} target="_blank" rel="noopener noreferrer" className="inline-flex p-1.5 bg-green-50 text-green-600 rounded hover:bg-green-100 transition-colors">
          <LinkIcon size={16} />
        </a>
      ) : <span className="text-gray-300">-</span>}
    </td>
    <td className="px-4 py-3 text-center align-top">
      {reg.status === 'Nouveau' ? (
        <button
          onClick={() => onSelect(reg)}
          className="inline-flex items-center gap-1 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded transition-colors shadow-sm"
        >
          Analyser <ChevronRight size={12} />
        </button>
      ) : (
        <button
          onClick={() => onViewActions && onViewActions(reg.id)}
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded transition-colors group"
        >
          <span>{reg.analysis?.requiredActions?.length || 0} actions</span>
          <ArrowRightCircle size={12} className="opacity-70 group-hover:opacity-100" />
        </button>
      )}
    </td>
  </tr>
));

const RegulatoryFeed: React.FC<RegulatoryFeedProps> = ({
  regulations,
  clients,
  onSelect,
  onUpload,
  onViewActions,
  onViewImpactedClients,
  onScan,
  onSync,
  isScanning = false
}) => {
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [dateRange, setDateRange] = useState<{ start: string, end: string }>({ start: '', end: '' });
  const [statusFilter, setStatusFilter] = useState<string>('Tous');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const fileInputRef = useRef<HTMLInputElement>(null);

  const parseDate = (dateStr: string) => {
    const [day, month, year] = dateStr.split('/');
    return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
  };

  const sourceStats = useMemo(() => {
    const stats: Record<string, number> = {};
    regulations.forEach(r => {
      stats[r.source] = (stats[r.source] || 0) + 1;
    });
    return stats;
  }, [regulations]);

  const uniqueSources = useMemo(() => Object.keys(sourceStats).sort(), [sourceStats]);

  const toggleSource = (source: string) => {
    setSelectedSources(prev =>
      prev.includes(source) ? prev.filter(s => s !== source) : [...prev, source]
    );
    setCurrentPage(1);
  };

  const filteredRegulations = useMemo(() => {
    return regulations.filter(reg => {
      const matchesSearch = reg.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        reg.contentSnippet.toLowerCase().includes(searchQuery.toLowerCase()) ||
        reg.id.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesSource = selectedSources.length === 0 || selectedSources.includes(reg.source);
      let matchesDate = true;
      if (dateRange.start || dateRange.end) {
        const regDate = parseDate(reg.date);
        if (dateRange.start) matchesDate = matchesDate && regDate >= new Date(dateRange.start);
        if (dateRange.end) matchesDate = matchesDate && regDate <= new Date(dateRange.end);
      }
      const matchesStatus = statusFilter === 'Tous' || reg.status === statusFilter;
      return matchesSearch && matchesSource && matchesDate && matchesStatus;
    });
  }, [regulations, searchQuery, selectedSources, dateRange, statusFilter]);

  const paginatedRegulations = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRegulations.slice(start, start + pageSize);
  }, [filteredRegulations, currentPage]);

  const totalPages = Math.ceil(filteredRegulations.length / pageSize);

  const getImpactBadgeColor = (level?: ImpactLevel) => {
    switch (level) {
      case ImpactLevel.CRITICAL: return 'bg-red-100 text-red-800 border-red-200';
      case ImpactLevel.HIGH: return 'bg-orange-100 text-orange-800 border-orange-200';
      case ImpactLevel.MEDIUM: return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case ImpactLevel.LOW: return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-500 border-gray-200';
    }
  };

  const getImpactedClientsCount = (reg: RegulationUpdate) => {
    return clients.filter(c => c.tags?.some(tag => reg.tags?.includes(tag))).length;
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">Veille Réglementaire & Acquisition</h2>
            <p className="text-gray-500 text-sm mt-1">Données filtrées : {filteredRegulations.length} sur {regulations.length}</p>
          </div>


          <div className="flex flex-wrap items-center gap-2">
            <input type="file" ref={fileInputRef} onChange={(e) => e.target.files && onUpload?.(e.target.files)} className="hidden" accept=".pdf,.csv,.txt,.docx,.doc" multiple />

            {onSync && (
              <button onClick={onSync} className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 shadow-sm transition-all text-blue-600 hover:text-blue-700 hover:border-blue-200">
                <Database size={16} /> Sync
              </button>
            )}

            {onScan && (
              <button onClick={onScan} disabled={isScanning} className="flex items-center gap-2 px-3 py-2 bg-purple-600 text-white border border-purple-700 rounded-lg text-sm font-medium hover:bg-purple-700 shadow-sm transition-all disabled:opacity-50">
                {isScanning ? (
                  <>
                    <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                    Scan en cours...
                  </>
                ) : (
                  <>
                    <Database size={16} /> Scanner
                  </>
                )}
              </button>
            )}
            <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 shadow-sm transition-all"><Upload size={16} /> Importer</button>
            <button onClick={() => setShowFilters(!showFilters)} className={`flex items-center gap-2 px-4 py-2 border rounded-lg text-sm font-medium shadow-sm transition-all ${showFilters ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}`}><Filter size={16} /> Filtres {(searchQuery || selectedSources.length > 0) && "•"}</button>
          </div>
        </div>

        {showFilters && (
          <div className="bg-white p-5 rounded-xl shadow-lg border border-blue-100 animate-in slide-in-from-top-2 z-20 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input type="text" placeholder="Recherche..." value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }} className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm bg-gray-50 focus:bg-white outline-none" />
            </div>
            <div className="flex items-center gap-2">
              {['Tous', 'Nouveau', 'Analysé'].map(s => (
                <button key={s} onClick={() => { setStatusFilter(s); setCurrentPage(1); }} className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${statusFilter === s ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-white'}`}>{s}</button>
              ))}
            </div>
            <button onClick={() => { setSearchQuery(''); setSelectedSources([]); setStatusFilter('Tous'); setCurrentPage(1); }} className="text-xs font-bold text-red-600 hover:underline">Effacer les filtres</button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="overflow-x-auto flex-1 w-full">
          <table className="min-w-[1900px] w-full text-left border-collapse table-fixed">
            <thead className="bg-gray-50 sticky top-0 z-10 border-b border-gray-200 shadow-sm">
              <tr>
                <th className="px-4 py-3 text-xs font-bold text-gray-600 uppercase w-[100px] border-r">Date</th>
                <th className="px-4 py-3 text-xs font-bold text-gray-600 uppercase w-[100px] border-r">Règlement</th>
                <th className="px-4 py-3 text-xs font-bold text-gray-600 uppercase w-[120px] border-r">Référence</th>
                <th className="px-4 py-3 text-xs font-bold text-gray-600 uppercase w-[250px] border-r">Titre</th>
                <th className="px-4 py-3 text-xs font-bold text-gray-600 uppercase w-[80px] border-r text-center">Source</th>
                <th className="px-4 py-3 text-xs font-bold text-blue-700 uppercase w-[120px] border-r text-center">Impacts</th>
                <th className="px-4 py-3 text-xs font-bold text-gray-600 uppercase w-[300px] border-r">Résumé Veille</th>
                <th className="px-4 py-3 text-xs font-bold text-gray-600 uppercase w-[300px] border-r">Conseils Niv 3</th>
                <th className="px-4 py-3 text-xs font-bold text-gray-600 uppercase w-[120px] border-r">Impact</th>
                <th className="px-4 py-3 text-xs font-bold text-gray-600 uppercase w-[200px] border-r">Analyse</th>
                <th className="px-4 py-3 text-xs font-bold text-gray-600 uppercase w-[80px] border-r text-center">Doc</th>
                <th className="px-4 py-3 text-xs font-bold text-gray-600 uppercase w-[120px] text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {paginatedRegulations.map((reg) => (
                <RegRow
                  key={reg.id}
                  reg={reg}
                  impactedCount={getImpactedClientsCount(reg)}
                  onSelect={onSelect}
                  onViewActions={onViewActions}
                  onViewImpactedClients={onViewImpactedClients}
                  getImpactBadgeColor={getImpactBadgeColor}
                />
              ))}
              {paginatedRegulations.length === 0 && (
                <tr><td colSpan={12} className="p-20 text-center text-gray-400">Aucun résultat.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-white border-t border-gray-200 px-6 py-4 flex justify-between items-center text-xs text-gray-500 font-medium">
          <span>Page {currentPage} sur {totalPages || 1} • Affichage de {paginatedRegulations.length} éléments</span>
          <div className="flex gap-2">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="flex items-center gap-1 px-3 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-md disabled:opacity-30 transition-colors"
            >
              <ChevronLeft size={14} /> Précédent
            </button>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="flex items-center gap-1 px-3 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-md disabled:opacity-30 transition-colors"
            >
              Suivant <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegulatoryFeed;
