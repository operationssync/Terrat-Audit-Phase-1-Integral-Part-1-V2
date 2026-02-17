import React, { useState, useEffect, useRef, useMemo } from 'react';
import { MonitoredSource, BackupConfig, Client, ServiceLevel, UserProfile } from '../types';
import { RefreshCw, Globe, ExternalLink, Loader2, Database, AlertCircle, FileSpreadsheet, Plus, Edit2, Trash2, X, Search, CheckCircle, ChevronDown, ChevronUp, Filter, Archive, RotateCcw, Ban, User, Check, Calendar, ClipboardCheck, Folder, Package } from 'lucide-react';
import { getGoogleSheetsConnection, listSpreadsheetsInFolder, readSheetData, createSpreadsheet, initializeSheetStructure, appendSheetData, writeSheetData, listFolders } from '../services/googleSheetsService';

interface SourcesMonitorProps {
  sources: MonitoredSource[];
  onAddSource: (source: MonitoredSource) => void;
  backupConfig: BackupConfig;
  clients: Client[];
  onUpdateClients: (clients: Client[]) => void;
  users: UserProfile[];
}

interface RegulatoryBody {
  acronym: string;
  name: string;
  link: string;
}

interface LinkToTrack {
  title: string;
  regulatoryBody: string;
  link: string;
  description: string;
}

interface Part {
  name: string;
  description: string;
}

