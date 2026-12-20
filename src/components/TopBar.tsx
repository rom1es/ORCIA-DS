import { Menu } from 'lucide-react';
import { OrciaButton, OrciaIcon } from '../design-system';
import { AppRoute, PlatformSection, Space, SpaceSection } from '../types';

interface TopBarProps {
  route: AppRoute;
  activeSpace: Space | null;
  helpOpen: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onToggleHelp: () => void;
  onOpenSearch: () => void;
  onOpenMobileMenu: () => void;
  onGoPlatformHome: () => void;
  onSelectSpaceSection: (section: SpaceSection) => void;
}

const PLATFORM_LABELS: Record<PlatformSection, string> = {
  cockpit: 'Cockpit',
  organization: 'Mon Organisation',
  glossary: 'Mon Glossaire',
  finops: 'FinOps',
  admin: 'Administration',
  help: 'Aide',
};

const SPACE_LABELS: Record<SpaceSection, string> = {
  assistant: 'Mon Assistant',
  processes: 'Mes Processus',
  reviews: 'Mes Revues',
  deliverables: 'Mes Livrables',
  sources: 'Mes Sources',
  agents: 'Agents',
  glossary: 'Glossaire',
  packs: 'Packs',
  'process-studio': 'Processus',
  settings: 'Paramètres',
};

export function TopBar({
  route,
  activeSpace,
  helpOpen,
  theme,
  onToggleTheme,
  onToggleHelp,
  onOpenSearch,
  onOpenMobileMenu,
  onGoPlatformHome,
  onSelectSpaceSection,
}: TopBarProps) {
  return (
    <header
      className="h-14 shrink-0 border-b px-4 flex items-center justify-between gap-4 z-30"
      style={{
        backgroundColor: 'var(--color-surface-card)',
        borderColor: 'var(--color-border)',
        color: 'var(--color-foreground)',
      }}
    >
      {/* Left: Mobile trigger + Brand + Context-aware Breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="md:hidden p-1.5 -ml-1 rounded-lg transition-colors shrink-0"
          style={{ color: 'var(--color-muted-foreground)' }}
          aria-label="Ouvrir le menu de navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onGoPlatformHome}
          className="flex items-center gap-2 shrink-0 group rounded-lg pr-1"
          title="Retour au Cockpit Plateforme"
        >
          <span
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--color-primary-cobalt)',
              color: 'var(--color-primary-foreground)',
            }}
          >
            <OrciaIcon name="brandLogo" size={16} />
          </span>
          <span
            className="text-sm font-bold tracking-tight whitespace-nowrap"
            style={{ color: 'var(--color-foreground)' }}
          >
            ORCIA
          </span>
        </button>

        {/* Context-aware Breadcrumb */}
        <nav
          aria-label="Fil d'Ariane"
          className="flex items-center gap-1.5 text-sm min-w-0 overflow-hidden"
        >
          {route.mode === 'platform' ? (
            <>
              <span style={{ color: 'var(--color-muted-foreground)' }}>
                <OrciaIcon name="chevronRight" size={13} />
              </span>
              <span
                className="font-semibold truncate"
                style={{ color: 'var(--color-foreground)' }}
              >
                {PLATFORM_LABELS[route.section]}
              </span>
            </>
          ) : activeSpace ? (
            <>
              {!activeSpace.isPersonal && activeSpace.billingTeam && (
                <>
                  <span
                    className="hidden sm:inline-flex"
                    style={{ color: 'var(--color-muted-foreground)' }}
                  >
                    <OrciaIcon name="chevronRight" size={13} />
                  </span>
                  <span
                    className="truncate hidden sm:inline max-w-[160px]"
                    style={{ color: 'var(--color-muted-foreground)' }}
                  >
                    {activeSpace.billingTeam}
                  </span>
                </>
              )}
              <span style={{ color: 'var(--color-muted-foreground)' }}>
                <OrciaIcon name="chevronRight" size={13} />
              </span>
              <button
                type="button"
                onClick={() => onSelectSpaceSection('assistant')}
                className="truncate max-w-[160px] transition-colors"
                style={{ color: 'var(--color-muted-foreground)' }}
              >
                {activeSpace.name}
              </button>
              <span style={{ color: 'var(--color-muted-foreground)' }}>
                <OrciaIcon name="chevronRight" size={13} />
              </span>
              <span
                className="font-semibold truncate"
                style={{ color: 'var(--color-foreground)' }}
              >
                {SPACE_LABELS[route.section]}
              </span>
            </>
          ) : null}
        </nav>
      </div>

      {/* Right: Command Palette search + Theme switch + Contextual Help toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex items-center gap-2.5 h-9 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          style={{
            backgroundColor: 'var(--color-sidebar-search-bg)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-muted-foreground)',
          }}
          aria-label="Rechercher dans ORCIA"
        >
          <OrciaIcon name="search" size={14} />
          <span className="hidden sm:inline">Rechercher…</span>
          <kbd className="orcia-kbd-badge hidden sm:inline-flex">⌘K</kbd>
        </button>

        <OrciaButton
          variant="secondary"
          size="sm"
          onClick={onToggleTheme}
          aria-label={theme === 'light' ? 'Activer le thème sombre' : 'Activer le thème clair'}
          title={theme === 'light' ? 'Passer en thème sombre' : 'Passer en thème clair'}
          style={{ height: '36px', padding: '0 10px' }}
        >
          <OrciaIcon name={theme === 'light' ? 'moon' : 'sun'} size={15} />
        </OrciaButton>

        <OrciaButton
          variant="secondary"
          size="sm"
          onClick={onToggleHelp}
          aria-pressed={helpOpen}
          className={helpOpen ? 'orcia-ds-btn-cobalt-outline' : undefined}
          style={{ height: '36px', padding: '0 12px' }}
        >
          <OrciaIcon name="compass" size={14} />
          <span>Aide</span>
        </OrciaButton>
      </div>
    </header>
  );
}
