'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import {
  useModuleFields,
  type FieldOptionColor,
  type RelationType,
} from '../../lib/module-fields';

interface RelationFieldProps {
  tenantId: string;
  fieldKey: string;
  name: string;
  label: string;
  relationType: RelationType;
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
  allowQuickAdd?: boolean;
  separator?: string;
  helperText?: string;
  onValueChange?: (serialized: string) => void;
}

export default function RelationField({
  tenantId,
  fieldKey,
  name,
  label,
  relationType,
  defaultValue = '',
  placeholder,
  required = false,
  allowQuickAdd = true,
  separator = ', ',
  helperText,
  onValueChange,
}: RelationFieldProps) {
  const { getField, addOptionToField } = useModuleFields(tenantId);
  const def = getField(fieldKey);
  const activeOptions = (def?.options || []).filter((o) => o.active);
  const canQuickAdd = allowQuickAdd && !def?.apiLockedCodes;

  // --- MANY2ONE state ---
  const [singleVal, setSingleVal] = useState<string>(defaultValue);

  // --- MANY2MANY state ---
  const [selectedTags, setSelectedTags] = useState<string[]>(() =>
    defaultValue
      ? defaultValue
          .split(/[,;\n]/)
          .map((x) => x.trim())
          .filter(Boolean)
      : [],
  );

  // --- ONE2MANY state ---
  const [rows, setRows] = useState<string[]>(() => {
    if (defaultValue.trim()) {
      return defaultValue
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean);
    }
    if (relationType === 'one2many' && activeOptions.length > 0) {
      return activeOptions.map((o) => o.label);
    }
    return [''];
  });

  const [quickInput, setQuickInput] = useState('');
  const [quickOpen, setQuickOpen] = useState(false);

  const emit = (next: string) => {
    onValueChange?.(next);
  };

  // ---------------- MANY2ONE ----------------
  if (relationType === 'many2one') {
    const handleQuickAdd = () => {
      const created = addOptionToField(fieldKey, quickInput, 'emerald');
      if (created) {
        setSingleVal(created.code);
        emit(created.code);
        setQuickInput('');
        setQuickOpen(false);
      }
    };

    return (
      <div className="relation-field">
        <div className="relation-field-head">
          <span className="relation-field-label">
            {label}
            <span className="relation-badge relation-m2o">Many2one</span>
          </span>
          {canQuickAdd && (
            <button
              type="button"
              className="relation-quick-btn"
              onClick={() => setQuickOpen((v) => !v)}
            >
              <Plus size={13} />
              Ajouter
            </button>
          )}
        </div>
        <select
          name={name}
          required={required}
          value={singleVal}
          onChange={(e) => {
            setSingleVal(e.target.value);
            emit(e.target.value);
          }}
        >
          <option value="">{placeholder || 'Choisir une valeur…'}</option>
          {activeOptions.map((opt) => (
            <option key={opt.id} value={opt.code}>
              {opt.label}
            </option>
          ))}
          {singleVal && !activeOptions.some((o) => o.code === singleVal) && (
            <option value={singleVal}>{singleVal}</option>
          )}
        </select>
        {quickOpen && (
          <div className="relation-quick-row">
            <input
              value={quickInput}
              onChange={(e) => setQuickInput(e.target.value)}
              placeholder="Nouvelle valeur prédéterminée…"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleQuickAdd();
                }
              }}
            />
            <button type="button" className="button button-primary" onClick={handleQuickAdd}>
              OK
            </button>
          </div>
        )}
        {helperText && <small className="relation-helper">{helperText}</small>}
      </div>
    );
  }

  // ---------------- MANY2MANY ----------------
  if (relationType === 'many2many') {
    const toggleTag = (tagLabel: string) => {
      setSelectedTags((prev) => {
        const next = prev.includes(tagLabel)
          ? prev.filter((t) => t !== tagLabel)
          : [...prev, tagLabel];
        emit(next.join(separator));
        return next;
      });
    };

    const addCustomTag = () => {
      const clean = quickInput.trim();
      if (!clean) return;
      if (canQuickAdd) addOptionToField(fieldKey, clean, 'amber' as FieldOptionColor);
      setSelectedTags((prev) => {
        const next = prev.includes(clean) ? prev : [...prev, clean];
        emit(next.join(separator));
        return next;
      });
      setQuickInput('');
    };

    const serialized = selectedTags.join(separator);

    return (
      <div className="relation-field">
        <div className="relation-field-head">
          <span className="relation-field-label">
            {label}
            <span className="relation-badge relation-m2m">Many2many</span>
          </span>
        </div>
        <input type="hidden" name={name} value={serialized} />

        {selectedTags.length > 0 && (
          <div className="relation-selected-tags">
            {selectedTags.map((tag) => (
              <span key={tag} className="relation-tag-chip is-selected">
                {tag}
                <button
                  type="button"
                  aria-label={`Retirer ${tag}`}
                  onClick={() => toggleTag(tag)}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="relation-options-pool" role="group" aria-label={label}>
          {activeOptions.map((opt) => {
            const isOn = selectedTags.includes(opt.code) || selectedTags.includes(opt.label);
            return (
              <button
                key={opt.id}
                type="button"
                className={`relation-tag-chip ${isOn ? 'is-selected' : ''}`}
                onClick={() => toggleTag(opt.code)}
              >
                <span className={`relation-dot dot-${opt.color || 'slate'}`} aria-hidden="true" />
                {opt.label}
              </button>
            );
          })}
        </div>

        {canQuickAdd && (
          <div className="relation-quick-row">
            <input
              value={quickInput}
              onChange={(e) => setQuickInput(e.target.value)}
              placeholder={placeholder || 'Ajouter un élément personnalisé…'}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomTag();
                }
              }}
            />
            <button type="button" className="button button-outline" onClick={addCustomTag}>
              <Plus size={14} />
              Ajouter
            </button>
          </div>
        )}
        {helperText && <small className="relation-helper">{helperText}</small>}
      </div>
    );
  }

  // ---------------- ONE2MANY ----------------
  const updateRow = (index: number, value: string) => {
    setRows((prev) => {
      const next = prev.map((r, i) => (i === index ? value : r));
      emit(next.filter((x) => x.trim()).join('\n'));
      return next;
    });
  };

  const addRow = () => {
    setRows((prev) => [...prev, '']);
  };

  const removeRow = (index: number) => {
    setRows((prev) => {
      const next = prev.length > 1 ? prev.filter((_, i) => i !== index) : [''];
      emit(next.filter((x) => x.trim()).join('\n'));
      return next;
    });
  };

  const moveRow = (index: number, dir: -1 | 1) => {
    setRows((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      emit(next.filter((x) => x.trim()).join('\n'));
      return next;
    });
  };

  const serializedRows = rows
    .map((r) => r.trim())
    .filter(Boolean)
    .join('\n');

  return (
    <div className="relation-field">
      <div className="relation-field-head">
        <span className="relation-field-label">
          {label}
          <span className="relation-badge relation-o2m">One2many</span>
        </span>
        <button type="button" className="relation-quick-btn" onClick={addRow}>
          <Plus size={13} />
          Ajouter une ligne
        </button>
      </div>
      <input type="hidden" name={name} value={serializedRows} />
      <div className="relation-o2m-list">
        {rows.map((row, index) => (
          <div key={index} className="relation-o2m-row">
            <span className="relation-o2m-index">{index + 1}</span>
            <input
              value={row}
              required={required && index === 0}
              placeholder={placeholder || `Étape ${index + 1}…`}
              onChange={(e) => updateRow(index, e.target.value)}
            />
            <button
              type="button"
              className="relation-icon-btn"
              aria-label="Monter"
              disabled={index === 0}
              onClick={() => moveRow(index, -1)}
            >
              <ArrowUp size={14} />
            </button>
            <button
              type="button"
              className="relation-icon-btn"
              aria-label="Descendre"
              disabled={index === rows.length - 1}
              onClick={() => moveRow(index, 1)}
            >
              <ArrowDown size={14} />
            </button>
            <button
              type="button"
              className="relation-icon-btn is-danger"
              aria-label="Supprimer la ligne"
              disabled={rows.length <= 1}
              onClick={() => removeRow(index)}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
      {helperText && <small className="relation-helper">{helperText}</small>}
    </div>
  );
}
