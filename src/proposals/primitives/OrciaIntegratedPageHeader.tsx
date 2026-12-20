import React from 'react';
import { OrciaIcon, type OrciaIconName } from '../../design-system';

export interface OrciaIntegratedPageHeaderProps {
  /** Titre principal de la rubrique (rendu dans le `<h1>`). */
  readonly title: string;
  /** Sous-titre concis sur une ligne sous le titre. */
  readonly subtitle?: string;
  /** Icône monochrome issue du registre `ORCIA_ICONS`. */
  readonly icon?: OrciaIconName;
  /** Badge contextuel optionnel affiché à côté du titre. */
  readonly contextBadge?: React.ReactNode;
  /** Actions secondaires alignées à gauche du CTA principal. */
  readonly secondaryActions?: React.ReactNode;
  /** Action principale Cobalt alignée à droite (au plus une par en-tête). */
  readonly primaryAction?: React.ReactNode;
  /** Barre d’onglets (`<OrciaTabStrip variant="underline" />`) intégrée en bordure basse de l’en-tête. */
  readonly tabs?: React.ReactNode;
  /** Variante compacte (ex. Mon Assistant) pour maximiser la hauteur du contenu principal. */
  readonly compact?: boolean;
  /** Classes CSS additionnelles sur le conteneur `<header>`. */
  readonly className?: string;
}

/**
 * Proposition d’en-tête de rubrique intégré pleine largeur :
 * - Réutilise la grammaire typographique et l’icône `.orcia-ds-page-header-*` de Direction C
 *   (proche de `OrciaPageHeader` sans carte flottante détachée).
 * - Conserve l’intégration des onglets `<OrciaTabStrip variant="underline" />` directement
 *   en bordure basse de l’en-tête principal (continuité avec la barre de filtres et le contenu).
 */
export function OrciaIntegratedPageHeader({
  title,
  subtitle,
  icon,
  contextBadge,
  secondaryActions,
  primaryAction,
  tabs,
  compact = false,
  className,
}: OrciaIntegratedPageHeaderProps): React.ReactElement {
  const hasActions = Boolean(secondaryActions || primaryAction);

  return (
    <header
      className={[
        'bg-[var(--color-surface-card)] border-b border-[var(--color-border)] px-6 shrink-0',
        compact ? (tabs ? 'pt-3' : 'py-3') : tabs ? 'pt-5' : 'pt-5 pb-4',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="orcia-ds-page-header-tier1">
        <div className="orcia-ds-page-header-identity">
          {icon ? (
            <span className="orcia-ds-page-header-icon" aria-hidden="true">
              <OrciaIcon name={icon} size={20} />
            </span>
          ) : null}
          <div className="orcia-ds-page-header-copy">
            <div className="orcia-ds-page-header-title-row">
              <h1 className="orcia-ds-page-header-title">{title}</h1>
              {contextBadge}
            </div>
            {subtitle ? (
              <p className="orcia-ds-page-header-subtitle">{subtitle}</p>
            ) : null}
          </div>
        </div>

        {hasActions ? (
          <div className="orcia-ds-page-header-actions">
            {secondaryActions}
            {primaryAction}
          </div>
        ) : null}
      </div>

      {tabs ? <div className="mt-4 -mb-px">{tabs}</div> : null}
    </header>
  );
}
