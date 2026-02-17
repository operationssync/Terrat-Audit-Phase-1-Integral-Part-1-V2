
import { LanguageCode } from "../types";

type TranslationKey = 
  | 'nav.dashboard'
  | 'nav.feed'
  | 'nav.compliance'
  | 'nav.clients'
  | 'nav.chat'
  | 'nav.sources'
  | 'nav.security'
  | 'nav.settings'
  | 'nav.notifications'
  | 'settings.title'
  | 'settings.subtitle'
  | 'settings.tab.general'
  | 'settings.tab.team'
  | 'settings.tab.notifications'
  | 'settings.tab.integrations'
  | 'settings.tab.audit'
  | 'settings.tab.automation'
  | 'settings.tab.about'
  | 'settings.section.profile'
  | 'settings.section.interface'
  | 'settings.lang.label'
  | 'settings.timezone.label'
  | 'settings.theme.label'
  | 'settings.save'
  | 'settings.saved';

// Base French Translation
const frFR: Record<TranslationKey, string> = {
  'nav.dashboard': 'Tableau de bord',
  'nav.feed': 'Veille Réglementaire',
  'nav.compliance': 'Suivi Conformité',
  'nav.clients': 'Portefeuille Clients',
  'nav.chat': 'Assistant Sentinelle',
  'nav.sources': 'Sources de Données',
  'nav.security': 'Sécurité & Conformité',
  'nav.settings': 'Paramètres',
  'nav.notifications': 'Notifications Impacts',
  'settings.title': 'Paramètres',
  'settings.subtitle': 'Configuration de l\'application',
  'settings.tab.general': 'Général & Profil',
  'settings.tab.team': 'Équipe (Admin)',
  'settings.tab.notifications': 'Notifications',
  'settings.tab.integrations': 'Intégrations API',
  'settings.tab.audit': 'Préférences Audit',
  'settings.tab.automation': 'Automatisation',
  'settings.tab.about': 'À Propos',
  'settings.section.profile': 'Profil Utilisateur',
  'settings.section.interface': 'Interface & Région',
  'settings.lang.label': 'Langue de l\'application',
  'settings.timezone.label': 'Fuseau Horaire',
  'settings.theme.label': 'Thème',
  'settings.save': 'Enregistrer les modifications',
  'settings.saved': 'Enregistré !'
};

// Canadian French Translation
const frCA: Record<TranslationKey, string> = {
  ...frFR,
  'nav.compliance': 'Suivi de la Conformité',
  'nav.clients': 'Dossiers Clients',
  'nav.security': 'Sécurité et Conformité',
  'settings.tab.general': 'Général et Profil',
  'settings.tab.notifications': 'Avis',
  'settings.tab.audit': 'Préférences d\'Audit',
  'settings.tab.automation': 'Déclencheurs',
  'settings.section.profile': 'Profil de l\'utilisateur',
  'settings.section.interface': 'Interface et Région',
  'settings.save': 'Sauvegarder les modifications',
  'settings.saved': 'Sauvegardé !'
};

// Base US English Translation
const enUS: Record<TranslationKey, string> = {
  'nav.dashboard': 'Dashboard',
  'nav.feed': 'Regulatory Watch',
  'nav.compliance': 'Compliance Tracker',
  'nav.clients': 'Client Portfolio',
  'nav.chat': 'Sentinel Assistant',
  'nav.sources': 'Data Sources',
  'nav.security': 'Security & Compliance',
  'nav.settings': 'Settings',
  'nav.notifications': 'Impact Alerts',
  'settings.title': 'Settings',
  'settings.subtitle': 'Application Configuration',
  'settings.tab.general': 'General & Profile',
  'settings.tab.team': 'Team (Admin)',
  'settings.tab.notifications': 'Notifications',
  'settings.tab.integrations': 'API Integrations',
  'settings.tab.audit': 'Audit Preferences',
  'settings.tab.automation': 'Automation',
  'settings.tab.about': 'About',
  'settings.section.profile': 'User Profile',
  'settings.section.interface': 'Interface & Region',
  'settings.lang.label': 'Application Language',
  'settings.timezone.label': 'Time Zone',
  'settings.theme.label': 'Theme',
  'settings.save': 'Save Changes',
  'settings.saved': 'Saved!'
};

// UK English Translation
const enGB: Record<TranslationKey, string> = {
  ...enUS,
  'nav.feed': 'Regulatory Monitoring',
};

const translations: Record<LanguageCode, Record<TranslationKey, string>> = {
  'fr-FR': frFR,
  'fr-CA': frCA,
  'fr-BE': frFR, 
  'fr-CH': frFR, 
  'fr-LU': frFR, 
  'fr-MC': frFR, 
  'en-US': enUS,
  'en-GB': enGB,
  'en-CA': enUS, 
  'en-AU': enGB, 
  'en-NZ': enGB, 
  'en-IE': enGB, 
  'en-ZA': enGB  
};

export const t = (key: TranslationKey, lang: LanguageCode = 'fr-FR'): string => {
  return translations[lang][key] || translations['fr-FR'][key] || key;
};
