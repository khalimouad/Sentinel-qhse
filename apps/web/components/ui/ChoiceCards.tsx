'use client';

import { useRef, useState } from 'react';
import { Check } from 'lucide-react';

export interface ChoiceOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
}

interface ChoiceCardsProps<T extends string = string> {
  name?: string;
  label?: string;
  value?: T;
  defaultValue?: T;
  disabled?: boolean;
  columns?: 2 | 3 | 4;
  options: ChoiceOption<T>[];
  onChange?: (value: T) => void;
}

export default function ChoiceCards<T extends string = string>({
  name,
  label,
  value,
  defaultValue,
  disabled = false,
  columns = 2,
  options,
  onChange,
}: ChoiceCardsProps<T>) {
  const [internal, setInternal] = useState<T>(
    defaultValue ?? options[0]?.value ?? ('' as T),
  );
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const current = value !== undefined ? value : internal;

  const select = (next: T) => {
    if (disabled) return;
    if (value === undefined) setInternal(next);
    onChange?.(next);
  };

  return (
    <div className="choice-cards-group" role="radiogroup" aria-label={label}>
      {label && <span className="choice-cards-label">{label}</span>}
      {name && <input type="hidden" name={name} value={current} />}
      <div className={`choice-cards-grid choice-cards-cols-${columns}`}>
        {options.map((opt, index) => {
          const selected = opt.value === current;
          return (
            <button
              key={opt.value}
              type="button"
              ref={(element) => { buttons.current[index] = element; }}
              role="radio"
              tabIndex={selected || (!current && index === 0) ? 0 : -1}
              onKeyDown={(event) => {
                const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1
                  : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
                if (!direction || disabled || options.length === 0) return;
                event.preventDefault();
                const next = (index + direction + options.length) % options.length;
                select(options[next].value);
                buttons.current[next]?.focus();
              }}
              aria-checked={selected}
              disabled={disabled}
              className={`choice-card ${selected ? 'is-selected' : ''}`}
              onClick={() => select(opt.value)}
            >
              <span className="choice-card-top">
                <strong>{opt.label}</strong>
                <span className="choice-card-check" aria-hidden="true">
                  {selected && <Check size={12} strokeWidth={2.6} />}
                </span>
              </span>
              {opt.description && <small>{opt.description}</small>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
