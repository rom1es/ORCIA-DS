import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  Bot,
  Building2,
  Check,
  CheckSquare,
  ChevronDown,
  Database,
  FileText,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Wallet,
  Workflow,
  X,
} from 'lucide-react';
import {
  AppRoute,
  PlatformSection,
  Space,
  SpaceSection,
  UserRole,
} from '../types';
import { CURRENT_USER } from '../data/mockData';

interface SidebarProps {
  route: AppRoute;
  role: UserRole;
  spaces: Space[];
  activeSpace: Space | null;
  pendingReviewsBySpace: Record<string, number>;
  pendingProcessesCount: number;
  hasUnreadProcessStateChange: boolean;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onNavigatePlatform: (section: PlatformSection) => void;
  onEnterSpace: (spaceId: string, section?: SpaceSection) => void;
  onSwitchSpace: (spaceId: string) => void;
  onNavigateSpaceSection: (section: SpaceSection) => void;
  onOpenNewSpace: () => void;
  onChangeRole: (role: UserRole) => void;
}

const ROLES: { value: UserRole; description: string }[] = [
  {
    value: 'Administrateur de plateforme',
    description: 'Accès complet, modèles IA, MCP et gouvernance globale',
  },
  {
    value: "Responsable d'Équipe",
    description: 'Gestion des espaces, packs, sources et validations',
  },
  {
    value: 'Contributeur',
    description: 'Usage Assistant, processus et lecture des configurations',
  },
];

