import React, { createContext, useCallback, useContext, useRef } from 'react';
import { OrciaIcon, type OrciaIconName } from '../../design-system';

interface OptionCardGroupContextValue {
  readonly value: string;
  readonly name?: string;
  readonly disabled: boolean;
  readonly onValueChange: (nextValue: string) => void;
  readonly onKeyNavigate: (
    event: React.KeyboardEvent<HTMLButtonElement>,
    currentValue: string
  ) => void;
}

const OptionCardGroupContext =
  createContext<OptionCardGroupContextValue | null>(null);

export interface OrciaOptionCardGroupProps<T extends string = string> {
  /** Currently selected option value. */
  readonly value: T;
  /** Callback invoked when the user selects another option via click or keyboard arrows. */
  readonly onValueChange: (nextValue: T) => void;
  /** Accessible label for the `role="radiogroup"` container (required unless `ariaLabelledBy` is provided). */
  readonly ariaLabel?: string;
  /** Optional ID of an external heading labelling this radiogroup. */
  readonly ariaLabelledBy?: string;
  /** Optional logical group name. */
  readonly name?: string;
  /** Disables all option cards in the group. */
  readonly disabled?: boolean;
  /** Optional `data-testid` applied to the radiogroup container. */
  readonly testId?: string;
  /** Optional layout classes (e.g. responsive CSS grid). */
  readonly className?: string;
  readonly children: React.ReactNode;
}

export interface OrciaOptionCardProps {
  /** Unique option value within an `OrciaOptionCardGroup` (optional if used standalone). */
  readonly value?: string;
  readonly title: string;
  readonly description: string;
  /** Explicit selection override when used standalone outside `OrciaOptionCardGroup`. */
  readonly selected?: boolean;
  /** Explicit selection handler when used standalone outside `OrciaOptionCardGroup`. */
  readonly onSelect?: () => void;
  readonly icon?: OrciaIconName;
  readonly badge?: React.ReactNode;
  readonly footer?: React.ReactNode;
  readonly disabled?: boolean;
  readonly testId?: string;
  readonly className?: string;
}

/**
 * Proposal primitive (`src/proposals/primitives/OrciaOptionCard.tsx`)
 *
 * Accessible RGAA 4.1 rich radio-card pattern (`OrciaOptionCardGroup` + `OrciaOptionCard`)
 * for exclusive choices with title, description, optional monochrome `<OrciaIcon />`, and badge.
 *
 * - Pure React keyboard navigation (`ArrowRight`, `ArrowDown`, `ArrowLeft`, `ArrowUp`, `Home`, `End`)
 *   with roving `tabIndex` (zero external radio-group dependency, matching `OrciaTabStrip`).
 * - Strictly bound to Direction C semantic tokens (`var(--color-*)`, `var(--radius-*)`, `var(--shadow-*)`),
 *   supporting `data-theme="light" | "dark"` without using the Human-Led anchor violet token.
 *
 * Promotion checklist for `@orcia/ui`:
 * 1. Register in `SEED_FILES` (`export_aistudio_starter.mjs`)
 * 2. Export in `buildDesignSystemBarrel()` (`starterApp.mjs`)
 * 3. Document in Section 5 (`designDoc.mjs`)
 */
