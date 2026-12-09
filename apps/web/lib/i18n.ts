'use client';

import { useEffect, useState } from 'react';

export type Locale = 'fr' | 'en';

const STORAGE_KEY = 'sentinelle-locale-v1';
const EVENT_NAME = 'sentinelle:locale-changed';

const DICT: Record<Locale, Record<string, string>> = {
  fr: {
    'portal.kicker': 'SENTINEL QHSE · PORTAIL SÉCURISÉ',
    'portal.title': 'Connexion à votre espace',
    'portal.tab.workspace': 'Espace QHSE',
    'portal.tab.admin': 'Administration plateforme',
    'portal.step1': 'Identifiants',
    'portal.step2': 'Code 2FA',
    'portal.step3.workspace': 'Tableau QHSE',
    'portal.step3.admin': 'Console Admin',
    'portal.email': 'Adresse e-mail professionnelle',
    'portal.password': 'Mot de passe',
    'portal.signin': 'Se connecter',
    'portal.signinAdmin': 'Se connecter à l’Administration',
    'portal.sso': 'Connexion SSO / OIDC',
    'portal.forgot': 'Mot de passe oublié ?',
    'portal.demo.badge': 'Bac à sable instantané',
    'portal.demo.title': 'Explorer sans compte',
    'portal.demo.desc': 'Testez librement toutes les fonctionnalités dans votre navigateur, données locales réinitialisables.',
    'portal.demo.qhse': 'Démo Espace QHSE',
    'portal.demo.admin': 'Démo Administration Plateforme',
    'nav.overview': 'Vue d’ensemble',
    'nav.actions': 'Mes actions',
    'nav.admin': 'Administration plateforme',
    'nav.settings': 'Paramètres',
    'common.save': 'Enregistrer',
    'common.cancel': 'Annuler',
    'common.exportPdf': 'Exporter PDF',
    'common.exportExcel': 'Exporter Excel',
    'common.offline': 'Mode hors connexion',
    'common.online': 'Connecté',
    'common.syncNow': 'Synchroniser',
  },
  en: {
    'portal.kicker': 'SENTINEL QHSE · SECURE PORTAL',
    'portal.title': 'Sign in to your workspace',
    'portal.tab.workspace': 'QHSE Workspace',
    'portal.tab.admin': 'Platform Admin',
    'portal.step1': 'Credentials',
    'portal.step2': '2FA Code',
    'portal.step3.workspace': 'QHSE Dashboard',
    'portal.step3.admin': 'Admin Console',
    'portal.email': 'Work email address',
    'portal.password': 'Password',
    'portal.signin': 'Sign in',
    'portal.signinAdmin': 'Sign in to Platform Admin',
    'portal.sso': 'SSO / OIDC Sign in',
    'portal.forgot': 'Forgot password?',
    'portal.demo.badge': 'Instant Sandbox',
    'portal.demo.title': 'Explore without an account',
    'portal.demo.desc': 'Try every module freely in your browser with resettable local data.',
    'portal.demo.qhse': 'QHSE Workspace Demo',
    'portal.demo.admin': 'Platform Admin Demo',
    'nav.overview': 'Overview',
    'nav.actions': 'My actions',
    'nav.admin': 'Platform Administration',
    'nav.settings': 'Settings',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.exportPdf': 'Export PDF',
    'common.exportExcel': 'Export Excel',
    'common.offline': 'Offline mode',
    'common.online': 'Online',
    'common.syncNow': 'Sync now',
  },
};

export function readLocale(): Locale {
  if (typeof window === 'undefined') return 'fr';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === 'en' ? 'en' : 'fr';
  } catch {
    return 'fr';
  }
}

export function setStoredLocale(locale: Locale) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
    document.documentElement.lang = locale;
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: locale }));
  } catch {
    // ignore storage errors
  }
}

export function useLocale() {
  const [locale, setLocaleState] = useState<Locale>('fr');

  useEffect(() => {
    setLocaleState(readLocale());
    const handler = (event: Event) => {
      const next = (event as CustomEvent<Locale>).detail;
      if (next === 'fr' || next === 'en') setLocaleState(next);
    };
    window.addEventListener(EVENT_NAME, handler);
    return () => window.removeEventListener(EVENT_NAME, handler);
  }, []);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    setStoredLocale(next);
  };

  const t = (key: string, fallback?: string) => DICT[locale]?.[key] || DICT.fr[key] || fallback || key;

  return { locale, setLocale, t };
}