export function Sidebar({
  route,
  role,
  spaces,
  activeSpace,
  pendingReviewsBySpace,
  pendingProcessesCount,
  hasUnreadProcessStateChange,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onNavigatePlatform,
  onEnterSpace,
  onSwitchSpace,
  onNavigateSpaceSection,
  onOpenNewSpace,
  onChangeRole,
}: SidebarProps) {
  const [spaceSearch, setSpaceSearch] = useState('');
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherSearch, setSwitcherSearch] = useState('');
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const switcherRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) {
        setRoleMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset popover states on route change
  useEffect(() => {
    setSwitcherOpen(false);
    setSwitcherSearch('');
  }, [route]);

  const personalSpace = spaces.find((s) => s.isPersonal);
  const teamSpaces = spaces.filter((s) => !s.isPersonal);

  const showSidebarSpaceSearch = spaces.length > 4;
  const filteredTeamSpaces = teamSpaces.filter((s) =>
    `${s.name} ${s.billingTeam ?? ''}`
      .toLowerCase()
      .includes(spaceSearch.trim().toLowerCase())
  );

  const filteredSwitcherSpaces = spaces.filter((s) =>
    `${s.name} ${s.billingTeam ?? ''}`
      .toLowerCase()
      .includes(switcherSearch.trim().toLowerCase())
  );

  const platformNavItems: {
    id: PlatformSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    adminOnly?: boolean;
  }[] = [
    { id: 'cockpit', label: 'Cockpit', icon: LayoutDashboard },
    { id: 'organization', label: 'Mon Organisation', icon: Building2 },
    { id: 'glossary', label: 'Mon Glossaire', icon: BookMarked },
    { id: 'finops', label: 'FinOps', icon: Wallet },
    { id: 'admin', label: 'Administration', icon: Shield, adminOnly: true },
    { id: 'help', label: 'Aide', icon: HelpCircle },
  ];

  const visiblePlatformNav = platformNavItems.filter(
    (item) => !item.adminOnly || role === 'Administrateur de plateforme'
  );

  const activeConnectedSourcesCount = activeSpace
    ? activeSpace.sources.filter((s) => s.connected).length
    : 0;
  const activeSpacePendingReviews = activeSpace
    ? pendingReviewsBySpace[activeSpace.id] ?? 0
    : 0;
  const activeSpacePacksCount = activeSpace
    ? activeSpace.activePackIds.length
    : 0;

  const spaceWorkItems: {
    id: SpaceSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: 'amber' | 'slate';
    badgeTitle?: string;
    hasUnreadDot?: boolean;
  }[] = [
    { id: 'assistant', label: 'Mon Assistant', icon: MessageSquare },
    {
      id: 'processes',
      label: 'Mes Processus',
      icon: Workflow,
      badge: pendingProcessesCount > 0 ? pendingProcessesCount : undefined,
      badgeTone: 'amber',
      badgeTitle:
        pendingProcessesCount > 0
          ? `${pendingProcessesCount} processus en attente`
          : undefined,
      hasUnreadDot: hasUnreadProcessStateChange,
    },
    {
      id: 'reviews',
      label: 'Mes Revues',
      icon: CheckSquare,
      badge: activeSpacePendingReviews > 0 ? activeSpacePendingReviews : undefined,
      badgeTone: 'amber',
      badgeTitle:
        activeSpacePendingReviews > 0
          ? `${activeSpacePendingReviews} revue(s) en attente`
          : undefined,
    },
    { id: 'deliverables', label: 'Mes Livrables', icon: FileText },
    {
      id: 'sources',
      label: 'Mes Sources',
      icon: Database,
      badge: activeConnectedSourcesCount,
      badgeTone: 'slate',
    },
  ];

  const spaceConfigItems: {
    id: SpaceSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'process-studio', label: 'Processus', icon: SlidersHorizontal },
    { id: 'agents', label: 'Agents', icon: Bot },
    { id: 'glossary', label: 'Glossaire', icon: BookMarked },
    {
      id: 'packs',
      label: 'Packs',
      icon: Package,
      badge: activeSpacePacksCount,
    },
    { id: 'settings', label: 'Paramètres', icon: Settings },
  ];

  const renderSidebarInner = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex flex-col h-full bg-[var(--color-sidebar-bg)] border-r border-[var(--color-sidebar-border)] select-none">
        {/* TOP CONTEXT CONTROLS */}
        {route.mode === 'platform' ? (
          <div className="px-3 py-2.5 border-b border-[var(--color-sidebar-border)] flex items-center justify-between gap-2 shrink-0">
            {isMobileDrawer ? (
              <>
                <span className="text-xs font-semibold text-[var(--color-sidebar-muted)]">
                  Navigation
                </span>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  className="p-1.5 text-[var(--color-sidebar-muted)] hover:text-[var(--color-sidebar-foreground)] hover:bg-[var(--color-surface-hover)] rounded-lg"
                  aria-label="Fermer le menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            ) : isCompact ? (
              <button
                type="button"
                onClick={onToggleCollapse}
                title="Déplier le menu ["
                className="mx-auto p-2 text-[var(--color-sidebar-muted)] hover:text-[var(--color-sidebar-foreground)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors"
                aria-label="Déplier le menu"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium text-[var(--color-sidebar-muted)] hover:text-[var(--color-sidebar-foreground)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors"
                title="Replier le menu (touche [)"
              >
                <span className="flex items-center gap-2 whitespace-nowrap">
                  <PanelLeftClose className="w-3.5 h-3.5 shrink-0" />
                  <span>Replier le menu</span>
                </span>
                <kbd className="orcia-kbd-badge">[</kbd>
              </button>
            )}
          </div>
        ) : (
          /* Mode B: Space Context Header */
          <div className="px-3 pt-2.5 pb-2.5 border-b border-[var(--color-sidebar-border)] shrink-0 space-y-2">
            <div className="flex items-center justify-between gap-1">
              {isCompact ? (
                <button
                  type="button"
                  onClick={() => onNavigatePlatform('cockpit')}
                  title="Retour Plateforme (Cockpit)"
                  className="mx-auto p-2 text-[var(--color-sidebar-muted)] hover:text-[var(--color-sidebar-foreground)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors"
                  aria-label="Retour Plateforme"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigatePlatform('cockpit');
                      if (isMobileDrawer) onCloseMobile();
                    }}
                    className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-[var(--color-sidebar-muted)] hover:text-[var(--color-sidebar-foreground)] hover:bg-[var(--color-surface-hover)] rounded-md transition-colors whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                    <span>Retour Plateforme</span>
                  </button>
                  {isMobileDrawer ? (
                    <button
                      type="button"
                      onClick={onCloseMobile}
                      className="p-1.5 text-[var(--color-sidebar-muted)] hover:text-[var(--color-sidebar-foreground)] hover:bg-[var(--color-surface-hover)] rounded-lg"
                      aria-label="Fermer le menu"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onToggleCollapse}
                      title="Replier le menu ["
                      className="p-1.5 text-[var(--color-sidebar-muted)] hover:text-[var(--color-sidebar-foreground)] hover:bg-[var(--color-surface-hover)] rounded-md transition-colors"
                      aria-label="Replier le menu"
                    >
                      <PanelLeftClose className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}
            </div>

            {isCompact && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  title="Déplier le menu ["
                  className="p-2 text-[var(--color-sidebar-muted)] hover:text-[var(--color-sidebar-foreground)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors"
                  aria-label="Déplier le menu"
                >
                  <PanelLeftOpen className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Space Switcher Header Button */}
            {activeSpace && (
              <div className="relative" ref={switcherRef}>
                <button
                  type="button"
                  onClick={() => setSwitcherOpen((prev) => !prev)}
                  title={
                    isCompact
                      ? `${activeSpace.name} — Changer d'espace`
                      : "Changer d'espace"
                  }
                  className={`w-full flex items-center gap-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-sidebar-search-bg)] hover:bg-[var(--color-surface-hover)] hover:border-[var(--color-border-strong)] transition-colors text-left ${
                    isCompact ? 'justify-center p-2' : 'px-2.5 py-2'
                  }`}
                  aria-expanded={switcherOpen}
                >
                  <span
                    className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                      activeSpace.isPersonal
                        ? 'bg-[var(--color-surface-muted)] text-[var(--color-foreground)]'
                        : 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)]'
                    }`}
                  >
                    {activeSpace.isPersonal ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <FolderKanban className="w-3.5 h-3.5" />
                    )}
                  </span>

                  {!isCompact && (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[var(--color-sidebar-foreground)] truncate">
                          {activeSpace.name}
                        </div>
                        <div className="text-[11px] text-[var(--color-sidebar-muted)] truncate">
                          {activeSpace.isPersonal
                            ? 'Espace privé'
                            : activeSpace.billingTeam}
                        </div>
                      </div>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[var(--color-sidebar-muted)] shrink-0 transition-transform ${
                          switcherOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </>
                  )}
                </button>

                {/* Space Switcher Popover (NEVER includes "Tous mes espaces") */}
                {switcherOpen && (
                  <div
                    className={`absolute top-full mt-1.5 z-50 bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-dropdown)] overflow-hidden ${
                      isCompact ? 'left-0 w-64' : 'left-0 right-0'
                    }`}
                  >
                    <div className="p-2 border-b border-[var(--color-border)]">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={switcherSearch}
                          onChange={(e) => setSwitcherSearch(e.target.value)}
                          placeholder="Filtrer mes espaces…"
                          className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[var(--color-sidebar-search-bg)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg placeholder:text-[var(--color-muted-foreground)] focus:outline-none focus:border-[var(--color-border-focus)] focus:bg-[var(--color-surface-card)]"
                          autoFocus
                        />
                      </div>
                    </div>

                    <div className="max-h-56 overflow-y-auto p-1.5 space-y-0.5">
                      {filteredSwitcherSpaces.length === 0 ? (
                        <div className="px-2.5 py-3 text-xs text-[var(--color-muted-foreground)] text-center">
                          Aucun espace trouvé
                        </div>
                      ) : (
                        filteredSwitcherSpaces.map((sp) => {
                          const isCurrent = sp.id === activeSpace.id;
                          return (
                            <button
                              key={sp.id}
                              type="button"
                              onClick={() => {
                                onSwitchSpace(sp.id);
                                setSwitcherOpen(false);
                                if (isMobileDrawer) onCloseMobile();
                              }}
                              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                                isCurrent
                                  ? 'bg-[var(--color-sidebar-active-bg)] text-[var(--color-sidebar-active-fg)]'
                                  : 'text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)]'
                              }`}
                            >
                              {sp.isPersonal ? (
                                <Lock className="w-3.5 h-3.5 shrink-0 text-[var(--color-muted-foreground)]" />
                              ) : (
                                <FolderKanban className="w-3.5 h-3.5 shrink-0 text-[var(--color-muted-foreground)]" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-medium truncate">
                                  {sp.name}
                                </div>
                                <div className="text-[11px] text-[var(--color-muted-foreground)] truncate">
                                  {sp.isPersonal ? 'Personnel' : sp.billingTeam}
                                </div>
                              </div>
                              {isCurrent && (
                                <Check className="w-3.5 h-3.5 text-[var(--color-sidebar-active-fg)] shrink-0" />
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>

                    <div className="p-1.5 border-t border-[var(--color-border)] bg-[var(--color-surface-base)]">
                      <button
                        type="button"
                        onClick={() => {
                          setSwitcherOpen(false);
                          onOpenNewSpace();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-[var(--color-sidebar-active-fg)] hover:bg-[var(--color-sidebar-active-bg)] rounded-lg transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span>Nouvel espace</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
          {route.mode === 'platform' ? (
            <>
              {/* PLATEFORME SECTION */}
              <div>
                {!isCompact && (
                  <div className="px-2.5 mb-1.5 text-[11px] font-semibold tracking-wider text-[var(--color-sidebar-muted)] uppercase">
                    Plateforme
                  </div>
                )}
                <nav className="space-y-0.5" aria-label="Navigation plateforme">
                  {visiblePlatformNav.map((item) => {
                    const Icon = item.icon;
                    const active = route.section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onNavigatePlatform(item.id);
                          if (isMobileDrawer) onCloseMobile();
                        }}
                        title={isCompact ? item.label : undefined}
                        className={`w-full flex items-center gap-2.5 rounded-lg text-sm font-medium transition-colors ${
                          isCompact ? 'justify-center p-2.5' : 'px-2.5 py-2'
                        } ${
                          active
                            ? 'bg-[var(--color-sidebar-active-bg)] text-[var(--color-sidebar-active-fg)]'
                            : 'text-[var(--color-sidebar-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-sidebar-foreground)]'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active
                              ? 'text-[var(--color-sidebar-active-fg)]'
                              : 'text-[var(--color-sidebar-muted)]'
                          }`}
                        />
                        {!isCompact && (
                          <span className="truncate whitespace-nowrap">
                            {item.label}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="border-t border-[var(--color-sidebar-border)]" />

              {/* MES ESPACES SECTION */}
              <div>
                <div
                  className={`flex items-center mb-1.5 ${
                    isCompact ? 'justify-center' : 'justify-between px-2.5'
                  }`}
                >
                  {!isCompact && (
                    <span className="text-[11px] font-semibold tracking-wider text-[var(--color-sidebar-muted)] uppercase">
                      Mes Espaces
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={onOpenNewSpace}
                    title="Créer un nouvel espace"
                    className="p-1 text-[var(--color-sidebar-muted)] hover:text-[var(--color-sidebar-active-fg)] hover:bg-[var(--color-sidebar-active-bg)] rounded-md transition-colors"
                    aria-label="Nouvel espace"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {!isCompact && showSidebarSpaceSearch && (
                  <div className="px-1 mb-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[var(--color-sidebar-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={spaceSearch}
                        onChange={(e) => setSpaceSearch(e.target.value)}
                        placeholder="Filtrer les espaces…"
                        className="w-full pl-7 pr-2.5 py-1.5 text-xs bg-[var(--color-sidebar-search-bg)] text-[var(--color-sidebar-foreground)] border border-[var(--color-sidebar-border)] rounded-lg placeholder:text-[var(--color-sidebar-muted)] focus:bg-[var(--color-surface-card)] focus:border-[var(--color-border-focus)] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <nav className="space-y-0.5" aria-label="Mes espaces">
                  {/* Pinned Personal Space */}
                  {personalSpace && (
                    <button
                      type="button"
                      onClick={() => {
                        onEnterSpace(personalSpace.id, 'assistant');
                        if (isMobileDrawer) onCloseMobile();
                      }}
                      title={isCompact ? personalSpace.name : undefined}
                      className={`w-full flex items-center gap-2.5 rounded-lg text-sm font-medium text-[var(--color-sidebar-foreground)] hover:bg-[var(--color-surface-hover)] transition-colors ${
                        isCompact ? 'justify-center p-2.5' : 'px-2.5 py-2'
                      }`}
                    >
                      <Lock className="w-4 h-4 shrink-0 text-[var(--color-sidebar-muted)]" />
                      {!isCompact && (
                        <span className="truncate whitespace-nowrap">
                          {personalSpace.name}
                        </span>
                      )}
                    </button>
                  )}

                  {/* Team Spaces */}
                  {filteredTeamSpaces.map((sp) => {
                    const pendingCount = pendingReviewsBySpace[sp.id] ?? 0;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => {
                          onEnterSpace(sp.id, 'assistant');
                          if (isMobileDrawer) onCloseMobile();
                        }}
                        title={
                          isCompact
                            ? `${sp.name} (${sp.billingTeam})`
                            : undefined
                        }
                        className={`w-full flex items-center gap-2.5 rounded-lg text-sm font-medium text-[var(--color-sidebar-foreground)] hover:bg-[var(--color-surface-hover)] transition-colors ${
                          isCompact ? 'justify-center p-2.5' : 'px-2.5 py-2'
                        }`}
                      >
                        <FolderKanban className="w-4 h-4 shrink-0 text-[var(--color-sidebar-muted)]" />
                        {!isCompact && (
                          <>
                            <span className="truncate flex-1 text-left">
                              {sp.name}
                            </span>
                            {pendingCount > 0 && (
                              <span className="text-[11px] font-medium tabular-nums px-1.5 py-0.5 rounded bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)] border border-[var(--color-arbitration-amber)]/30">
                                {pendingCount}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}

                  {!isCompact &&
                    showSidebarSpaceSearch &&
                    filteredTeamSpaces.length === 0 && (
                      <p className="px-2.5 py-2 text-xs text-[var(--color-sidebar-muted)]">
                        Aucun espace d'équipe trouvé
                      </p>
                    )}
                </nav>
              </div>
            </>
          ) : (
            /* MODE B — SPACE NAVIGATION */
            <>
              <div>
                {!isCompact && (
                  <div className="px-2.5 mb-1.5 text-[11px] font-semibold tracking-wider text-[var(--color-sidebar-muted)] uppercase">
                    Mon Travail
                  </div>
                )}
                <nav className="space-y-0.5" aria-label="Mon Travail">
                  {spaceWorkItems.map((item) => {
                    const Icon = item.icon;
                    const active = route.section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onNavigateSpaceSection(item.id);
                          if (isMobileDrawer) onCloseMobile();
                        }}
                        title={
                          isCompact
                            ? [
                                item.label,
                                item.badge !== undefined
                                  ? item.badgeTitle ?? `(${item.badge})`
                                  : null,
                                item.hasUnreadDot
                                  ? 'Changement d’état depuis votre dernière visite'
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')
                            : undefined
                        }
                        className={`w-full flex items-center gap-2.5 rounded-lg text-sm font-medium transition-colors relative ${
                          isCompact ? 'justify-center p-2.5' : 'px-2.5 py-2'
                        } ${
                          active
                            ? 'bg-[var(--color-sidebar-active-bg)] text-[var(--color-sidebar-active-fg)]'
                            : 'text-[var(--color-sidebar-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-sidebar-foreground)]'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active
                              ? 'text-[var(--color-sidebar-active-fg)]'
                              : 'text-[var(--color-sidebar-muted)]'
                          }`}
                        />
                        {!isCompact && (
                          <>
                            <span className="truncate flex-1 text-left">
                              {item.label}
                            </span>
                            {(item.hasUnreadDot || item.badge !== undefined) && (
                              <span className="flex items-center gap-1.5 shrink-0">
                                {item.hasUnreadDot && (
                                  <span
                                    className="w-2 h-2 rounded-full bg-[var(--color-primary-cobalt)] shrink-0"
                                    title="Changement d’état d’un processus depuis votre dernière visite"
                                    aria-label="Changement d’état non lu"
                                  />
                                )}
                                {item.badge !== undefined && (
                                  <span
                                    title={item.badgeTitle}
                                    className={`text-[11px] font-medium tabular-nums px-1.5 py-0.5 rounded ${
                                      item.badgeTone === 'amber'
                                        ? 'bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)] border border-[var(--color-arbitration-amber)]/30'
                                        : active
                                          ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)]'
                                          : 'bg-[var(--color-surface-muted)] text-[var(--color-muted-foreground)]'
                                    }`}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                              </span>
                            )}
                          </>
                        )}
                        {isCompact && item.hasUnreadDot && (
                          <span
                            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--color-primary-cobalt)]"
                            aria-label="Changement d’état non lu"
                          />
                        )}
                        {isCompact &&
                          item.badge !== undefined &&
                          item.badgeTone === 'amber' && (
                            <span
                              className={`absolute right-1.5 w-2 h-2 rounded-full bg-[var(--color-arbitration-amber)] ${
                                item.hasUnreadDot ? 'bottom-1.5' : 'top-1.5'
                              }`}
                              aria-label={item.badgeTitle}
                            />
                          )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="border-t border-[var(--color-sidebar-border)]" />

              <div>
                {!isCompact && (
                  <div className="px-2.5 mb-1.5 text-[11px] font-semibold tracking-wider text-[var(--color-sidebar-muted)] uppercase">
                    Configuration
                  </div>
                )}
                <nav
                  className="space-y-0.5"
                  aria-label="Configuration de l'espace"
                >
                  {spaceConfigItems.map((item) => {
                    const Icon = item.icon;
                    const active = route.section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onNavigateSpaceSection(item.id);
                          if (isMobileDrawer) onCloseMobile();
                        }}
                        title={
                          isCompact
                            ? item.badge !== undefined
                              ? `${item.label} (${item.badge})`
                              : item.label
                            : undefined
                        }
                        className={`w-full flex items-center gap-2.5 rounded-lg text-sm font-medium transition-colors ${
                          isCompact ? 'justify-center p-2.5' : 'px-2.5 py-2'
                        } ${
                          active
                            ? 'bg-[var(--color-sidebar-active-bg)] text-[var(--color-sidebar-active-fg)]'
                            : 'text-[var(--color-sidebar-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-sidebar-foreground)]'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active
                              ? 'text-[var(--color-sidebar-active-fg)]'
                              : 'text-[var(--color-sidebar-muted)]'
                          }`}
                        />
                        {!isCompact && (
                          <>
                            <span className="truncate flex-1 text-left">
                              {item.label}
                            </span>
                            {item.badge !== undefined && (
                              <span
                                className={`text-[11px] font-medium tabular-nums px-1.5 py-0.5 rounded ${
                                  active
                                    ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)]'
                                    : 'bg-[var(--color-surface-muted)] text-[var(--color-muted-foreground)]'
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>
            </>
          )}
        </div>

        {/* STICKY SIDEBAR FOOTER: User Identity + Live Demo Role Switcher */}
        <div
          className="p-2.5 border-t border-[var(--color-sidebar-border)] bg-[var(--color-sidebar-bg)] shrink-0 relative"
          ref={roleRef}
        >
          <button
            type="button"
            onClick={() => setRoleMenuOpen((prev) => !prev)}
            title={
              isCompact
                ? `${CURRENT_USER.name} — ${role} (Changer de rôle)`
                : 'Changer de rôle de démonstration'
            }
            className={`w-full flex items-center gap-2.5 rounded-lg hover:bg-[var(--color-surface-hover)] transition-colors text-left ${
              isCompact ? 'justify-center p-1.5' : 'px-2 py-2'
            }`}
            aria-expanded={roleMenuOpen}
          >
            <span className="w-8 h-8 rounded-full bg-[var(--color-primary-cobalt)] text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {CURRENT_USER.initials}
            </span>
            {!isCompact && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[var(--color-sidebar-foreground)] truncate">
                  {CURRENT_USER.name}
                </div>
                <div className="text-[11px] text-[var(--color-sidebar-muted)] truncate">
                  {role}
                </div>
              </div>
            )}
          </button>

          {roleMenuOpen && (
            <div
              className={`absolute bottom-full mb-2 z-50 bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-dropdown)] overflow-hidden ${
                isCompact ? 'left-2 w-72' : 'left-2 right-2'
              }`}
            >
              <div className="px-3.5 py-2.5 border-b border-[var(--color-border)] bg-[var(--color-surface-base)]">
                <div className="text-xs font-semibold text-[var(--color-foreground)]">
                  Aperçu par rôle (Démo)
                </div>
                <div className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5">
                  Basculez instantanément les droits et l’interface
                </div>
              </div>
              <div className="p-1.5 space-y-0.5">
                {ROLES.map((item) => {
                  const selected = role === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => {
                        onChangeRole(item.value);
                        setRoleMenuOpen(false);
                      }}
                      className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                        selected
                          ? 'bg-[var(--color-sidebar-active-bg)] text-[var(--color-sidebar-active-fg)]'
                          : 'text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold leading-snug">
                          {item.value}
                        </div>
                        <div className="text-[11px] text-[var(--color-muted-foreground)] leading-snug mt-0.5">
                          {item.description}
                        </div>
                      </div>
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-[var(--color-sidebar-active-fg)] shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Single Contextual Sidebar (240px <-> 64px) */}
      <aside
        className={`hidden md:block shrink-0 h-full transition-[width] duration-200 ease-out ${
          collapsed ? 'w-16' : 'w-[240px]'
        }`}
        aria-label="Menu principal"
      >
        {renderSidebarInner(false)}
      </aside>

      {/* Mobile Slide-Over Drawer (<768px) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu mobile"
        >
          <div
            className="fixed inset-0 bg-[var(--color-modal-backdrop)] backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative w-[260px] max-w-[85vw] h-full z-10 shadow-2xl">
            {renderSidebarInner(true)}
          </div>
        </div>
      )}
    </>
  );
}
