'use client';

import { useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Database,
  Edit3,
  Layers,
  Lock,
  Plus,
  RotateCcw,
  RotateCw,
  Tag,
} from 'lucide-react';
import {
  MODULE_CATALOGS,
  useModuleFields,
  type FieldOption,
  type FieldOptionColor,
  type ModuleFieldDef,
  type RelationType,
} from '../lib/module-fields';
import BottomDrawer from './ui/BottomDrawer';
import StatusBadge from './ui/StatusBadge';

const RELATION_META: Record<RelationType, { label: string; desc: string; cls: string }> = {
  many2one: { label: 'Many2one', desc: 'Liste de choix unique', cls: 'relation-m2o' },
  many2many: { label: 'Many2many', desc: 'Sélection multiple (tags)', cls: 'relation-m2m' },
  one2many: { label: 'One2many', desc: 'Sous-lignes ordonnées', cls: 'relation-o2m' },
};

const COLOR_CHOICES: { value: FieldOptionColor; label: string }[] = [
  { value: 'emerald', label: 'Vert' },
  { value: 'blue', label: 'Bleu' },
  { value: 'amber', label: 'Ambre' },
  { value: 'red', label: 'Rouge' },
  { value: 'purple', label: 'Violet' },
  { value: 'slate', label: 'Ardoise' },
];

