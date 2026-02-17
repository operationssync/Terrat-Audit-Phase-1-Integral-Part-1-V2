import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Client, ServiceLevel, RegulationUpdate, UserProfile, BackupConfig } from '../types';
import { Users, Plus, Edit2, Trash2, X, Search, CheckCircle, ChevronDown, ChevronUp, ExternalLink, Filter, Archive, RotateCcw, Ban, User, Database, Check, Calendar, ClipboardCheck, RefreshCw, Loader2, Folder } from 'lucide-react';
import { getGoogleSheetsConnection, listSpreadsheetsInFolder, readSheetData, appendSheetData, writeSheetData, listFolders } from '../services/googleSheetsService';

interface ClientListProps {
  clients: Client[];
  regulations?: RegulationUpdate[];
  onUpdateClients: (clients: Client[]) => void;
  initialExpandedClientId?: string | null;
  filterByRegulationId?: string | null;
  onClearTarget?: () => void;
  users: UserProfile[];
  onViewActions?: (clientId: string) => void;
  backupConfig: BackupConfig;
}

const ClientList: React.FC<ClientListProps> = ({
  clients,
  regulations = [],
  onUpdateClients,
  initialExpandedClientId,
  filterByRegulationId,
  onClearTarget,
  users,
  backupConfig
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [serviceLevelFilter, setServiceLevelFilter] = useState<string>('Tous');
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [minImpacts, setMinImpacts] = useState<number>(0);
  const [lastContactSince, setLastContactSince] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'active' | 'archived' | 'deleted'>('active');
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [formData, setFormData] = useState<Partial<Client>>({});
  const [expandedClientId, setExpandedClientId] = useState<string | null>(null);
  const [availableFolders, setAvailableFolders] = useState<{ id: string, name: string }[]>([]);
  const expandedRowRef = useRef<HTMLTableRowElement>(null);

  const sourceMetrics = useMemo(() => {
    const metrics: Record<string, number> = {};
    const sources = Array.from(new Set(regulations.map(r => r.source))).sort();
    sources.forEach(source => {
      const sourceTags = regulations.filter(r => r.source === source).flatMap(r => r.tags || []);
      const uniqueTags = Array.from(new Set(sourceTags));
      const impactedCount = clients.filter(c => c.status === 'Active' && c.tags?.some(t => uniqueTags.includes(t))).length;
      metrics[source] = impactedCount;
    });
    return metrics;
  }, [regulations, clients]);

  const availableSources = useMemo(() => Object.keys(sourceMetrics), [sourceMetrics]);

  useEffect(() => {
    if (initialExpandedClientId) {
      setExpandedClientId(initialExpandedClientId);
      setTimeout(() => { expandedRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 100);
      if (onClearTarget && !filterByRegulationId) onClearTarget();
    }
  }, [initialExpandedClientId, onClearTarget, filterByRegulationId]);

  const fetchClientData = async () => {
    if (!backupConfig.folderId) return;
    setIsLoading(true);
    setSyncError(null);

    try {
      const connection = getGoogleSheetsConnection();
      if (!connection.connected) return;

      const spreadsheets = await listSpreadsheetsInFolder(backupConfig.folderId);
      const trackerSheet = spreadsheets.find(s => s.name === 'tracker_data');

      if (!trackerSheet) {
        // Silently fail or just don't load if not found, as SourcesMonitor handles creation
        setIsLoading(false);
        return;
      }

      // Read Client List tab
      const sheetData = await readSheetData(trackerSheet.id, 'Client List!A2:E100'); // Assuming A-D cols as per SourcesMonitor, enabling E for more if needed

      // Map to Client objects
      // Structure from SourcesMonitor: [Name, Email, DriveInfo, ServiceLevel]
      // We need to merge with existing clients or replace? The request implies reading FROM sheet. 
      // For a full "read from sheet" experience, we'll map sheet rows to Client objects.
      // We'll generate IDs based on name to keep them somewhat stable or use index.

      const mappedClients: Client[] = sheetData.map((row: any[], index: number) => {
        const name = row[0] || `Client ${index + 1}`;
        return {
          id: `sheet-client-${index}`, // Simple ID strategy
          name: name,
          contactEmail: row[1] || '',
          driveLink: row[2] || '',
          serviceLevel: (row[3] as ServiceLevel) || ServiceLevel.LEVEL_1,
          status: 'Active',
          reportFrequency: 'Mensuel', // Default
          reportFormat: 'PDF', // Default
          tags: [] // Default
        };
      });

      if (mappedClients.length > 0) {
        onUpdateClients(mappedClients);
      }

    } catch (err: any) {
      console.error("Error syncing clients:", err);
      setSyncError("Erreur lors de la synchronisation avec Google Sheets");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchClientData();
  }, [backupConfig.folderId]);

  const targetRegulation = filterByRegulationId ? regulations.find(r => r.id === filterByRegulationId) : null;

  const filteredClients = useMemo(() => {
    return clients.filter(c => {
      const currentStatus = c.status || 'Active';
      const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) || c.tags?.some(t => t.toLowerCase().includes(searchTerm.toLowerCase()));
      let matchesRegulation = true;
      if (targetRegulation) {
        matchesRegulation = c.tags?.some(clientTag => targetRegulation.tags?.includes(clientTag)) || false;
      }
      const matchesLevel = serviceLevelFilter === 'Tous' || c.serviceLevel === serviceLevelFilter;
      let matchesSource = selectedSources.length === 0;
      if (!matchesSource) {
        const sourceTags = regulations.filter(r => selectedSources.includes(r.source)).flatMap(r => r.tags || []);
        const uniqueSourceTags = Array.from(new Set(sourceTags));
        matchesSource = c.tags?.some(t => uniqueSourceTags.includes(t)) || false;
      }
      let matchesImpactCount = true;
      if (minImpacts > 0) {
        const impacts = regulations.filter(reg => reg.tags?.some(tag => c.tags?.includes(tag)));
        matchesImpactCount = impacts.length >= minImpacts;
      }
      let matchesContactDate = true;
      if (lastContactSince && c.lastContactDate) {
        matchesContactDate = new Date(c.lastContactDate) >= new Date(lastContactSince);
      } else if (lastContactSince && !c.lastContactDate) {
        matchesContactDate = false;
      }
      let matchesStatus = false;
      if (viewMode === 'deleted') matchesStatus = currentStatus === 'Deleted';
      else if (viewMode === 'archived') matchesStatus = currentStatus === 'Archived';
      else matchesStatus = currentStatus === 'Active';
      return matchesSearch && matchesRegulation && matchesLevel && matchesStatus && matchesSource && matchesImpactCount && matchesContactDate;
    });
  }, [clients, searchTerm, targetRegulation, serviceLevelFilter, selectedSources, minImpacts, lastContactSince, viewMode, regulations]);

  const handleEdit = (client: Client, e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); setEditingClient(client); setFormData(client); setShowModal(true); };

  // Fetch folders when modal opens
  useEffect(() => {
    if (showModal) {
      listFolders().then(setAvailableFolders).catch(err => console.error("Failed to list folders", err));
    }
  }, [showModal]);

  const handleArchive = (id: string, e: React.MouseEvent) => { e.stopPropagation(); e.preventDefault(); onUpdateClients(clients.map(c => c.id === id ? { ...c, status: 'Archived' } : c)); };
  const handleRestore = (id: string, e: React.MouseEvent) => { e.stopPropagation(); e.preventDefault(); onUpdateClients(clients.map(c => c.id === id ? { ...c, status: 'Active' } : c)); };
  const handleDelete = (id: string, e: React.MouseEvent) => { e.stopPropagation(); e.preventDefault(); onUpdateClients(clients.map(c => c.id === id ? { ...c, status: 'Deleted' } : c)); };
  const handlePermanentDelete = (id: string, e: React.MouseEvent) => { e.stopPropagation(); e.preventDefault(); onUpdateClients(clients.filter(c => c.id !== id)); };
  const toggleExpand = (id: string) => { setExpandedClientId(prev => prev === id ? null : id); };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!backupConfig.folderId) return;

    setIsLoading(true);
    try {
      const connection = getGoogleSheetsConnection();
      if (!connection.connected) return;

      const spreadsheets = await listSpreadsheetsInFolder(backupConfig.folderId);
      const trackerSheet = spreadsheets.find(s => s.name === 'tracker_data');
      if (!trackerSheet) return;

      // Prepare row data: [Name, Email, DriveInfo, Level]
      const rowData = [
        formData.name || '',
        formData.contactEmail || '',
        formData.driveLink || '',
        formData.serviceLevel || ServiceLevel.LEVEL_1
      ];

      if (editingClient) {
        // Update existing
        // Extract index from ID "sheet-client-X"
        const indexStr = editingClient.id.split('sheet-client-')[1];
        if (indexStr) {
          const rowIndex = parseInt(indexStr) + 2; // +1 for 0-index, +1 for header
          const range = `'Client List'!A${rowIndex}:D${rowIndex}`;
          await writeSheetData(trackerSheet.id, range, [rowData]);
        }
      } else {
        // Create new
        await appendSheetData(trackerSheet.id, "'Client List'!A:D", [rowData]);
      }

      // Refresh data
      await fetchClientData();
      setShowModal(false); setEditingClient(null); setFormData({});
    } catch (err) {
      console.error("Error saving client:", err);
      setSyncError("Erreur lors de la sauvegarde.");
    } finally {
      setIsLoading(false);
    }
  };

  const impactsForClient = (client: Client) => regulations.filter(reg => reg.tags?.some(tag => client.tags?.includes(tag)));

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-800 dark:text-white">Portefeuille Clients</h2>
            <p className="text-sm text-gray-500 mt-1 uppercase tracking-wider font-bold">Gestion des dossiers et segments d'impact</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input type="text" placeholder="Rechercher..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none w-48" />
            </div>
            <button onClick={fetchClientData} disabled={isLoading} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg border border-blue-200">
              <RefreshCw size={18} className={isLoading ? "animate-spin" : ""} />
            </button>
            <button onClick={() => { setEditingClient(null); setFormData({}); setShowModal(true); }} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium shadow-sm transition-colors"><Plus size={18} /> Nouveau Client</button>
          </div>
        </div>
      </div>

      <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden">
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 sticky top-0 z-10 shadow-sm">
              <tr>
                <th className="w-8"></th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Client</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Email</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Niveau Service</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredClients.map(client => {
                const isExpanded = expandedClientId === client.id;
                const impacts = impactsForClient(client);
                const assignedUser = users.find(u => u.id === client.assignedUserId);
                return (
                  <React.Fragment key={client.id}>
                    <tr ref={isExpanded ? expandedRowRef : null} onClick={() => toggleExpand(client.id)} className={`hover:bg-blue-50/50 transition-colors cursor-pointer ${isExpanded ? 'bg-blue-50/30' : ''}`}>
                      <td className="pl-4 text-gray-400">{isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</td>
                      <td className="px-6 py-4 font-bold text-gray-900">{client.name}</td>
                      <td className="px-6 py-4 text-xs text-gray-600">{client.contactEmail}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex px-2 py-1 rounded-full text-[10px] font-black uppercase border ${client.serviceLevel === ServiceLevel.LEVEL_3 ? 'bg-purple-100 text-purple-700 border-purple-200' : 'bg-blue-100 text-blue-700 border-blue-200'}`}>{client.serviceLevel.split(':')[0]}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2" onClick={e => e.stopPropagation()}>
                          <button onClick={(e) => handleEdit(client, e)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"><Edit2 size={16} /></button>
                          <button onClick={(e) => handleDelete(client.id, e)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-gray-50/50">
                        <td colSpan={5} className="p-6">
                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <div className="bg-white p-4 rounded-xl border border-gray-200 space-y-4 shadow-sm">
                              <h5 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Configuration Dossier</h5>
                              <div className="space-y-2 text-xs">
                                <div className="flex justify-between"><span>Fréquence :</span><span className="font-bold">{client.reportFrequency}</span></div>
                                <div className="flex justify-between"><span>Format :</span><span className="font-bold">{client.reportFormat}</span></div>
                                <div className="flex justify-between pt-2 border-t"><span>Tags Audit :</span><div className="flex flex-wrap gap-1">{client.tags?.map(t => <span key={t} className="px-1.5 py-0.5 bg-gray-100 rounded text-[9px] font-bold">{t}</span>)}</div></div>
                              </div>
                              <div className="pt-4 flex gap-2">
                                <a href={client.driveLink} target="_blank" rel="noopener noreferrer" className="flex-1 py-2 bg-blue-600 text-white rounded text-[10px] font-black uppercase text-center flex items-center justify-center gap-1 hover:bg-blue-700 shadow-md shadow-blue-100"><Database size={12} /> Ouvrir Drive</a>
                                <button className="flex-1 py-2 bg-slate-800 text-white rounded text-[10px] font-black uppercase flex items-center justify-center gap-1 hover:bg-black shadow-md shadow-slate-200"><ClipboardCheck size={12} /> Suivi Impact</button>
                              </div>
                            </div>
                            <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                              <div className="p-3 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
                                <h5 className="text-[10px] font-black text-gray-600 uppercase tracking-widest">Historique Impacts ({impacts.length})</h5>
                                <button className="text-[10px] font-black text-blue-600 uppercase hover:underline">Voir tout le registre</button>
                              </div>
                              <div className="max-h-40 overflow-y-auto">
                                <table className="w-full text-xs text-left">
                                  <thead className="bg-gray-50 text-gray-400"><tr><th className="px-4 py-2">Date</th><th className="px-4 py-2">Réf.</th><th className="px-4 py-2">Analyse</th></tr></thead>
                                  <tbody className="divide-y divide-gray-100">
                                    {impacts.map(reg => (
                                      <tr key={reg.id} className="hover:bg-blue-50/20">
                                        <td className="px-4 py-2 text-gray-500">{reg.date}</td>
                                        <td className="px-4 py-2 font-bold">{reg.reference || reg.id}</td>
                                        <td className="px-4 py-2 truncate max-w-[200px] italic">"{reg.analysis?.summary || reg.contentSnippet}"</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95">
            <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-lg text-gray-800">{editingClient ? 'Modifier Client' : 'Nouveau Client'}</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div><label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Nom Entreprise</label><input type="text" required value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-bold" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Niveau Service</label><select value={formData.serviceLevel} onChange={e => setFormData({ ...formData, serviceLevel: e.target.value as any })} className="w-full px-3 py-2 border rounded-lg text-sm font-bold"><option value={ServiceLevel.LEVEL_1}>Niveau 1</option><option value={ServiceLevel.LEVEL_2}>Niveau 2</option><option value={ServiceLevel.LEVEL_3}>Niveau 3</option></select></div>
                <div><label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Email</label><input type="email" value={formData.contactEmail || ''} onChange={e => setFormData({ ...formData, contactEmail: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm font-bold" /></div>
              </div>
              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Dossier Drive</label>
                <div className="relative">
                  <select
                    value={availableFolders.find(f => formData.driveLink?.includes(f.id))?.id || ''}
                    onChange={e => {
                      const folderId = e.target.value;
                      if (folderId) {
                        setFormData({ ...formData, driveLink: `https://drive.google.com/drive/folders/${folderId}` });
                      } else {
                        setFormData({ ...formData, driveLink: '' });
                      }
                    }}
                    className="w-full px-3 py-2 pl-9 border rounded-lg text-sm font-bold appearance-none bg-white"
                  >
                    <option value="">Sélectionner un dossier...</option>
                    {availableFolders.map(f => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                  <Folder className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                </div>
              </div>
              <div className="pt-4 flex justify-end gap-3"><button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-gray-400 text-xs font-black uppercase hover:text-gray-600">Annuler</button><button type="submit" className="px-6 py-2 bg-blue-600 text-white rounded-lg text-xs font-black uppercase shadow-lg shadow-blue-100 hover:bg-blue-700 flex items-center gap-2"><CheckCircle size={14} /> Enregistrer</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClientList;
