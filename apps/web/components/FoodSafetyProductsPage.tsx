'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Box,
  Boxes,
  Clock,
  FlaskConical,
  History,
  Package,
  Plus,
  ShieldAlert,
  Target,
  Thermometer,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  Actor,
  FoodSafetyProduct,
  FoodSafetyProductList,
  FoodSafetyTeamEvent,
  FoodSafetyTeamMember,
  WorkspaceContext,
} from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import { useModuleFields } from '../lib/module-fields';
import BottomDrawer from './ui/BottomDrawer';
import RelationField from './ui/RelationField';
import StatusBadge from './ui/StatusBadge';
import FoodSafetyHazardsPanel from './FoodSafetyHazardsPanel';
import FoodSafetyLotsPanel from './FoodSafetyLotsPanel';
import FoodSafetyAssurancePanel from './FoodSafetyAssurancePanel';

type FoodSafetyTab = 'products' | 'hazards' | 'lots' | 'assurance';

export default function FoodSafetyProductsPage({
  context,
  siteName,
  initialProductId,
  initialHazardId,
  onInitialProductOpened,
  onInitialHazardOpened,
  initialLabPlanId,
  initialLabResultId,
  initialPrerequisiteRecordId,
  onInitialLabOpened,
  onInitialPrerequisiteOpened,
}: {
  context: WorkspaceContext;
  siteName: string;
  initialProductId?: string;
  initialHazardId?: string;
  onInitialProductOpened?: () => void;
  onInitialHazardOpened?: () => void;
  initialLabPlanId?: string;
  initialLabResultId?: string;
  initialPrerequisiteRecordId?: string;
  onInitialLabOpened?: () => void;
  onInitialPrerequisiteOpened?: () => void;
}) {
  const [activeTab, setActiveTab] = useState<FoodSafetyTab>(() => {
    if (initialLabPlanId || initialPrerequisiteRecordId) return 'assurance';
    if (initialHazardId) return 'hazards';
    return 'products';
  });
  const [siteId, setSiteId] = useState(
    context.sites.find((site) => site.name === siteName)?.id || context.sites[0]?.id || '',
  );
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<FoodSafetyProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<FoodSafetyProduct | null>(null);
  const [history, setHistory] = useState<FoodSafetyProduct[]>([]);
  const [form, setForm] = useState(false);
  const [revisionOf, setRevisionOf] = useState<FoodSafetyProduct | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [teamMembers, setTeamMembers] = useState<FoodSafetyTeamMember[]>([]);
  const [eligibleMembers, setEligibleMembers] = useState<Actor[]>([]);
  const [teamForm, setTeamForm] = useState(false);
  const [editingTeam, setEditingTeam] = useState<FoodSafetyTeamMember | null>(null);
  const [teamBusy, setTeamBusy] = useState(false);
  const [teamHistory, setTeamHistory] = useState<FoodSafetyTeamEvent[]>([]);
  const [historyFor, setHistoryFor] = useState('');

  const tenant = context.tenant.id;
  const owners = context.documentReviewers[siteId] || [];
  const { getField } = useModuleFields(tenant);

  const roleOptions = getField('haccp_roles')?.options || [];
  const teamRoleLabel: Record<string, string> = {
    team_lead:
      roleOptions.find((o) => o.code === 'team_lead')?.label || 'Responsable de l’équipe',
    team_member: roleOptions.find((o) => o.code === 'team_member')?.label || 'Membre',
    technical_expert:
      roleOptions.find((o) => o.code === 'technical_expert')?.label || 'Expert technique',
    alternate: roleOptions.find((o) => o.code === 'alternate')?.label || 'Suppléant',
  };

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!siteId) {
        setItems([]);
        setTotal(0);
        return;
      }
      const params = new URLSearchParams({
        siteId,
        search,
        limit: '25',
        offset: String(page * 25),
      });
      const result = await api<FoodSafetyProductList>(`food-safety/products?${params}`, tenant, {
        signal,
      });
      if (!signal?.aborted) {
        setItems(result.items);
        setTotal(result.total);
      }
    },
    [page, search, siteId, tenant],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal).catch((reason) => {
      if (!controller.signal.aborted)
        setError(reason instanceof Error ? reason.message : 'Impossible de charger les produits.');
    });
    return () => controller.abort();
  }, [load]);

  const loadTeam = useCallback(
    async (signal?: AbortSignal) => {
      if (!siteId) {
        setTeamMembers([]);
        setEligibleMembers([]);
        return;
      }
      const suffix = `siteId=${encodeURIComponent(siteId)}`;
      const [members, eligible] = await Promise.all([
        api<FoodSafetyTeamMember[]>(`food-safety/team?${suffix}`, tenant, { signal }),
        api<Actor[]>(`food-safety/team/eligible?${suffix}`, tenant, { signal }),
      ]);
      if (!signal?.aborted) {
        setTeamMembers(members);
        setEligibleMembers(eligible);
      }
    },
    [siteId, tenant],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadTeam(controller.signal).catch((reason) => {
      if (!controller.signal.aborted)
        setError(reason instanceof Error ? reason.message : 'Impossible de charger l’équipe.');
    });
    return () => controller.abort();
  }, [loadTeam]);

  useEffect(() => {
    setSiteId(
      context.sites.find((site) => site.name === siteName)?.id || context.sites[0]?.id || '',
    );
    setPage(0);
    setSelected(null);
    setHistory([]);
    setHistoryFor('');
    setTeamHistory([]);
    setTeamForm(false);
    setEditingTeam(null);
  }, [context.sites, siteName]);

  useEffect(() => {
    if (!initialProductId) return;
    let cancelled = false;
    void (async () => {
      try {
        const product = await api<FoodSafetyProduct>(
          `food-safety/products/${initialProductId}`,
          tenant,
        );
        const versions = await api<FoodSafetyProduct[]>(
          `food-safety/products/${initialProductId}/history`,
          tenant,
        );
        if (cancelled) return;
        setError('');
        setSelected(product);
        setHistory(versions);
        onInitialProductOpened?.();
      } catch (reason) {
        if (!cancelled)
          setError(
            reason instanceof Error
              ? reason.message
              : 'Impossible d’ouvrir la fiche liée à l’alerte.',
          );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialProductId, tenant, siteId]);

  async function open(product: FoodSafetyProduct) {
    setSelected(product);
    setHistory([]);
    setError('');
    try {
      setHistory(
        await api<FoodSafetyProduct[]>(`food-safety/products/${product.id}/history`, tenant),
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de charger l’historique.');
    }
  }

  function startRevision(product: FoodSafetyProduct) {
    setRevisionOf(product);
    setForm(true);
    setNotice(
      'Une nouvelle révision sera ajoutée à l’historique sans modifier la version précédente.',
    );
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const steps = String(formData.get('processSteps') || '')
      .split('\n')
      .map((value) => value.trim())
      .filter(Boolean);
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const product = await api<FoodSafetyProduct>('food-safety/products', tenant, {
        method: 'POST',
        body: JSON.stringify({
          siteId,
          code: String(formData.get('code') || ''),
          name: String(formData.get('name') || ''),
          description: String(formData.get('description') || ''),
          intendedUse: String(formData.get('intendedUse') || ''),
          targetConsumers: String(formData.get('targetConsumers') || ''),
          allergens: String(formData.get('allergens') || ''),
          packaging: String(formData.get('packaging') || ''),
          storageConditions: String(formData.get('storageConditions') || ''),
          shelfLifeDays: formData.get('shelfLifeDays')
            ? Number(formData.get('shelfLifeDays'))
            : undefined,
          processSteps: steps,
          ownerId: String(formData.get('ownerId') || ''),
          ...(revisionOf ? { supersedesId: revisionOf.id } : {}),
        }),
      });
      setForm(false);
      setRevisionOf(null);
      setNotice('Fiche produit enregistrée.');
      setPage(0);
      setSelected(product);
      await load();
      await open(product);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’enregistrer la fiche.');
    } finally {
      setBusy(false);
    }
  }

  async function saveTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setTeamBusy(true);
    setError('');
    setNotice('');
    try {
      const details = {
        role: String(data.get('role') || 'team_member'),
        expertise: String(data.get('expertise') || ''),
        responsibilities: String(data.get('responsibilities') || ''),
      };
      const body = editingTeam
        ? {
            ...details,
            expectedVersion: editingTeam.version,
            status: String(data.get('status') || 'active'),
            changeReason: String(data.get('changeReason') || ''),
          }
        : { ...details, siteId, memberId: String(data.get('memberId') || '') };
      const saved = editingTeam
        ? await api<FoodSafetyTeamMember>(`food-safety/team/${editingTeam.id}`, tenant, {
            method: 'PATCH',
            body: JSON.stringify(body),
          })
        : await api<FoodSafetyTeamMember>('food-safety/team', tenant, {
            method: 'POST',
            body: JSON.stringify(body),
          });
      setTeamMembers((current) =>
        editingTeam
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [saved, ...current],
      );
      setTeamForm(false);
      setEditingTeam(null);
      setNotice('Composition de l’équipe enregistrée.');
      await loadTeam();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’enregistrer le membre.');
    } finally {
      setTeamBusy(false);
    }
  }

  async function showTeamHistory(member: FoodSafetyTeamMember) {
    setError('');
    try {
      setTeamHistory(
        await api<FoodSafetyTeamEvent[]>(`food-safety/team/${member.id}/history`, tenant),
      );
      setHistoryFor(member.id);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Impossible de charger l’historique de l’équipe.',
      );
    }
  }

  const formKey = revisionOf?.id || 'new';
  const availableMembers = eligibleMembers.filter(
    (person) => !teamMembers.some((member) => member.memberId === person.id),
  );
  const activeProduct = selected || items[0] || null;
  const activeTeamCount = teamMembers.filter((member) => member.status === 'active').length;

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <div className="eyebrow">SÉCURITÉ ALIMENTAIRE · ISO 22000 / HACCP</div>
          <h1>Sécurité alimentaire</h1>
          <p>
            Produits, équipe HACCP, analyse des dangers CCP/PRPo, traçabilité des lots, rappels et
            programmes prérequis.
          </p>
        </div>
        {context.canWrite && (
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              setRevisionOf(null);
              setForm(true);
            }}
          >
            <Plus size={16} />
            Décrire un produit
          </button>
        )}
      </div>

      {/* One UI horizontal pill sub-tabs */}
      <nav className="sub-tabs-bar" role="tablist" aria-label="Sections Sécurité alimentaire">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'products'}
          className={`sub-tab-pill ${activeTab === 'products' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('products')}
        >
          <Package size={15} />
          <span>Produits & Équipe</span>
          <small>{total}</small>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'hazards'}
          className={`sub-tab-pill ${activeTab === 'hazards' ? 'is-active' : ''}`}
          onClick={() => {
            if (!selected && items[0]) setSelected(items[0]);
            setActiveTab('hazards');
          }}
        >
          <ShieldAlert size={15} />
          <span>Dangers HACCP</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'lots'}
          className={`sub-tab-pill ${activeTab === 'lots' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('lots')}
        >
          <Boxes size={15} />
          <span>Lots & Rappels</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'assurance'}
          className={`sub-tab-pill ${activeTab === 'assurance' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('assurance')}
        >
          <FlaskConical size={15} />
          <span>Labo & PRP</span>
        </button>
      </nav>

      {error && (
        <p role="alert" className="document-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="workspace-banner">
          {notice}
        </p>
      )}

      <div className="field-pair">
        <label className="field-label">
          Site
          <select
            className="field-input"
            value={siteId}
            onChange={(event) => {
              setSiteId(event.target.value);
              setPage(0);
              setSelected(null);
              setHistory([]);
              setHistoryFor('');
              setTeamHistory([]);
              setTeamForm(false);
              setEditingTeam(null);
            }}
          >
            {context.sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </label>
        {activeTab === 'products' && (
          <label className="field-label">
            Rechercher un produit
            <input
              className="field-input"
              type="search"
              maxLength={200}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
              placeholder="Code, nom, usage ou consommateurs"
            />
          </label>
        )}
      </div>

      {/* Product Create / Revise Drawer */}
      <BottomDrawer
        open={form}
        title={revisionOf ? `Nouvelle révision · ${revisionOf.code}` : 'Nouvelle fiche produit'}
        subtitle="Renseignez la composition, les allergènes (Many2many) et les étapes de fabrication (One2many)."
        kicker="SÉCURITÉ ALIMENTAIRE · ALIM-01"
        icon={<Package size={18} />}
        busy={busy}
        onClose={() => {
          setForm(false);
          setRevisionOf(null);
        }}
      >
        <form key={formKey} onSubmit={(event) => void save(event)}>
          <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 12 }}>
            <div className="field-pair">
              <label className="field-label">
                Code produit
                <input
                  name="code"
                  required
                  maxLength={80}
                  pattern="[A-Za-z0-9][A-Za-z0-9._/-]*"
                  defaultValue={revisionOf?.code || ''}
                  readOnly={Boolean(revisionOf)}
                  placeholder="Ex. PRD-ALIM-02"
                />
              </label>
              <label className="field-label">
                Nom du produit
                <input
                  name="name"
                  required
                  maxLength={300}
                  defaultValue={revisionOf?.name || ''}
                />
              </label>
            </div>
            <label className="field-label">
              Description, composition et caractéristiques
              <textarea
                name="description"
                maxLength={4000}
                rows={2}
                defaultValue={revisionOf?.description || ''}
              />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Utilisation prévue
                <input
                  name="intendedUse"
                  required
                  maxLength={2000}
                  defaultValue={revisionOf?.intendedUse || ''}
                  placeholder="Ex. prêt à consommer après décongélation"
                />
              </label>
              <label className="field-label">
                Consommateurs visés
                <input
                  name="targetConsumers"
                  required
                  maxLength={1000}
                  defaultValue={revisionOf?.targetConsumers || ''}
                />
              </label>
            </div>

            <RelationField
              tenantId={tenant}
              fieldKey="allergens"
              name="allergens"
              label="Allergènes déclarés ou traces"
              relationType="many2many"
              defaultValue={revisionOf?.allergens || ''}
              placeholder="Ajouter un allergène…"
              helperText="Modifiable dans Paramètres → Modules & Champs."
            />

            <div className="field-pair">
              <label className="field-label">
                Emballage / conditionnement
                <input
                  name="packaging"
                  maxLength={1000}
                  defaultValue={revisionOf?.packaging || ''}
                />
              </label>
              <label className="field-label">
                Durée de conservation (jours)
                <input
                  name="shelfLifeDays"
                  type="number"
                  min="1"
                  max="36500"
                  defaultValue={revisionOf?.shelfLifeDays || ''}
                />
              </label>
            </div>

            <label className="field-label">
              Conditions de stockage
              <input
                name="storageConditions"
                required
                maxLength={1000}
                defaultValue={revisionOf?.storageConditions || ''}
              />
            </label>

            <RelationField
              tenantId={tenant}
              fieldKey="default_process_steps"
              name="processSteps"
              label="Étapes du diagramme de fabrication"
              relationType="one2many"
              required
              defaultValue={revisionOf ? revisionOf.processSteps.join('\n') : ''}
              helperText="Ajoutez, ordonnez ou supprimez les étapes du flux de fabrication."
            />

            <label className="field-label">
              Responsable du dossier
              <select
                name="ownerId"
                required
                defaultValue={
                  revisionOf && owners.some((member) => member.id === revisionOf.ownerId)
                    ? revisionOf.ownerId
                    : owners[0]?.id || ''
                }
              >
                {owners.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="document-commands">
              <button
                className="button button-primary"
                disabled={!context.canWrite || !owners.length}
              >
                {revisionOf ? 'Enregistrer la révision' : 'Enregistrer le produit'}
              </button>
              <button
                type="button"
                className="button button-outline"
                onClick={() => {
                  setForm(false);
                  setRevisionOf(null);
                }}
              >
                Annuler
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      {/* Team Member Add / Edit Drawer */}
      <BottomDrawer
        open={teamForm}
        title={editingTeam ? `Modifier ${editingTeam.memberName}` : 'Nouveau membre HACCP'}
        subtitle="Définissez le rôle, l’expertise et les responsabilités au sein de l’équipe."
        kicker="ÉQUIPE HACCP · ALIM-01"
        icon={<Users size={18} />}
        busy={teamBusy}
        onClose={() => {
          setTeamForm(false);
          setEditingTeam(null);
        }}
      >
        <form
          key={editingTeam?.id || 'new-team-member'}
          onSubmit={(event) => void saveTeam(event)}
        >
          <fieldset disabled={teamBusy} style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 12 }}>
            {!editingTeam && (
              <label className="field-label">
                Personne habilitée sur le site
                <select name="memberId" required defaultValue="">
                  <option value="" disabled>
                    Choisir une personne
                  </option>
                  {availableMembers.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
                {!availableMembers.length && (
                  <small>Aucune autre personne n’a accès à ce site.</small>
                )}
              </label>
            )}
            <div className="field-pair">
              <RelationField
                tenantId={tenant}
                fieldKey="haccp_roles"
                name="role"
                label="Rôle HACCP"
                relationType="many2one"
                required
                allowQuickAdd={false}
                defaultValue={editingTeam?.role || 'team_member'}
              />
              {editingTeam && (
                <label className="field-label">
                  Statut
                  <select name="status" defaultValue={editingTeam.status}>
                    <option value="active">Actif</option>
                    <option value="inactive">Inactif</option>
                  </select>
                </label>
              )}
            </div>
            <label className="field-label">
              Compétences / expertise
              <textarea
                name="expertise"
                maxLength={2000}
                rows={2}
                defaultValue={editingTeam?.expertise || ''}
              />
            </label>
            <label className="field-label">
              Responsabilités dans l’équipe
              <textarea
                name="responsibilities"
                required
                maxLength={2000}
                rows={3}
                defaultValue={editingTeam?.responsibilities || ''}
              />
            </label>
            {editingTeam && (
              <label className="field-label">
                Motif de la modification
                <textarea name="changeReason" required minLength={1} maxLength={2000} rows={2} />
              </label>
            )}
            <div className="document-commands">
              <button
                className="button button-primary"
                disabled={!context.canWrite || (!editingTeam && !availableMembers.length)}
              >
                {editingTeam ? 'Enregistrer la modification' : 'Ajouter à l’équipe'}
              </button>
              <button
                type="button"
                className="button button-outline"
                onClick={() => {
                  setTeamForm(false);
                  setEditingTeam(null);
                }}
              >
                Annuler
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      {/* TAB 1: PRODUITS & ÉQUIPE */}
      {activeTab === 'products' && (
        <>
          <section className="panel">
            <div className="module-header">
              <h2>Produits du site · {total}</h2>
            </div>
            {items.length ? (
              <div className="table-scroll">
                <table className="responsive-register" role="table">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th role="columnheader">Code / produit</th>
                      <th role="columnheader">Usage prévu</th>
                      <th role="columnheader">Révision</th>
                      <th role="columnheader">Responsable</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {items.map((product) => (
                      <tr role="row" key={product.id}>
                        <td role="cell" data-label="Code / produit">
                          <button
                            type="button"
                            className="button button-outline"
                            onClick={() => void open(product)}
                          >
                            <Package size={14} />
                            {product.code} · {product.name}
                          </button>
                          <br />
                          <small>{product.siteName}</small>
                        </td>
                        <td role="cell" data-label="Usage prévu">
                          {product.intendedUse}
                        </td>
                        <td role="cell" data-label="Révision">
                          <StatusBadge
                            label={`v${product.revision}${product.isCurrent ? ' · Courante' : ''}`}
                            tone={product.isCurrent ? 'success' : 'neutral'}
                            compact
                          />
                        </td>
                        <td role="cell" data-label="Responsable">
                          {product.ownerName}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>
                {search
                  ? 'Aucun produit ne correspond à cette recherche.'
                  : 'Aucun produit décrit pour ce site.'}
              </p>
            )}
          </section>

          <div className="pagination">
            <span>
              {total} produit(s) · page {page + 1} sur {Math.max(1, Math.ceil(total / 25))}
            </span>
            <button
              type="button"
              className="button button-outline"
              disabled={page === 0}
              onClick={() => setPage((value) => value - 1)}
            >
              Précédent
            </button>
            <button
              type="button"
              className="button button-outline"
              disabled={(page + 1) * 25 >= total}
              onClick={() => setPage((value) => value + 1)}
            >
              Suivant
            </button>
          </div>

          {selected && (
            <section className="panel">
              <div className="module-header">
                <div>
                  <div className="module-field-badges" style={{ marginBottom: 6 }}>
                    <StatusBadge
                      label={selected.isCurrent ? `v${selected.revision} · Version courante` : `v${selected.revision} · Historique`}
                      tone={selected.isCurrent ? 'success' : 'neutral'}
                    />
                  </div>
                  <h2>
                    {selected.code} · {selected.name}
                  </h2>
                  <p>
                    {selected.siteName} · responsable : {selected.ownerName}
                  </p>
                </div>
                <div className="document-commands">
                  <button
                    type="button"
                    className="button button-outline"
                    onClick={() => setActiveTab('hazards')}
                  >
                    <ShieldAlert size={15} />
                    Analyser les dangers
                  </button>
                  {context.canWrite && selected.isCurrent && (
                    <button
                      type="button"
                      className="button button-primary"
                      onClick={() => startRevision(selected)}
                    >
                      <Plus size={15} />
                      Créer une révision
                    </button>
                  )}
                </div>
              </div>

              {selected.description && <p>{selected.description}</p>}

              <dl className="product-facts">
                <div>
                  <dt>
                    <Target size={13} /> Utilisation prévue
                  </dt>
                  <dd>{selected.intendedUse}</dd>
                </div>
                <div>
                  <dt>
                    <Users size={13} /> Consommateurs visés
                  </dt>
                  <dd>{selected.targetConsumers}</dd>
                </div>
                <div>
                  <dt>
                    <AlertTriangle size={13} /> Allergènes
                  </dt>
                  <dd>{selected.allergens || 'Aucun allergène déclaré'}</dd>
                </div>
                <div>
                  <dt>
                    <Box size={13} /> Emballage
                  </dt>
                  <dd>{selected.packaging || 'Non renseigné'}</dd>
                </div>
                <div>
                  <dt>
                    <Thermometer size={13} /> Stockage
                  </dt>
                  <dd>{selected.storageConditions}</dd>
                </div>
                <div>
                  <dt>
                    <Clock size={13} /> Conservation
                  </dt>
                  <dd>
                    {selected.shelfLifeDays
                      ? `${selected.shelfLifeDays} jour(s)`
                      : 'Non renseignée'}
                  </dd>
                </div>
              </dl>

              <h3>Diagramme de fabrication ({selected.processSteps.length} étapes)</h3>
              <ol className="process-steps-visual">
                {selected.processSteps.map((step, index) => (
                  <li key={`${index}-${step}`}>
                    <span className="process-step-num">{index + 1}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              {history.length > 1 && (
                <>
                  <h3 style={{ marginTop: 16 }}>Historique des versions</h3>
                  <div className="document-commands">
                    {history.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="button button-outline"
                        onClick={() => {
                          setSelected(item);
                          setForm(false);
                        }}
                      >
                        <History size={14} />
                        {`v${item.revision} · ${new Date(item.createdAt).toLocaleDateString('fr-FR')}${item.isCurrent ? ' · courante' : ''}`}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}

          <section className="panel">
            <div className="module-header">
              <div>
                <div className="eyebrow">ÉQUIPE HACCP · ALIM-01</div>
                <h2>Équipe de sécurité des aliments · {activeTeamCount} actif(s)</h2>
                <p>
                  Rôles, compétences et responsabilités par site ; chaque modification est
                  historisée.
                </p>
              </div>
              {context.canWrite && (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    setEditingTeam(null);
                    setTeamForm(true);
                  }}
                >
                  <UserPlus size={15} />
                  Ajouter un membre
                </button>
              )}
            </div>

            {teamMembers.length ? (
              <div className="table-scroll">
                <table className="responsive-register" role="table">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th role="columnheader">Personne</th>
                      <th role="columnheader">Rôle / statut</th>
                      <th role="columnheader">Expertise</th>
                      <th role="columnheader">Responsabilités</th>
                      <th role="columnheader">Suivi</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {teamMembers.map((member) => (
                      <tr role="row" key={member.id}>
                        <td role="cell" data-label="Personne">
                          <b>{member.memberName}</b>
                        </td>
                        <td role="cell" data-label="Rôle / statut">
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            <StatusBadge label={teamRoleLabel[member.role] || member.role} tone="info" compact />
                            <StatusBadge
                              label={member.status === 'active' ? 'Actif' : 'Inactif'}
                              tone={member.status === 'active' ? 'success' : 'neutral'}
                              compact
                            />
                          </div>
                        </td>
                        <td role="cell" data-label="Expertise">
                          {member.expertise || 'Non renseignée'}
                        </td>
                        <td role="cell" data-label="Responsabilités">
                          {member.responsibilities}
                        </td>
                        <td role="cell" data-label="Suivi">
                          {context.canWrite && (
                            <button
                              type="button"
                              className="button button-outline"
                              onClick={() => {
                                setEditingTeam(member);
                                setTeamForm(true);
                              }}
                            >
                              Modifier
                            </button>
                          )}{' '}
                          <button
                            type="button"
                            className="button button-outline"
                            onClick={() =>
                              historyFor === member.id
                                ? setHistoryFor('')
                                : void showTeamHistory(member)
                            }
                          >
                            {historyFor === member.id ? 'Fermer' : 'Historique'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>Aucune équipe n’est constituée sur ce site.</p>
            )}

            {historyFor && (
              <div className="document-history">
                <h3>Historique des changements</h3>
                <ul>
                  {teamHistory.map((event) => (
                    <li key={event.id}>
                      {event.operation === 'INSERT' ? 'Ajout' : 'Modification'} ·{' '}
                      {new Date(event.occurredAt).toLocaleString('fr-FR')} · {event.actorName}
                      {event.operation === 'UPDATE' && event.after.change_reason
                        ? ` · ${String(event.after.change_reason)}`
                        : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </>
      )}

      {/* TAB 2: DANGERS HACCP */}
      {activeTab === 'hazards' && (
        activeProduct ? (
          <>
            {items.length > 1 && (
              <label className="field-label">
                Produit analysé
                <select
                  className="field-input"
                  value={activeProduct.id}
                  onChange={(e) => {
                    const next = items.find((p) => p.id === e.target.value);
                    if (next) setSelected(next);
                  }}
                >
                  {items.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.name} (v{p.revision})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <FoodSafetyHazardsPanel
              context={context}
              product={{
                id: activeProduct.id,
                siteId: activeProduct.siteId,
                code: activeProduct.code,
                name: activeProduct.name,
                processSteps: activeProduct.processSteps,
                isCurrent: activeProduct.isCurrent,
              }}
              initialHazardId={initialHazardId}
              onInitialHazardOpened={onInitialHazardOpened}
            />
          </>
        ) : (
          <section className="panel">
            <p>Décrivez d’abord un produit dans l’onglet « Produits & Équipe » pour analyser ses dangers HACCP.</p>
          </section>
        )
      )}

      {/* TAB 3: LOTS & RAPPELS */}
      {activeTab === 'lots' && <FoodSafetyLotsPanel context={context} siteId={siteId} />}

      {/* TAB 4: LABO & PRP */}
      {activeTab === 'assurance' && (
        <FoodSafetyAssurancePanel
          context={context}
          siteId={siteId}
          initialLabPlanId={initialLabPlanId}
          initialLabResultId={initialLabResultId}
          initialPrerequisiteRecordId={initialPrerequisiteRecordId}
          onInitialLabOpened={onInitialLabOpened}
          onInitialPrerequisiteOpened={onInitialPrerequisiteOpened}
        />
      )}
    </div>
  );
}