export function OrciaOptionCardGroup<T extends string = string>({
  value,
  onValueChange,
  ariaLabel,
  ariaLabelledBy,
  name,
  disabled = false,
  testId,
  className,
  children,
}: OrciaOptionCardGroupProps<T>): React.ReactElement {
  const groupRef = useRef<HTMLDivElement | null>(null);

  const handleValueChange = useCallback(
    (nextValue: string) => {
      if (!disabled && nextValue !== value) {
        onValueChange(nextValue as T);
      }
    },
    [disabled, value, onValueChange]
  );

  const handleKeyNavigate = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, currentValue: string) => {
      const key = event.key;
      if (
        key !== 'ArrowRight' &&
        key !== 'ArrowDown' &&
        key !== 'ArrowLeft' &&
        key !== 'ArrowUp' &&
        key !== 'Home' &&
        key !== 'End'
      ) {
        return;
      }

      const container = groupRef.current;
      if (!container) return;

      const enabledRadios = Array.from(
        container.querySelectorAll<HTMLButtonElement>(
          'button[role="radio"]:not(:disabled)'
        )
      );
      if (enabledRadios.length === 0) return;

      const currentIndex = enabledRadios.findIndex(
        (btn) => btn.dataset.optionValue === currentValue || btn === event.currentTarget
      );
      const baseIndex = currentIndex >= 0 ? currentIndex : 0;

      let targetIndex = baseIndex;
      if (key === 'Home') {
        targetIndex = 0;
      } else if (key === 'End') {
        targetIndex = enabledRadios.length - 1;
      } else if (key === 'ArrowRight' || key === 'ArrowDown') {
        targetIndex = (baseIndex + 1) % enabledRadios.length;
      } else {
        targetIndex =
          (baseIndex - 1 + enabledRadios.length) % enabledRadios.length;
      }

      const targetButton = enabledRadios[targetIndex];
      if (!targetButton) return;

      event.preventDefault();
      targetButton.focus();
      const targetValue = targetButton.dataset.optionValue;
      if (targetValue !== undefined) {
        handleValueChange(targetValue);
      }
    },
    [handleValueChange]
  );

  return (
    <OptionCardGroupContext.Provider
      value={{
        value,
        name,
        disabled,
        onValueChange: handleValueChange,
        onKeyNavigate: handleKeyNavigate,
      }}
    >
      <div
        ref={groupRef}
        role="radiogroup"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-disabled={disabled ? 'true' : undefined}
        data-testid={testId}
        className={className}
      >
        {children}
      </div>
    </OptionCardGroupContext.Provider>
  );
}

export function OrciaOptionCard({
  value,
  title,
  description,
  selected: selectedProp,
  onSelect,
  icon,
  badge,
  footer,
  disabled: disabledProp = false,
  testId,
  className,
}: OrciaOptionCardProps): React.ReactElement {
  const group = useContext(OptionCardGroupContext);

  const isGrouped = Boolean(group && value !== undefined);
  const isDisabled = disabledProp || Boolean(group?.disabled);
  const isSelected = isGrouped
    ? group!.value === value
    : Boolean(selectedProp);

  const rovingTabIndex = isDisabled
    ? -1
    : isGrouped
      ? isSelected
        ? 0
        : -1
      : 0;

  const handleClick = () => {
    if (isDisabled) return;
    if (isGrouped && value !== undefined) {
      group!.onValueChange(value);
    }
    onSelect?.();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (isDisabled) return;
    if (isGrouped && value !== undefined) {
      group!.onKeyNavigate(event, value);
    }
  };

  return (
    <button
      type="button"
      role="radio"
      aria-checked={isSelected}
      aria-disabled={isDisabled ? 'true' : undefined}
      disabled={isDisabled}
      tabIndex={rovingTabIndex}
      data-option-value={value}
      data-testid={testId}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={[
        'group w-full text-left rounded-[var(--radius-md)] border p-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)]',
        isSelected
          ? 'bg-[var(--color-action-primary-subtle)] border-[var(--color-primary-cobalt)] shadow-[var(--shadow-card)]'
          : 'bg-[var(--color-surface-card)] border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-hover)]',
        isDisabled ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {icon ? (
            <span
              aria-hidden="true"
              className={`mt-0.5 w-8 h-8 rounded-[var(--radius-sm)] border flex items-center justify-center shrink-0 transition-colors ${
                isSelected
                  ? 'bg-[var(--color-surface-card)] border-[var(--color-primary-cobalt)]/40 text-[var(--color-primary-cobalt)]'
                  : 'bg-[var(--color-surface-muted)] border-[var(--color-border)] text-[var(--color-muted-foreground)]'
              }`}
            >
              <OrciaIcon name={icon} size={16} />
            </span>
          ) : null}

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13.5px] font-semibold text-[var(--color-foreground)] leading-snug">
                {title}
              </span>
              {badge}
            </div>
            <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        <span
          aria-hidden="true"
          className={`mt-1 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
            isSelected
              ? 'border-[var(--color-primary-cobalt)] bg-[var(--color-primary-cobalt)] text-[var(--color-primary-foreground)]'
              : 'border-[var(--color-border-strong)] bg-transparent'
          }`}
        >
          {isSelected ? <OrciaIcon name="check" size={10} /> : null}
        </span>
      </div>

      {footer ? (
        <div className="mt-3 pt-2.5 border-t border-[var(--color-border)]">
          {footer}
        </div>
      ) : null}
    </button>
  );
}
