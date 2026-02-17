
export enum ImpactLevel {
  LOW = 'Faible',
  MEDIUM = 'Moyen',
  HIGH = 'Élevé',
  CRITICAL = 'Critique'
}

export enum RegulationSource {
  EASA = 'EASA',
  FAA = 'FAA',
  DGAC = 'DGAC',
  OSAC = 'OSAC',
  ICAO = 'OACI',
  UK_CAA = 'UK CAA',
  TCCA = 'TCCA (Canada)',
  ANAC = 'ANAC (Brésil)',
  BCAA = 'BCAA (Bermudes)',
  GCAA = 'GCAA (EAU)',
  CCAC = 'CCAC (Chine)',
  OTHER = 'Autre'
}

export enum DocType {
  PDF = 'PDF',
  HTML = 'HTML',
  TEXT = 'Texte',
  FORM = 'Formulaire'
}

export enum ServiceLevel {
  LEVEL_1 = 'Niveau 1 : Info de base',
  LEVEL_2 = 'Niveau 2 : Veille Impact',
  LEVEL_3 = 'Niveau 3 : Conseils Exploitables'
}

// Fixed: Expanded LanguageCode to match all keys used in translations.ts
export type LanguageCode =
  | 'fr-FR' | 'fr-CA' | 'fr-BE' | 'fr-CH' | 'fr-LU' | 'fr-MC'
  | 'en-US' | 'en-GB' | 'en-CA' | 'en-AU' | 'en-NZ' | 'en-IE' | 'en-ZA';

export interface Client {
  id: string;
  name: string;
  serviceLevel: ServiceLevel;
  driveLink?: string;
  contactEmail: string;
  tags?: string[];
  reportFrequency: 'Hebdomadaire' | 'Mensuel' | 'Trimestriel' | 'Immédiat';
  reportFormat: 'PDF' | 'CSV' | 'Excel' | 'Texte';
  customSla?: number;
  status: 'Active' | 'Archived' | 'Deleted';
  deliverableInstructions?: string;
  assignedUserId?: string;
  lastContactDate?: string;
  affectedParts?: string[];
}

export interface AnalysisResult {
  summary: string;
  impactLevel: ImpactLevel;
  affectedDepartments: string[];
  requiredActions: string[];
  completedActions?: string[];
  deadline?: string;
  originalDeadline?: string;
  manualUpdateProposal?: string;
  impactDetailed?: string;
  actionAssignments?: Record<string, string>;
  actionNotes?: Record<string, string>;
  actionCompletionDates?: Record<string, string>;
  ownerId?: string;
  lastModified?: string;
}

export interface RegulationUpdate {
  id: string;
  reference?: string;
  title: string;
  source: RegulationSource;
  sourceName?: string;
  url?: string;
  date: string;
  type: DocType;
  contentSnippet: string;
  fullContent?: string;
  status: 'Nouveau' | 'Analysé' | 'Archivé';
  analysis?: AnalysisResult;
  tags?: string[];
  level3Advice?: string;
  complianceDocUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
  sources?: string[];
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  lastUpdate: string;
}

export interface ImpactNotification {
  id: string;
  regId: string;
  clientId?: string;
  regTitle: string;
  clientName?: string;
  impactLevel: ImpactLevel | 'System';
  message?: string;
  date: string;
  isRead: boolean;
  timestamp: number;
}

export interface BackupHistoryItem {
  id: string;
  timestamp: string;
  size: string;
  status: 'success' | 'failure';
  fileCount: number;
}

export type TriggerEvent = 'action_completed' | 'status_changed' | 'deadline_missed' | 'new_doc_scanned';

export type TriggerAction = 'notify_internal' | 'send_email_client' | 'escalate_impact' | 'auto_assign' | 'log_system';

export interface BackupConfig {
  enabled: boolean;
  frequency: 'realtime' | 'daily' | 'weekly';
  folderId: string;
  lastBackup: string | null;
  history?: BackupHistoryItem[];
}

export interface UserProfile {
  id: string;
  name: string;
  role: string;
  email: string;
  initials: string;
  status?: 'Active' | 'Archived';
  timezone?: string;
}

// Fixed: Added missing interfaces required by components
export interface SystemStatus {
  source: string;
  status: 'En ligne' | 'Scan en cours' | 'Erreur' | 'En attente';
  lastScan: string;
  itemsFound: number;
  errorMessage?: string;
  recommendedActions?: string[];
  debugLog?: string[];
}

export interface MonitoredSource {
  name: string;
  category: string;
  url: string;
  description: string;
  tags: string[];
}

export interface ApiConnector {
  id: string;
  name: string;
  status: 'connected' | 'error' | 'disconnected';
  lastSync?: string;
}

export interface ComplianceTrigger {
  id: string;
  name: string;
  event: TriggerEvent;
  action: TriggerAction;
  enabled: boolean;
}

export interface AutomationSuggestion {
  title: string;
  description: string;
  complexity: 'Basse' | 'Moyenne' | 'Haute';
  estimatedRoi: string;
}
