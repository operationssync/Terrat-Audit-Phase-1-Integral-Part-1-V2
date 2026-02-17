
import { RegulationUpdate, RegulationSource, DocType, ImpactLevel, SystemStatus, MonitoredSource, Client, ServiceLevel, UserProfile } from './types';

export const APP_LAST_UPDATE = new Date().toLocaleDateString('fr-FR', { year: 'numeric', month: 'long', day: 'numeric' });

export const INTERNAL_ARCHIVE_DRIVE_LINK = "https://drive.google.com/drive/folders/archive-interne-terrat-audit";

export const MOCK_USERS: UserProfile[] = [
  { id: '1', name: 'Yann Terrat', role: 'Resp. Conformité', email: 'yann.terrat@terrat-audit.com', initials: 'YT', status: 'Active', timezone: 'Europe/Paris' },
  { id: '2', name: 'Sophie Martin', role: 'Responsable Qualité', email: 's.martin@terrat-audit.com', initials: 'SM', status: 'Active', timezone: 'Europe/Paris' },
  { id: '3', name: 'Thomas Dubois', role: 'Technicien Audit', email: 't.dubois@terrat-audit.com', initials: 'TD', status: 'Active', timezone: 'Europe/Paris' },
  { id: '4', name: 'Admin Système', role: 'Administrateur', email: 'admin@terrat-audit.com', initials: 'AS', status: 'Active', timezone: 'UTC' },
];

export const TIMEZONES = [
  { value: 'UTC', label: 'Temps Universel Coordonné (UTC)' },
  { value: 'Europe/Paris', label: 'Europe/Paris (CET/CEST)' },
  { value: 'Europe/London', label: 'Europe/Londres (GMT/BST)' },
  { value: 'America/New_York', label: 'États-Unis/Est (EST/EDT)' },
];

export const SYSTEM_STATUSES: SystemStatus[] = [
  { 
    source: 'API EASA', 
    status: 'En ligne', 
    lastScan: '21/02/2025 10:00', 
    itemsFound: 124 
  },
  { 
    source: 'Portail FAA', 
    status: 'En ligne', 
    lastScan: '21/02/2025 09:45', 
    itemsFound: 82 
  },
  { 
    source: 'Flash DGAC', 
    status: 'Scan en cours', 
    lastScan: '21/02/2025 11:15', 
    itemsFound: 45 
  },
  { 
    source: 'UK CAA', 
    status: 'Erreur', 
    lastScan: '20/02/2025 18:30', 
    itemsFound: 0, 
    errorMessage: '403 Interdit : Accès refusé par le pare-feu.',
    recommendedActions: ['Vérifier les identifiants API.', 'Tester l\'accès manuel.'],
    debugLog: ['[18:30] Initialisation...', '[18:30] Tentative GET...', '[18:31] ERREUR: Code 403']
  }
];

export const MOCK_REGULATIONS: RegulationUpdate[] = [
  {
    id: 'easa-2025-01',
    reference: 'Décision ED 2025/001/R',
    title: 'AMC et GM vers Part-IS (Sécurité de l\'Information)',
    source: RegulationSource.EASA,
    date: '20/01/2025',
    type: DocType.PDF,
    status: 'Analysé',
    contentSnippet: 'Introduction de nouveaux moyens acceptables de conformité pour les systèmes de gestion de la sécurité de l\'information...',
    tags: ['PART IS', 'Information Security', 'PART 145', 'PART CAMO'],
    analysis: {
      summary: 'Nouvelle exigence sur la sécurité de l\'information (Part-IS) impactant les organismes de maintenance.',
      impactLevel: ImpactLevel.HIGH,
      affectedDepartments: ['Qualité', 'Informatique', 'SGS'],
      requiredActions: ['Revue de la politique SI', 'Mise à jour du MOE', 'Formation du personnel'],
      completedActions: ['Revue de la politique SI'],
      deadline: '01/06/2025',
      originalDeadline: '01/06/2025'
    }
  },
  {
      id: 'osac-2025-05',
      reference: 'BI 2025-05',
      title: 'Modalités de surveillance OSAC pour 2025',
      source: RegulationSource.OSAC,
      date: '15/02/2025',
      type: DocType.PDF,
      status: 'Nouveau',
      contentSnippet: 'Ce bulletin précise les points d\'attention de l\'OSAC pour les audits 2025, notamment sur les facteurs humains.',
      tags: ['PART 145', 'PART 147', 'Facteurs Humains']
  }
];

export const MOCK_CLIENTS: Client[] = [
  { 
    id: 'c1', 
    name: 'AERO BORESCOPE & CO - AB&C', 
    serviceLevel: ServiceLevel.LEVEL_3, 
    contactEmail: 'tech@aeroborescope.com',
    driveLink: 'https://drive.google.com/drive/folders/example1',
    tags: ['PART 145', 'PART M', 'PART IS', 'SÉCURITÉ'],
    reportFrequency: 'Immédiat',
    reportFormat: 'PDF',
    status: 'Active',
    assignedUserId: '1',
    lastContactDate: '18/02/2025'
  }
];

export const OFFICIAL_SOURCES: MonitoredSource[] = [
  { name: 'OSAC Bulletins', category: 'OSAC', url: 'https://documentation.osac.aero/bulletins', description: 'Bulletins d’information France', tags: ['PART 145', 'PART CAMO'] },
  { name: 'EASA Basic Regulation', category: 'EASA', url: 'https://www.easa.europa.eu/en/regulations/basic-regulation', description: 'Textes réglementaires UE', tags: ['ALL'] },
  { name: 'FAA AD', category: 'FAA', url: 'https://drs.faa.gov/reports/ad-biweekly', description: 'Consignes de navigabilité USA', tags: ['FAR 145'] },
];