const SourcesMonitor: React.FC<SourcesMonitorProps> = ({ sources, onAddSource, backupConfig, clients, onUpdateClients, users }) => {
  const [activeTab, setActiveTab] = useState<'clients' | 'bodies' | 'parts' | 'links'>('clients');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [regulatoryBodies, setRegulatoryBodies] = useState<RegulatoryBody[]>([]);
  const [linksToTrack, setLinksToTrack] = useState<LinkToTrack[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const isCreatingRef = useRef(false);

  // Client management state
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [formData, setFormData] = useState<Partial<Client>>({});
  const [expandedClientId, setExpandedClientId] = useState<string | null>(null);

  const [availableFolders, setAvailableFolders] = useState<{ id: string, name: string }[]>([]);
  const [manualDriveLinkMode, setManualDriveLinkMode] = useState(false);

  // Organismes Réglementaires management state
  const [searchBodies, setSearchBodies] = useState('');
  const [showBodiesModal, setShowBodiesModal] = useState(false);
  const [editingBody, setEditingBody] = useState<RegulatoryBody | null>(null);
  const [editingBodyIndex, setEditingBodyIndex] = useState<number | null>(null);
  const [formDataBody, setFormDataBody] = useState<Partial<RegulatoryBody>>({});

  // Liens à Surveiller management state
  const [searchLinks, setSearchLinks] = useState('');
  const [showLinksModal, setShowLinksModal] = useState(false);
  const [editingLink, setEditingLink] = useState<LinkToTrack | null>(null);
  const [editingLinkIndex, setEditingLinkIndex] = useState<number | null>(null);
  const [formDataLink, setFormDataLink] = useState<Partial<LinkToTrack>>({});

  // Parts management state
  const [searchParts, setSearchParts] = useState('');
  const [showPartsModal, setShowPartsModal] = useState(false);
  const [editingPart, setEditingPart] = useState<Part | null>(null);
  const [editingPartIndex, setEditingPartIndex] = useState<number | null>(null);
  const [formDataPart, setFormDataPart] = useState<Partial<Part>>({});

  const fetchData = async () => {
    const connection = getGoogleSheetsConnection();
    if (!connection.connected) {
      setError("Veuillez connecter Google Sheets dans les Paramètres > Intégrations API.");
      return;
    }

    if (!backupConfig.folderId) {
      setError("Aucun dossier Google Drive config uré. Veuillez le configurer dans les Paramètres.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const spreadsheets = await listSpreadsheetsInFolder(backupConfig.folderId);
      let spreadsheetId;
      const trackerSheet = spreadsheets.find(s => s.name === 'tracker_data');

      if (trackerSheet) {
        spreadsheetId = trackerSheet.id;
      } else {
        if (isCreatingRef.current) return;
        try {
          isCreatingRef.current = true;
          const newId = await createSpreadsheet('tracker_data', backupConfig.folderId);
          await initializeSheetStructure(newId);
          spreadsheetId = newId;
        } catch (createErr: any) {
          throw new Error("Impossible de créer le fichier 'tracker_data' automatiquement: " + createErr.message);
        } finally {
          isCreatingRef.current = false;
        }
      }

      const [regBodyData, clientData, linksData, partsData] = await Promise.all([
        readSheetData(spreadsheetId, 'Regulatory Bodies!A2:C100').catch(() => []),
        readSheetData(spreadsheetId, 'Client List!A2:E100').catch(() => []),
        readSheetData(spreadsheetId, 'Links to Track!A2:D100').catch(() => []),
        readSheetData(spreadsheetId, 'Parts!A2:B100').catch(() => [])
      ]);

      setRegulatoryBodies(regBodyData.map((row: any[]) => ({
        acronym: row[0] || '',
        name: row[1] || '',
        link: row[2] || ''
      })));

      setLinksToTrack(linksData.map((row: any[]) => {
        // Smart dectection for legacy data [Body, Link, Desc] vs [Title, Body, Link, Desc]
        const isLegacy = row[1] && (typeof row[1] === 'string') && (row[1].startsWith('http') || row[1].startsWith('www'));

        if (isLegacy) {
          return {
            title: '',
            regulatoryBody: row[0] || '',
            link: row[1] || '',
            description: row[2] || ''
          };
        }

        return {
          title: row[0] || '',
          regulatoryBody: row[1] || '',
          link: row[2] || '',
          description: row[3] || ''
        };
      }));

      setParts(partsData.map((row: any[]) => ({
        name: row[0] || '',
        description: row[1] || ''
      })));

      // Load clients from sheet
      const mappedClients: Client[] = clientData.map((row: any[], index: number) => ({
        id: `sheet-client-${index}`,
        name: row[0] || `Client ${index + 1}`,
        contactEmail: row[1] || '',
        driveLink: row[2] || '',
        serviceLevel: (row[3] as ServiceLevel) || ServiceLevel.LEVEL_1,
        status: 'Active' as const,
        tags: [],
        reportFrequency: 'Mensuel' as const,

        reportFormat: 'PDF' as const,
        affectedParts: row[4] ? row[4].split(',').map((s: string) => s.trim()).filter(Boolean) : []
      }));

      onUpdateClients(mappedClients);
      setLastSyncTime(new Date().toLocaleTimeString());

    } catch (err: any) {
      console.error("Error fetching data:", err);
      setError(err.message || "Erreur lors de la récupération des données.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [backupConfig.folderId]);

  const handleOpenModal = async (client?: Client) => {
    setEditingClient(client || null);
    setFormData(client || { name: '', contactEmail: '', serviceLevel: ServiceLevel.LEVEL_1, status: 'Active', tags: [] });

    if (getGoogleSheetsConnection().connected) {
      try {
        const folders = await listFolders();
        setAvailableFolders(folders);
      } catch (error) {
        console.error("Error loading folders:", error);
      }
    }
    setShowModal(true);

    // Check if the current link is NOT in the available folders (simple heuristic for manual mode)
    // Note: This might not be perfect if folders aren't loaded yet, but it's a good default
    if (client?.driveLink && !client.driveLink.includes('drive.google.com/drive/folders/')) {
      setManualDriveLinkMode(true);
    } else {
      setManualDriveLinkMode(false);
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingClient(null);
    setFormData({});
  };

  const handleSaveClient = async () => {
    if (!formData.name?.trim()) {
      alert("Le nom du client est requis");
      return;
    }

    const newClient: Client = {
      id: editingClient?.id || `client-${Date.now()}`,
      name: formData.name,
      contactEmail: formData.contactEmail || '',
      driveLink: formData.driveLink || '',
      serviceLevel: formData.serviceLevel || ServiceLevel.LEVEL_1,
      status: formData.status || 'Active',
      tags: formData.tags || [],
      reportFrequency: 'Mensuel',

      reportFormat: 'PDF',
      affectedParts: formData.affectedParts || []
    };

    let updatedClients;
    if (editingClient) {
      updatedClients = clients.map(c => c.id === editingClient.id ? newClient : c);
    } else {
      updatedClients = [...clients, newClient];
    }

    onUpdateClients(updatedClients);

    // Save to Google Sheets
    if (backupConfig.folderId) {
      try {
        const connection = getGoogleSheetsConnection();
        if (!connection.connected) {
          alert("Non connecté à Google Sheets");
          return;
        }

        const spreadsheets = await listSpreadsheetsInFolder(backupConfig.folderId);
        const trackerSheet = spreadsheets.find(s => s.name === 'tracker_data');
        if (!trackerSheet) return;

        const sheetData = updatedClients.map(c => [
          c.name,
          c.contactEmail,
          c.driveLink,
          c.serviceLevel,
          (c.affectedParts || []).join(', ')
        ]);
        await writeSheetData(trackerSheet.id, 'Client List!A2', sheetData);
      } catch (error) {
        console.error("Error saving to sheet:", error);
      }
    }

    handleCloseModal();
  };

  const handleDeleteClient = async (id: string) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer ce client ?")) return;

    const updatedClients = clients.filter(c => c.id !== id);
    onUpdateClients(updatedClients);

    // Save to Google Sheets
    if (backupConfig.folderId) {
      try {
        const connection = getGoogleSheetsConnection();
        if (!connection.connected) return;

        const spreadsheets = await listSpreadsheetsInFolder(backupConfig.folderId);
        const trackerSheet = spreadsheets.find(s => s.name === 'tracker_data');
        if (!trackerSheet) return;

        const sheetData = updatedClients.map(c => [
          c.name,
          c.contactEmail,
          c.driveLink,
          c.serviceLevel,
          (c.affectedParts || []).join(', ')
        ]);
        await writeSheetData(trackerSheet.id, 'Client List!A2', sheetData);
      } catch (error) {
        console.error("Error deleting from sheet:", error);
      }
    }
  };

  // Organismes Réglementaires handlers
  const handleOpenBodiesModal = (body?: RegulatoryBody, index?: number) => {
    setEditingBody(body || null);
    setEditingBodyIndex(index !== undefined ? index : null);
    setFormDataBody(body || { acronym: '', name: '', link: '' });
    setShowBodiesModal(true);
  };

  const handleCloseBodiesModal = () => {
    setShowBodiesModal(false);
    setEditingBody(null);
    setEditingBodyIndex(null);
    setFormDataBody({});
  };

  const handleSaveBody = async () => {
    if (!formDataBody.acronym?.trim() || !formDataBody.name?.trim()) {
      alert("L'acronyme et le nom sont requis");
      return;
    }

    const newBody: RegulatoryBody = {
      acronym: formDataBody.acronym,
      name: formDataBody.name,
      link: formDataBody.link || ''
    };

    let updatedBodies;
    if (editingBodyIndex !== null) {
      updatedBodies = regulatoryBodies.map((b, i) => i === editingBodyIndex ? newBody : b);
    } else {
      updatedBodies = [...regulatoryBodies, newBody];
    }

    setRegulatoryBodies(updatedBodies);

    // Save to Google Sheets
    if (backupConfig.folderId) {
      try {
        const connection = getGoogleSheetsConnection();
        if (!connection.connected) {
          alert("Non connecté à Google Sheets");
          return;
        }

        const spreadsheets = await listSpreadsheetsInFolder(backupConfig.folderId);
        const trackerSheet = spreadsheets.find(s => s.name === 'tracker_data');
        if (!trackerSheet) return;

        const sheetData = updatedBodies.map(b => [b.acronym, b.name, b.link]);
        await writeSheetData(trackerSheet.id, 'Regulatory Bodies!A2', sheetData);
      } catch (error) {
        console.error("Error saving to sheet:", error);
      }
    }

    handleCloseBodiesModal();
  };

  const handleDeleteBody = async (index: number) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer cet organisme ?")) return;

    const updatedBodies = regulatoryBodies.filter((_, i) => i !== index);
    setRegulatoryBodies(updatedBodies);

    // Save to Google Sheets
    if (backupConfig.folderId) {
      try {
        const connection = getGoogleSheetsConnection();
        if (!connection.connected) return;

        const spreadsheets = await listSpreadsheetsInFolder(backupConfig.folderId);
        const trackerSheet = spreadsheets.find(s => s.name === 'tracker_data');
        if (!trackerSheet) return;

        const sheetData = updatedBodies.map(b => [b.acronym, b.name, b.link]);
        await writeSheetData(trackerSheet.id, 'Regulatory Bodies!A2', sheetData);
      } catch (error) {
        console.error("Error deleting from sheet:", error);
      }
    }
  };

  // Liens à Surveiller handlers
  const handleOpenLinksModal = (link?: LinkToTrack, index?: number) => {
    setEditingLink(link || null);
    setEditingLinkIndex(index !== undefined ? index : null);
    setFormDataLink(link || { title: '', regulatoryBody: '', link: '', description: '' });
    setShowLinksModal(true);
  };

  const handleCloseLinksModal = () => {
    setShowLinksModal(false);
    setEditingLink(null);
    setEditingLinkIndex(null);
    setFormDataLink({});
  };

  const handleSaveLink = async () => {
    if (!formDataLink.title?.trim() || !formDataLink.regulatoryBody?.trim() || !formDataLink.link?.trim() || !formDataLink.description?.trim()) {
      alert("Tous les champs sont requis");
      return;
    }

    const newLink: LinkToTrack = {
      title: formDataLink.title,
      regulatoryBody: formDataLink.regulatoryBody,
      link: formDataLink.link,
      description: formDataLink.description
    };

    let updatedLinks;
    if (editingLinkIndex !== null) {
      updatedLinks = linksToTrack.map((l, i) => i === editingLinkIndex ? newLink : l);
    } else {
      updatedLinks = [...linksToTrack, newLink];
    }

    setLinksToTrack(updatedLinks);

    // Save to Google Sheets
    if (backupConfig.folderId) {
      try {
        const connection = getGoogleSheetsConnection();
        if (!connection.connected) {
          alert("Non connecté à Google Sheets");
          return;
        }

        const spreadsheets = await listSpreadsheetsInFolder(backupConfig.folderId);
        const trackerSheet = spreadsheets.find(s => s.name === 'tracker_data');
        if (!trackerSheet) return;

        const sheetData = updatedLinks.map(l => [l.title, l.regulatoryBody, l.link, l.description]);
        await writeSheetData(trackerSheet.id, 'Links to Track!A2', sheetData);
      } catch (error) {
        console.error("Error saving to sheet:", error);
      }
    }

    handleCloseLinksModal();
  };

  const handleDeleteLink = async (index: number) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer ce lien ?")) return;

    const updatedLinks = linksToTrack.filter((_, i) => i !== index);
    setLinksToTrack(updatedLinks);

    // Save to Google Sheets
    if (backupConfig.folderId) {
      try {
        const connection = getGoogleSheetsConnection();
        if (!connection.connected) return;

        const spreadsheets = await listSpreadsheetsInFolder(backupConfig.folderId);
        const trackerSheet = spreadsheets.find(s => s.name === 'tracker_data');
        if (!trackerSheet) return;

        const sheetData = updatedLinks.map(l => [l.title, l.regulatoryBody, l.link, l.description]);
        await writeSheetData(trackerSheet.id, 'Links to Track!A2', sheetData);
      } catch (error) {
        console.error("Error deleting from sheet:", error);
      }
    }
  };

  // Parts handlers
  const handleOpenPartsModal = (part?: Part, index?: number) => {
    setEditingPart(part || null);
    setEditingPartIndex(index !== undefined ? index : null);
    setFormDataPart(part || { name: '', description: '' });
    setShowPartsModal(true);
  };

  const handleClosePartsModal = () => {
    setShowPartsModal(false);
    setEditingPart(null);
    setEditingPartIndex(null);
    setFormDataPart({});
  };

  const handleSavePart = async () => {
    if (!formDataPart.name?.trim()) {
      alert("Le nom de la pièce est requis");
      return;
    }

    const newPart: Part = {
      name: formDataPart.name,
      description: formDataPart.description || ''
    };

    let updatedParts;
    if (editingPartIndex !== null) {
      updatedParts = parts.map((p, i) => i === editingPartIndex ? newPart : p);
    } else {
      updatedParts = [...parts, newPart];
    }

    setParts(updatedParts);

    // Save to Google Sheets
    if (backupConfig.folderId) {
      try {
        const connection = getGoogleSheetsConnection();
        if (!connection.connected) {
          alert("Non connecté à Google Sheets");
          return;
        }

        const spreadsheets = await listSpreadsheetsInFolder(backupConfig.folderId);
        const trackerSheet = spreadsheets.find(s => s.name === 'tracker_data');
        if (!trackerSheet) return;

        const sheetData = updatedParts.map(p => [p.name, p.description]);
        await writeSheetData(trackerSheet.id, 'Parts!A2', sheetData);
      } catch (error) {
        console.error("Error saving to sheet:", error);
      }
    }

    handleClosePartsModal();
  };

  const handleDeletePart = async (index: number) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer cette pièce ?")) return;

    const updatedParts = parts.filter((_, i) => i !== index);
    setParts(updatedParts);

    // Save to Google Sheets
    if (backupConfig.folderId) {
      try {
        const connection = getGoogleSheetsConnection();
        if (!connection.connected) return;

        const spreadsheets = await listSpreadsheetsInFolder(backupConfig.folderId);
        const trackerSheet = spreadsheets.find(s => s.name === 'tracker_data');
        if (!trackerSheet) return;

        const sheetData = updatedParts.map(p => [p.name, p.description]);
        await writeSheetData(trackerSheet.id, 'Parts!A2', sheetData);
      } catch (error) {
        console.error("Error deleting from sheet:", error);
      }
    }
  };

  const filteredClients = clients.filter(client =>
    client.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.contactEmail?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const tabs = [
    { id: 'clients', label: 'Clients', icon: User },
    { id: 'bodies', label: 'Organismes Réglementaires', icon: Globe },
    { id: 'parts', label: 'Pièces', icon: Package },
    { id: 'links', label: 'Liens à Surveiller', icon: FileSpreadsheet }
  ];

  return (
    <div className="space-y-6 h-full flex flex-col relative overflow-hidden">
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Sources de Données</h2>
          <p className="text-gray-500 text-sm mt-1">Gestion centralisée des données et sources réglementaires</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={fetchData}
            disabled={isLoading}
            className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 font-medium transition-colors border border-blue-200"
          >
            {isLoading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            Rafraîchir
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 text-red-700">
          <AlertCircle size={20} />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      {/* Horizontal Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-1">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-3 font-semibold text-sm border-b-2 transition-all ${activeTab === tab.id
                  ? 'border-blue-600 text-blue-600 bg-blue-50/30'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
              >
                <Icon size={18} />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {lastSyncTime && (
        <p className="text-xs text-gray-400 text-right">Dernière synchro : {lastSyncTime}</p>
      )}

      <div className="flex-1 overflow-y-auto pr-2">
        {/* CLIENTS TAB */}
        {activeTab === 'clients' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="text"
                  placeholder="Rechercher un client..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <button
                onClick={() => handleOpenModal()}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors shadow-lg shadow-blue-100"
              >
                <Plus size={18} /> Nouveau Client
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredClients.map(client => (
                <div key={client.id} className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-lg transition-all group">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-lg">
                          {client.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="font-bold text-gray-800">{client.name}</h3>
                          <p className="text-xs text-gray-500">{client.contactEmail}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-3">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${client.serviceLevel === ServiceLevel.LEVEL_3 ? 'bg-purple-100 text-purple-700' :
                          client.serviceLevel === ServiceLevel.LEVEL_2 ? 'bg-yellow-100 text-yellow-700' :
                            'bg-gray-100 text-gray-700'
                          }`}>
                          {client.serviceLevel}
                        </span>
                        {client.driveLink && (
                          <a
                            href={client.driveLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 hover:bg-blue-50 rounded-lg text-blue-600 transition-colors"
                            title="Ouvrir Drive"
                          >
                            <ExternalLink size={16} />
                          </a>
                        )}
                      </div>

                      {client.affectedParts && client.affectedParts.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2.5">
                          {client.affectedParts.map((part, i) => (
                            <span key={i} className="px-2 py-0.5 bg-blue-50/50 border border-blue-100 rounded text-[10px] text-blue-600 font-medium">
                              {part}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleOpenModal(client)}
                        className="p-2 hover:bg-blue-50 rounded-lg text-blue-600 transition-colors"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        onClick={() => handleDeleteClient(client.id)}
                        className="p-2 hover:bg-red-50 rounded-lg text-red-600 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {filteredClients.length === 0 && (
              <div className="text-center py-12 text-gray-400">
                <User size={48} className="mx-auto mb-3 opacity-20" />
                <p className="font-medium">Aucun client trouvé</p>
              </div>
            )}
          </div>
        )}

        {/* REGULATORY BODIES TAB */}
        {activeTab === 'bodies' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="text"
                  placeholder="Rechercher un organisme..."
                  value={searchBodies}
                  onChange={(e) => setSearchBodies(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <button
                onClick={() => handleOpenBodiesModal()}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors shadow-lg shadow-blue-100"
              >
                <Plus size={18} /> Nouvel Organisme
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {regulatoryBodies
                .filter(body =>
                  body.acronym.toLowerCase().includes(searchBodies.toLowerCase()) ||
                  body.name.toLowerCase().includes(searchBodies.toLowerCase())
                )
                .map((body, idx) => (
                  <div key={idx} className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-lg transition-all group">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-4 flex-1">
                        <div className="w-14 h-14 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600 font-black text-sm flex-shrink-0">
                          {body.acronym}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-gray-800 mb-1">{body.name}</h3>
                          {body.link && (
                            <a
                              href={body.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline"
                            >
                              Visiter le site <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleOpenBodiesModal(body, idx)}
                          className="p-2 hover:bg-blue-50 rounded-lg text-blue-600 transition-colors"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteBody(idx)}
                          className="p-2 hover:bg-red-50 rounded-lg text-red-600 transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>

            {regulatoryBodies.filter(body =>
              body.acronym.toLowerCase().includes(searchBodies.toLowerCase()) ||
              body.name.toLowerCase().includes(searchBodies.toLowerCase())
            ).length === 0 && (
                <div className="text-center py-12 text-gray-400">
                  <Globe size={48} className="mx-auto mb-3 opacity-20" />
                  <p className="font-medium">Aucun organisme trouvé</p>
                </div>
              )}
          </div>
        )}

        {/* PARTS TAB */}
        {activeTab === 'parts' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="text"
                  placeholder="Rechercher une pièce..."
                  value={searchParts}
                  onChange={(e) => setSearchParts(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <button
                onClick={() => handleOpenPartsModal()}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors shadow-lg shadow-blue-100"
              >
                <Plus size={18} /> Nouvelle Pièce
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {parts
                .filter(part =>
                  part.name.toLowerCase().includes(searchParts.toLowerCase()) ||
                  part.description.toLowerCase().includes(searchParts.toLowerCase())
                )
                .map((part, idx) => (
                  <div key={idx} className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-lg transition-all group">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-4 flex-1">
                        <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center text-amber-600 flex-shrink-0">
                          <Package size={20} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-gray-800 mb-1">{part.name}</h3>
                          <p className="text-sm text-gray-600">{part.description}</p>
                        </div>
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleOpenPartsModal(part, idx)}
                          className="p-2 hover:bg-blue-50 rounded-lg text-blue-600 transition-colors"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDeletePart(idx)}
                          className="p-2 hover:bg-red-50 rounded-lg text-red-600 transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>

            {parts.filter(part =>
              part.name.toLowerCase().includes(searchParts.toLowerCase()) ||
              part.description.toLowerCase().includes(searchParts.toLowerCase())
            ).length === 0 && (
                <div className="text-center py-12 text-gray-400">
                  <Package size={48} className="mx-auto mb-3 opacity-20" />
                  <p className="font-medium">Aucune pièce trouvée</p>
                </div>
              )}
          </div>
        )}

        {/* LINKS TO TRACK TAB */}
        {activeTab === 'links' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="text"
                  placeholder="Rechercher un lien..."
                  value={searchLinks}
                  onChange={(e) => setSearchLinks(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <button
                onClick={() => handleOpenLinksModal()}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors shadow-lg shadow-blue-100"
              >
                <Plus size={18} /> Nouveau Lien
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {linksToTrack
                .filter(link =>
                  link.regulatoryBody.toLowerCase().includes(searchLinks.toLowerCase()) ||
                  link.description.toLowerCase().includes(searchLinks.toLowerCase()) ||
                  link.link.toLowerCase().includes(searchLinks.toLowerCase())
                )
                .map((link, idx) => (
                  <div key={idx} className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-lg transition-all group">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-4 flex-1">
                        <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center text-green-600 flex-shrink-0">
                          <FileSpreadsheet size={20} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="font-bold text-gray-800">{link.title}</span>
                            <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-bold">
                              {link.regulatoryBody}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600 mb-2">{link.description}</p>
                          {link.link && (
                            <a
                              href={link.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline font-mono truncate max-w-full"
                            >
                              {link.link} <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleOpenLinksModal(link, idx)}
                          className="p-2 hover:bg-blue-50 rounded-lg text-blue-600 transition-colors"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteLink(idx)}
                          className="p-2 hover:bg-red-50 rounded-lg text-red-600 transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>

            {linksToTrack.filter(link =>
              link.regulatoryBody.toLowerCase().includes(searchLinks.toLowerCase()) ||
              link.description.toLowerCase().includes(searchLinks.toLowerCase()) ||
              link.link.toLowerCase().includes(searchLinks.toLowerCase())
            ).length === 0 && (
                <div className="text-center py-12 text-gray-400">
                  <FileSpreadsheet size={48} className="mx-auto mb-3 opacity-20" />
                  <p className="font-medium">Aucun lien trouvé</p>
                </div>
              )}
          </div>
        )}
      </div>

      {/* Parts Modal */}
      {showPartsModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
              <h3 className="font-bold text-gray-800 text-lg">
                {editingPart ? 'Modifier la pièce' : 'Nouvelle pièce'}
              </h3>
              <button onClick={handleClosePartsModal} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Nom de la pièce *</label>
                <input
                  type="text"
                  value={formDataPart.name || ''}
                  onChange={(e) => setFormDataPart({ ...formDataPart, name: e.target.value })}
                  placeholder="Ex: Moteur CFM56"
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Description</label>
                <textarea
                  value={formDataPart.description || ''}
                  onChange={(e) => setFormDataPart({ ...formDataPart, description: e.target.value })}
                  placeholder="Description détaillée..."
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none min-h-[100px]"
                />
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 bg-gray-50 flex gap-3 justify-end">
              <button
                onClick={handleClosePartsModal}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 font-medium transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleSavePart}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors shadow-lg shadow-blue-100"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Client Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
              <h3 className="font-bold text-gray-800 text-lg">
                {editingClient ? 'Modifier le client' : 'Nouveau client'}
              </h3>
              <button onClick={handleCloseModal} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Nom du client *</label>
                <input
                  type="text"
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Email</label>
                <input
                  type="email"
                  value={formData.contactEmail || ''}
                  onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <div className="flex items-center gap-4 mb-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={!manualDriveLinkMode}
                      onChange={() => setManualDriveLinkMode(false)}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-700">Sélectionner un dossier</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={manualDriveLinkMode}
                      onChange={() => setManualDriveLinkMode(true)}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-700">Saisir une URL</span>
                  </label>
                </div>
                {manualDriveLinkMode ? (
                  <input
                    type="text"
                    value={formData.driveLink || ''}
                    onChange={(e) => setFormData({ ...formData, driveLink: e.target.value })}
                    placeholder="https://drive.google.com/..."
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                ) : (
                  <select
                    value={formData.driveLink || ''}
                    onChange={(e) => setFormData({ ...formData, driveLink: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="">Sélectionner un dossier</option>
                    {availableFolders.map(folder => (
                      <option key={folder.id} value={`https://drive.google.com/drive/folders/${folder.id}`}>
                        {folder.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-2">Pièces concernées</label>
                <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto p-3 border border-gray-200 rounded-lg bg-gray-50">
                  {parts.map(part => (
                    <label key={part.name} className="flex items-center gap-2 cursor-pointer hover:bg-gray-100 p-1 rounded">
                      <input
                        type="checkbox"
                        checked={(formData.affectedParts || []).includes(part.name)}
                        onChange={(e) => {
                          const current = formData.affectedParts || [];
                          if (e.target.checked) {
                            setFormData({ ...formData, affectedParts: [...current, part.name] });
                          } else {
                            setFormData({ ...formData, affectedParts: current.filter(p => p !== part.name) });
                          }
                        }}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700">{part.name}</span>
                    </label>
                  ))}
                  {parts.length === 0 && <p className="text-sm text-gray-400 col-span-2 italic">Aucune pièce définie</p>}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Niveau de service</label>
                <select
                  value={formData.serviceLevel || ServiceLevel.LEVEL_1}
                  onChange={(e) => setFormData({ ...formData, serviceLevel: e.target.value as ServiceLevel })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  {Object.values(ServiceLevel).map(level => (
                    <option key={level} value={level}>{level}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 bg-gray-50 flex gap-3 justify-end">
              <button
                onClick={handleCloseModal}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 font-medium transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleSaveClient}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors shadow-lg shadow-blue-100"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Organismes Réglementaires Modal */}
      {showBodiesModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
              <h3 className="font-bold text-gray-800 text-lg">
                {editingBody ? 'Modifier l\'organisme' : 'Nouvel organisme'}
              </h3>
              <button onClick={handleCloseBodiesModal} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Acronyme *</label>
                <input
                  type="text"
                  value={formDataBody.acronym || ''}
                  onChange={(e) => setFormDataBody({ ...formDataBody, acronym: e.target.value })}
                  placeholder="Ex: EASA, FAA, DGAC"
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Nom complet *</label>
                <input
                  type="text"
                  value={formDataBody.name || ''}
                  onChange={(e) => setFormDataBody({ ...formDataBody, name: e.target.value })}
                  placeholder="Ex: European Union Aviation Safety Agency"
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Lien du site</label>
                <input
                  type="url"
                  value={formDataBody.link || ''}
                  onChange={(e) => setFormDataBody({ ...formDataBody, link: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 bg-gray-50 flex gap-3 justify-end">
              <button
                onClick={handleCloseBodiesModal}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 font-medium transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleSaveBody}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors shadow-lg shadow-blue-100"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Liens à Surveiller Modal */}
      {showLinksModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
              <h3 className="font-bold text-gray-800 text-lg">
                {editingLink ? 'Modifier le lien' : 'Nouveau lien'}
              </h3>
              <button onClick={handleCloseLinksModal} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Titre du lien *</label>
                <input
                  type="text"
                  value={formDataLink.title || ''}
                  onChange={(e) => setFormDataLink({ ...formDataLink, title: e.target.value })}
                  placeholder="Ex: Titre du lien"
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Organisme réglementaire *</label>
                <select
                  value={formDataLink.regulatoryBody || ''}
                  onChange={(e) => setFormDataLink({ ...formDataLink, regulatoryBody: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="">Sélectionner un organisme</option>
                  {regulatoryBodies.map((body, idx) => (
                    <option key={idx} value={body.acronym}>
                      {body.acronym} - {body.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">URL à surveiller *</label>
                <input
                  type="url"
                  value={formDataLink.link || ''}
                  onChange={(e) => setFormDataLink({ ...formDataLink, link: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Description *</label>
                <textarea
                  value={formDataLink.description || ''}
                  onChange={(e) => setFormDataLink({ ...formDataLink, description: e.target.value })}
                  placeholder="Ex: Page des consignes de navigabilité..."
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                />
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 bg-gray-50 flex gap-3 justify-end">
              <button
                onClick={handleCloseLinksModal}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 font-medium transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleSaveLink}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors shadow-lg shadow-blue-100"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SourcesMonitor;