export default function ModuleFieldsSetup({ tenantId }: { tenantId: string }) {
  const { fields, updateFieldOptions, resetField } = useModuleFields(tenantId);
  const [selectedModule, setSelectedModule] = useState<string>(MODULE_CATALOGS[0].id);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [newColor, setNewColor] = useState<FieldOptionColor>('emerald');

  const moduleFields = fields.filter((f) => f.moduleId === selectedModule);
  const editingField: ModuleFieldDef | undefined = fields.find((f) => f.key === editingKey);

  const handleAddOption = () => {
    if (!editingField || editingField.apiLockedCodes) return;
    const clean = newLabel.trim();
    if (!clean) return;
    const next: FieldOption[] = [
      ...editingField.options,
      {
        id: `${editingField.key}-${Date.now()}`,
        code: clean,
        label: clean,
        color: newColor,
        active: true,
      },
    ];
    updateFieldOptions(editingField.key, next);
    setNewLabel('');
  };

  const handleRenameOption = (id: string, label: string) => {
    if (!editingField) return;
    updateFieldOptions(
      editingField.key,
      editingField.options.map((o) =>
        o.id === id
          ? {
              ...o,
              label,
              ...(editingField.apiLockedCodes || o.system ? {} : { code: label }),
            }
          : o,
      ),
    );
  };

  const handleColorOption = (id: string, color: FieldOptionColor) => {
    if (!editingField) return;
    updateFieldOptions(
      editingField.key,
      editingField.options.map((o) => (o.id === id ? { ...o, color } : o)),
    );
  };

  const handleToggleActive = (id: string) => {
    if (!editingField) return;
    updateFieldOptions(
      editingField.key,
      editingField.options.map((o) => (o.id === id ? { ...o, active: !o.active } : o)),
    );
  };

  const handleMove = (index: number, dir: -1 | 1) => {
    if (!editingField) return;
    const target = index + dir;
    if (target < 0 || target >= editingField.options.length) return;
    const next = [...editingField.options];
    [next[index], next[target]] = [next[target], next[index]];
    updateFieldOptions(editingField.key, next);
  };

  return (
    <div className="module-setup-wrap">
      <section className="panel settings-card settings-card-wide">
        <div className="settings-card-header">
          <span className="settings-card-icon">
            <Database size={18} />
          </span>
          <div>
            <h2>Configuration des modules & champs prédéterminés</h2>
            <p>
              Choisissez un module pour éditer ses listes <strong>Many2one</strong>, tags{' '}
              <strong>Many2many</strong> et modèles de sous-lignes <strong>One2many</strong>. Les
              modifications sont enregistrées uniquement dans ce navigateur et s’appliquent aux formulaires compatibles. Elles ne modifient pas la configuration partagée de l’organisation.
            </p>
          </div>
        </div>

        <div className="sub-tabs-bar" role="tablist" aria-label="Modules configurables">
          {MODULE_CATALOGS.map((mod) => {
            const count = fields.filter((f) => f.moduleId === mod.id).length;
            const active = selectedModule === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`sub-tab-pill ${active ? 'is-active' : ''}`}
                onClick={() => setSelectedModule(mod.id)}
              >
                <Layers size={14} />
                <span>{mod.label}</span>
                <small>{count}</small>
              </button>
            );
          })}
        </div>

        <div className="module-setup-grid">
          {moduleFields.map((field) => {
            const meta = RELATION_META[field.relationType];
            const activeOpts = field.options.filter((o) => o.active);
            return (
              <article key={field.key} className="module-field-card">
                <div className="module-field-card-top">
                  <div className="module-field-badges">
                    <span className={`relation-badge ${meta.cls}`}>{meta.label}</span>
                    {field.apiLockedCodes && (
                      <StatusBadge
                        label="Codes API protégés"
                        tone="neutral"
                        compact
                        icon={<Lock size={11} aria-hidden="true" />}
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    className="button button-outline module-field-edit-btn"
                    onClick={() => setEditingKey(field.key)}
                  >
                    <Edit3 size={14} />
                    Éditer ({activeOpts.length})
                  </button>
                </div>

                <h3>{field.label}</h3>
                <p>{field.description}</p>

                <div className="module-field-preview">
                  {activeOpts.slice(0, 6).map((opt) => (
                    <span key={opt.id} className="module-field-chip">
                      <span className={`relation-dot dot-${opt.color || 'slate'}`} aria-hidden="true" />
                      {opt.label}
                    </span>
                  ))}
                  {activeOpts.length > 6 && (
                    <span className="module-field-chip is-more">+{activeOpts.length - 6} autres</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <BottomDrawer
        open={Boolean(editingField)}
        title={editingField?.label || 'Éditer le champ'}
        subtitle={editingField?.description}
        kicker={
          editingField
            ? `${editingField.moduleLabel.toUpperCase()} · ${RELATION_META[editingField.relationType].label.toUpperCase()}`
            : undefined
        }
        icon={<Tag size={18} />}
        onClose={() => setEditingKey(null)}
      >
        {editingField && (
          <div className="field-editor-stack">
            {editingField.apiLockedCodes ? (
              <p className="field-editor-note">
                <Lock size={14} />
                Les codes techniques de ce champ sont validés par l’API serveur. Vous pouvez
                personnaliser leurs libellés, couleurs et ordre d’affichage en toute sécurité.
              </p>
            ) : (
              <div className="field-editor-add">
                <input
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Nouvelle valeur à ajouter au catalogue…"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddOption();
                    }
                  }}
                />
                <select
                  aria-label="Couleur"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value as FieldOptionColor)}
                >
                  {COLOR_CHOICES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <button type="button" className="button button-primary" onClick={handleAddOption}>
                  <Plus size={15} />
                  Ajouter
                </button>
              </div>
            )}

            <div className="field-editor-list">
              {editingField.options.map((opt, index) => (
                <div
                  key={opt.id}
                  className={`field-editor-row ${!opt.active ? 'is-archived' : ''}`}
                >
                  <span className={`relation-dot dot-${opt.color || 'slate'}`} aria-hidden="true" />
                  <input
                    value={opt.label}
                    aria-label={`Libellé ${opt.code}`}
                    onChange={(e) => handleRenameOption(opt.id, e.target.value)}
                  />
                  <select
                    aria-label="Couleur de pastille"
                    value={opt.color || 'slate'}
                    onChange={(e) => handleColorOption(opt.id, e.target.value as FieldOptionColor)}
                  >
                    {COLOR_CHOICES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <div className="field-editor-row-actions">
                    <button
                      type="button"
                      className="relation-icon-btn"
                      aria-label="Monter"
                      disabled={index === 0}
                      onClick={() => handleMove(index, -1)}
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="relation-icon-btn"
                      aria-label="Descendre"
                      disabled={index === editingField.options.length - 1}
                      onClick={() => handleMove(index, 1)}
                    >
                      <ArrowDown size={14} />
                    </button>
                    {!editingField.apiLockedCodes && (
                      <button
                        type="button"
                        className="relation-icon-btn"
                        aria-label={opt.active ? 'Archiver' : 'Restaurer'}
                        title={opt.active ? 'Archiver' : 'Restaurer'}
                        onClick={() => handleToggleActive(opt.id)}
                      >
                        {opt.active ? <Archive size={14} /> : <RotateCw size={14} />}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="document-commands">
              <button
                type="button"
                className="button button-outline"
                onClick={() => resetField(editingField.key)}
              >
                <RotateCcw size={14} />
                Valeurs par défaut
              </button>
              <button
                type="button"
                className="button button-primary"
                onClick={() => setEditingKey(null)}
              >
                Terminer
              </button>
            </div>
          </div>
        )}
      </BottomDrawer>
    </div>
  );
}
