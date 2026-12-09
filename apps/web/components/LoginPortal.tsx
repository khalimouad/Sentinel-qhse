'use client';

import { useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FlaskConical,
  Globe,
  KeyRound,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useLocale } from '../lib/i18n';
import { BulletList, StepStrip } from './ui/ReadableGuide';

type PortalTarget = 'workspace' | 'admin';
type Stage = 'password' | 'code';

export default function LoginPortal({
  initialTarget = 'workspace',
  statusHint,
  onRetry,
}: {
  initialTarget?: PortalTarget;
  statusHint?: string;
  onRetry?: () => void;
}) {
  const { locale, setLocale, t } = useLocale();
  const client = useRef<SupabaseClient | null>(null);
  const [target, setTarget] = useState<PortalTarget>(initialTarget);
  const [stage, setStage] = useState<Stage>('password');
  const [factor, setFactor] = useState('');
  const [qr, setQr] = useState('');
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if (!url || !key) {
        throw new Error(
          'Connexion directe non configurée sur cet environnement. Utilisez le bouton SSO ou ouvrez le mode Démonstration ci-dessous.',
        );
      }
      const provider = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      client.current = provider;
      const data = new FormData(event.currentTarget);
      const { error: signError } = await provider.auth.signInWithPassword({
        email: String(data.get('email') || '').trim(),
        password: String(data.get('password') || ''),
      });
      if (signError) throw new Error('Adresse ou mot de passe incorrect, ou compte indisponible.');
      const { data: factors, error: listError } = await provider.auth.mfa.listFactors();
      if (listError) throw new Error('Impossible de vérifier votre second facteur.');
      const existing = factors.totp.find((item) => item.status === 'verified');
      if (existing) {
        setFactor(existing.id);
        setQr('');
        setSecret('');
      } else {
        const { data: created, error: enrollError } = await provider.auth.mfa.enroll({
          factorType: 'totp',
          friendlyName: 'Sentinel',
        });
        if (enrollError || !created) {
          throw new Error('Impossible de configurer le second facteur. Contactez votre administrateur.');
        }
        setFactor(created.id);
        setQr(created.totp.qr_code);
        setSecret(created.totp.secret);
      }
      setStage('code');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion indisponible.');
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client.current || busy) return;
    setBusy(true);
    setError('');
    try {
      const code = String(new FormData(event.currentTarget).get('code') || '').trim();
      if (!/^\d{6}$/.test(code)) throw new Error('Saisissez le code à six chiffres.');
      const { data, error: verificationError } = await client.current.auth.mfa.challengeAndVerify({
        factorId: factor,
        code,
      });
      if (verificationError || !data?.access_token) {
        throw new Error('Code invalide ou expiré. Réessayez.');
      }
      const response = await fetch('/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: data.access_token }),
        cache: 'no-store',
      });
      if (!response.ok) {
        throw new Error('La session ne peut pas être créée. Contactez votre administrateur.');
      }
      window.location.assign(target === 'admin' ? '/admin' : '/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Vérification impossible.');
    } finally {
      setBusy(false);
    }
  }

  function restart() {
    client.current = null;
    setStage('password');
    setFactor('');
    setQr('');
    setSecret('');
    setError('');
  }

  const ssoHref = target === 'admin' ? '/auth/login?returnTo=admin' : '/auth/login';

  return (
    <main className="login-portal-shell">
      <div className="login-portal-grid">
        {/* Left: Brand + Sign-in card */}
        <section className="panel login-portal-card" aria-labelledby="login-portal-title">
          <div className="login-portal-brand" style={{ justifyContent: 'space-between', width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span className="login-portal-logo" aria-hidden="true">
                <ShieldCheck size={22} />
              </span>
              <div>
                <span className="section-kicker">{t('portal.kicker')}</span>
                <h1 id="login-portal-title">{t('portal.title')}</h1>
              </div>
            </div>
            <button
              type="button"
              className="button button-outline"
              onClick={() => setLocale(locale === 'fr' ? 'en' : 'fr')}
              aria-label="Changer de langue"
              style={{ padding: '6px 11px', fontSize: '12px', gap: '6px' }}
            >
              <Globe size={14} aria-hidden="true" />
              <span>{locale.toUpperCase()}</span>
            </button>
          </div>

          <div className="odoo-settings-tabs login-mode-tabs" role="tablist" aria-label="Espace cible">
            <button
              type="button"
              role="tab"
              aria-selected={target === 'workspace'}
              className={`odoo-tab-btn ${target === 'workspace' ? 'is-active' : ''}`}
              onClick={() => setTarget('workspace')}
            >
              <ShieldCheck size={16} aria-hidden="true" />
              <span>{t('portal.tab.workspace')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={target === 'admin'}
              className={`odoo-tab-btn ${target === 'admin' ? 'is-active' : ''}`}
              onClick={() => setTarget('admin')}
            >
              <Building2 size={16} aria-hidden="true" />
              <span>{t('portal.tab.admin')}</span>
            </button>
          </div>

          <StepStrip
            ariaLabel="Étapes de connexion"
            steps={[
              {
                label: t('portal.step1'),
                detail: target === 'admin' ? 'Compte admin plateforme' : 'Compte organisation',
                active: stage === 'password',
                done: stage === 'code',
              },
              {
                label: t('portal.step2'),
                detail: 'Vérification 6 chiffres',
                active: stage === 'code',
              },
              {
                label: target === 'admin' ? t('portal.step3.admin') : t('portal.step3.workspace'),
                detail: 'Accès sécurisé',
              },
            ]}
          />

          {error && (
            <p className="document-error" role="alert">
              {error}
            </p>
          )}

          {stage === 'password' ? (
            <form className="audit-plan-form" onSubmit={(e) => void login(e)}>
              <fieldset disabled={busy}>
                <label className="field-label">
                  Adresse e-mail professionnelle
                  <input
                    className="field-input"
                    name="email"
                    type="email"
                    autoComplete="username"
                    placeholder="prenom.nom@entreprise.com"
                    required
                    maxLength={254}
                  />
                </label>
                <label className="field-label">
                  Mot de passe
                  <input
                    className="field-input"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••••••"
                    required
                    maxLength={1024}
                  />
                </label>

                <div className="login-portal-actions">
                  <button className="button button-primary" type="submit">
                    <KeyRound size={16} aria-hidden="true" />
                    {target === 'admin' ? 'Se connecter à l’Administration' : 'Se connecter'}
                  </button>
                  <a className="button button-outline" href={ssoHref}>
                    <LockKeyhole size={15} aria-hidden="true" />
                    Connexion SSO / OIDC
                  </a>
                </div>

                <div className="login-portal-links">
                  <a href="/auth/recovery">Mot de passe oublié ?</a>
                  {!supabaseConfigured && (
                    <span className="login-env-hint">
                      Mode aperçu sans serveur d’identité — utilisez la Démo interactive ci-contre.
                    </span>
                  )}
                </div>
              </fieldset>
            </form>
          ) : (
            <form className="audit-plan-form" onSubmit={(e) => void verify(e)}>
              <fieldset disabled={busy}>
                <h2>Vérification en deux étapes</h2>
                {qr && (
                  <div className="login-qr-box">
                    <p>Scannez ce code QR dans votre application d’authentification, puis saisissez le code :</p>
                    <img src={qr} width={180} height={180} alt="Code QR 2FA" />
                    <details>
                      <summary>Impossible de scanner ?</summary>
                      <p>
                        Clé manuelle : <code>{secret}</code>
                      </p>
                    </details>
                  </div>
                )}
                <label className="field-label">
                  Code à six chiffres
                  <input
                    className="field-input"
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    placeholder="000000"
                    required
                    maxLength={6}
                  />
                </label>
                <div className="document-commands">
                  <button className="button button-primary" type="submit">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    Vérifier et ouvrir
                  </button>
                  <button className="button button-outline" type="button" onClick={restart}>
                    Recommencer
                  </button>
                </div>
              </fieldset>
            </form>
          )}
        </section>

        {/* Right: Interactive Demo + Platform Admin shortcuts */}
        <aside className="panel login-portal-demo" aria-labelledby="login-demo-title">
          <div className="login-demo-header">
            <span className="login-demo-badge">
              <Sparkles size={14} aria-hidden="true" />
              Bac à sable instantané
            </span>
            <h2 id="login-demo-title">Explorer sans compte</h2>
            <p>Testez librement toutes les fonctionnalités dans votre navigateur, données locales réinitialisables.</p>
          </div>

          <div className="login-demo-cards">
            <a className="login-demo-tile is-primary" href="/demo">
              <span className="login-demo-tile-icon">
                <FlaskConical size={20} aria-hidden="true" />
              </span>
              <div className="login-demo-tile-body">
                <strong>Démo Espace QHSE</strong>
                <span>ISO 9001, 45001, 14001, 22000 HACCP &amp; Paramètres Odoo</span>
              </div>
              <ArrowRight size={18} aria-hidden="true" />
            </a>

            <a className="login-demo-tile" href="/demo/admin">
              <span className="login-demo-tile-icon is-admin">
                <Building2 size={20} aria-hidden="true" />
              </span>
              <div className="login-demo-tile-body">
                <strong>Démo Administration Plateforme</strong>
                <span>Entreprises, sites, comptes utilisateurs, rôles &amp; historique</span>
              </div>
              <ArrowRight size={18} aria-hidden="true" />
            </a>
          </div>

          <BulletList
            compact
            items={[
              {
                icon: <ShieldCheck size={15} />,
                title: 'Espace QHSE',
                text: 'Actions, incidents, audits, documents, sécurité alimentaire, SST et environnement.',
              },
              {
                icon: <UserCheck size={15} />,
                title: 'Administration',
                text: 'Gestion centralisée des organisations, sites, habilitations et journaux d’audit.',
              },
              {
                icon: <LockKeyhole size={15} />,
                title: 'Cloisonnement strict',
                text: 'Séparation complète entre données opérationnelles QHSE et console plateforme.',
              },
            ]}
          />

          {onRetry && (
            <div className="login-portal-footer">
              {statusHint && <small>{statusHint}</small>}
              <button type="button" className="button button-outline" onClick={onRetry}>
                <RefreshCw size={14} aria-hidden="true" />
                Vérifier la connexion serveur
              </button>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
