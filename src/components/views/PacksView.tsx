import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  ChevronDown,
  ChevronRight,
  Copy,
  Database,
  LayoutGrid,
  List,
  Lock,
  Plug,
  Power,
  PowerOff,
  Search,
  Workflow,
  X,
} from 'lucide-react';
import {
  Agent,
  Pack,
  ProcessDef,
  Space,
  SpaceSection,
  UserRole,
} from '../../types';
import {
  BUILTIN_PACK_RUNTIMES,
  FEDERATED_RESOURCES,
  canManageSpace,
  getMissingSourcesForPack,
} from '../../data/mockData';
import {
  OrciaButton,
  OrciaTabStrip,
  OrciaTooltip,
  StatusBadge,
} from '../../design-system';
import { OrciaIntegratedPageHeader } from '../../proposals/primitives/OrciaIntegratedPageHeader';

interface PacksViewProps {
  space: Space;
  role: UserRole;
  packs: Pack[];
  agents: Agent[];
  processes: ProcessDef[];
  onTogglePack: (spaceId: string, packId: string) => void;
  onNavigateSpaceSection: (section: SpaceSection) => void;
  onCopyRequest: (text: string, toastMessage: string) => void;
}

type PacksTab = 'all' | 'active' | 'available';
type ViewMode = 'cards' | 'list';

export function PacksView({
  space,
  role,
  packs,
  agents,
  processes,
  onTogglePack,
  onNavigateSpaceSection,
  onCopyRequest,
}: PacksViewProps) {
  const canManage = canManageSpace(role, space);
  const [activeTab, setActiveTab] = useState<PacksTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [federatedOpen, setFederatedOpen] = useState(false);

  useEffect(() => {
    setActiveTab('all');
    setSearchQuery('');
  }, [space.id]);

  const activeCount = useMemo(
    () => packs.filter((p) => space.activePackIds.includes(p.id)).length,
    [packs, space.activePackIds]
  );
  const availableCount = packs.length - activeCount;

  const filteredPacks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return packs.filter((pack) => {
      const isActive = space.activePackIds.includes(pack.id);
      if (activeTab === 'active' && !isActive) return false;
      if (activeTab === 'available' && isActive) return false;
      if (!q) return true;
      return (
        pack.name.toLowerCase().includes(q) ||
        pack.category.toLowerCase().includes(q) ||
        pack.description.toLowerCase().includes(q) ||
        pack.requiredSources.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [packs, space.activePackIds, activeTab, searchQuery]);

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="pack"
        title="Packs"
        subtitle="Activez des packs métiers pour débloquer instantanément leurs agents et processus"
        tabs={
          <OrciaTabStrip<PacksTab>
            ariaLabel="Statuts des packs"
            variant="underline"
            activeTabId={activeTab}
            onSelectTab={setActiveTab}
            tabs={[
              {
                key: 'all',
                label: 'Tous',
                icon: 'pack',
                count: packs.length,
              },
              {
                key: 'active',
                label: 'Actifs',
                icon: 'check',
                count: activeCount,
              },
              {
                key: 'available',
                label: 'Disponibles',
                icon: 'plus',
                count: availableCount,
              },
            ]}
          />
        }
      />

      {/* Search Toolbar */}
      <div className="px-6 py-3 bg-[var(--color-surface-base)] border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un pack, une catégorie, une source…"
            className="w-full pl-9 pr-8 py-1.5 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg placeholder:text-[var(--color-muted-foreground)] focus:outline-none focus:border-[var(--color-border-focus)]"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              title="Effacer la recherche"
              aria-label="Effacer la recherche"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums">
            {activeCount} / {packs.length} pack(s) actif(s)
          </span>

          <div
            role="group"
            aria-label="Mode d’affichage des packs"
            className="inline-flex items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-card)] p-0.5 text-xs"
          >
            <OrciaTooltip content="Vue cartes">
              <button
                type="button"
                aria-pressed={viewMode === 'cards'}
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)]'
                    : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cartes</span>
              </button>
            </OrciaTooltip>
            <OrciaTooltip content="Vue liste">
              <button
                type="button"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)]'
                    : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Liste</span>
              </button>
            </OrciaTooltip>
          </div>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto space-y-5">
          {/* Built-in Runtime Extensions Strip (ORCIA screenshot) */}
          <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-4 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            {BUILTIN_PACK_RUNTIMES.map((rt) => (
              <div key={rt.id} className="inline-flex items-center gap-2">
                <StatusBadge
                  label={rt.tier}
                  tone={rt.tier === 'TIER_1_REACT' ? 'emerald' : 'amber'}
                  monospace
                />
                <span className="font-mono text-[11px] font-semibold text-[var(--color-foreground)]">
                  {rt.runtimeId}
                </span>
                <span className="text-[11px] text-[var(--color-muted-foreground)]">
                  Portées : {rt.scopes}
                </span>
              </div>
            ))}
          </div>

          {/* Read-only notice for Contributor in Team Space */}
          {!canManage && (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-[var(--color-muted-foreground)]">
                <Lock className="w-4 h-4 text-[var(--color-muted-foreground)] shrink-0" />
                <span>
                  Mode consultation : l’activation ou la désactivation des packs sur un espace d’équipe est réservée au Responsable d’Équipe ou à l’Administrateur de plateforme.
                </span>
              </div>
              <OrciaButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  onCopyRequest(
                    `Bonjour, pourriez-vous activer un pack supplémentaire sur l'espace « ${space.name} » dans ORCIA ? Merci.`,
                    'Demande copiée pour votre Responsable d’Équipe.'
                  )
                }
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copier la demande</span>
              </OrciaButton>
            </div>
          )}

          {/* Pack Cards Grid or List Table */}
          {filteredPacks.length === 0 ? (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)] shadow-[var(--shadow-card)]">
              Aucun pack ne correspond à vos filtres.
            </div>
          ) : viewMode === 'cards' ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {filteredPacks.map((pack) => {
                const isActive = space.activePackIds.includes(pack.id);
                const missingSources = getMissingSourcesForPack(pack, space);
                const packAgents = agents.filter((a) =>
                  pack.agentIds.includes(a.id)
                );
                const packProcesses = processes.filter((p) =>
                  pack.processIds.includes(p.id)
                );

                return (
                  <article
                    key={pack.id}
                    className={`bg-[var(--color-surface-card)] rounded-xl border p-5 flex flex-col justify-between gap-5 shadow-[var(--shadow-card)] transition-colors ${
                      isActive
                        ? 'border-[var(--color-badge-cobalt-border)]'
                        : 'border-[var(--color-border)]'
                    }`}
                  >
                    <div className="space-y-4">
                      {/* Top Meta Badges Row (Système · v2.x · Priorité #1 · Actif/Inactif) */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="inline-flex items-center gap-1.5 flex-wrap">
                          <StatusBadge
                            label={pack.origin ?? 'Système'}
                            tone="neutral"
                          />
                          <StatusBadge
                            label={`v${pack.version}`}
                            tone="cyan"
                            monospace
                          />
                          {isActive && pack.priority && (
                            <StatusBadge
                              label={`Priorité #${pack.priority}`}
                              tone="cobalt"
                            />
                          )}
                        </div>

                        {isActive && missingSources.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => onNavigateSpaceSection('sources')}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--color-arbitration-bg)] border border-[var(--color-arbitration-amber)]/35 text-[var(--color-arbitration-amber)] text-[11px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
                          >
                            <AlertTriangle className="w-3 h-3" />
                            <span>Sources à relier →</span>
                          </button>
                        ) : (
                          <StatusBadge
                            label={isActive ? 'Actif' : 'Inactif'}
                            tone={isActive ? 'emerald' : 'neutral'}
                          />
                        )}
                      </div>

                      {/* Title & Description */}
                      <div className="space-y-1">
                        <h2 className="text-base font-semibold text-[var(--color-foreground)]">
                          {pack.name}
                        </h2>
                        <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                          {pack.description}
                        </p>
                      </div>

                      {/* Counts + Expected Sources */}
                      <div className="space-y-3 pt-3 border-t border-[var(--color-border)] text-xs">
                        <div className="flex items-center gap-4 text-[var(--color-foreground)] font-medium tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <Bot className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                            {packAgents.length} agent(s)
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Workflow className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                            {packProcesses.length} processus
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-foreground)]">
                              <Database className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                              <span>Sources attendues</span>
                            </span>
                            {pack.connectorMode === 'Connecteur optionnel libre' && (
                              <StatusBadge
                                label="Connecteur optionnel libre"
                                tone="amber"
                              />
                            )}
                          </div>

                          {pack.sourceDescriptions &&
                          pack.sourceDescriptions.length > 0 ? (
                            <ul className="space-y-1 text-[11px] text-[var(--color-muted-foreground)] leading-relaxed">
                              {pack.sourceDescriptions.map((desc) => (
                                <li key={desc}>{desc}</li>
                              ))}
                            </ul>
                          ) : null}

                          <div className="text-[11px] text-[var(--color-muted-foreground)] flex flex-wrap items-center gap-x-1.5 gap-y-1 pt-0.5">
                            {pack.requiredSources.map((req, idx) => {
                              const isMissing = missingSources.includes(req);
                              return (
                                <span
                                  key={req}
                                  className="inline-flex items-center gap-1"
                                >
                                  {idx > 0 && (
                                    <span className="text-[var(--color-border-strong)]">
                                      ·
                                    </span>
                                  )}
                                  <span
                                    className={
                                      isActive && isMissing
                                        ? 'text-[var(--color-arbitration-amber)] font-medium'
                                        : 'text-[var(--color-muted-foreground)]'
                                    }
                                  >
                                    {req}
                                    {isActive && isMissing ? ' (à relier)' : ''}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Footer Actions: Version · Connecteurs · Activer/Désactiver */}
                    <div className="pt-4 border-t border-[var(--color-border)] flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-[var(--color-muted-foreground)] tabular-nums">
                        v{pack.version}
                      </span>

                      <div className="inline-flex items-center gap-2">
                        <OrciaButton
                          variant="secondary"
                          size="sm"
                          onClick={() => onNavigateSpaceSection('sources')}
                        >
                          <Plug className="w-3 h-3" />
                          <span>Connecteurs</span>
                        </OrciaButton>
                        <OrciaButton
                          variant={isActive ? 'secondary' : 'primary'}
                          size="sm"
                          disabled={!canManage}
                          onClick={() => onTogglePack(space.id, pack.id)}
                        >
                          {isActive ? 'Désactiver' : 'Activer'}
                        </OrciaButton>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      <th className="py-3 px-4">Pack</th>
                      <th className="py-3 px-3 whitespace-nowrap">Contenu</th>
                      <th className="py-3 px-4">Sources attendues</th>
                      <th className="py-3 px-3 whitespace-nowrap">Statut</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] text-xs">
                    {filteredPacks.map((pack) => {
                      const isActive = space.activePackIds.includes(pack.id);
                      const missingSources = getMissingSourcesForPack(pack, space);
                      const packAgents = agents.filter((a) =>
                        pack.agentIds.includes(a.id)
                      );
                      const packProcesses = processes.filter((p) =>
                        pack.processIds.includes(p.id)
                      );

                      return (
                        <tr
                          key={pack.id}
                          className="hover:bg-[var(--color-surface-hover)] transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-[var(--color-foreground)]">
                                {pack.name}
                              </span>
                              <StatusBadge
                                label={`v${pack.version}`}
                                tone="cyan"
                                monospace
                              />
                              <StatusBadge
                                label={pack.origin ?? 'Système'}
                                tone="neutral"
                              />
                              {isActive && pack.priority && (
                                <StatusBadge
                                  label={`Priorité #${pack.priority}`}
                                  tone="cobalt"
                                />
                              )}
                            </div>
                            <p className="text-[11px] text-[var(--color-muted-foreground)] leading-relaxed mt-0.5 line-clamp-2 max-w-lg">
                              {pack.description}
                            </p>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                            <div className="inline-flex items-center gap-3">
                              <span className="inline-flex items-center gap-1">
                                <Bot className="w-3.5 h-3.5" />
                                {packAgents.length}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Workflow className="w-3.5 h-3.5" />
                                {packProcesses.length}
                              </span>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px]">
                              {pack.requiredSources.map((req, idx) => {
                                const isMissing = missingSources.includes(req);
                                return (
                                  <span
                                    key={req}
                                    className="inline-flex items-center gap-1"
                                  >
                                    {idx > 0 && (
                                      <span className="text-[var(--color-border-strong)]">
                                        ·
                                      </span>
                                    )}
                                    <span
                                      className={
                                        isActive && isMissing
                                          ? 'text-[var(--color-arbitration-amber)] font-medium'
                                          : 'text-[var(--color-muted-foreground)]'
                                      }
                                    >
                                      {req}
                                      {isActive && isMissing ? ' (à relier)' : ''}
                                    </span>
                                  </span>
                                );
                              })}
                              {pack.connectorMode === 'Connecteur optionnel libre' && (
                                <StatusBadge
                                  label="Connecteur optionnel libre"
                                  tone="amber"
                                />
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            {isActive && missingSources.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => onNavigateSpaceSection('sources')}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--color-arbitration-bg)] border border-[var(--color-arbitration-amber)]/35 text-[var(--color-arbitration-amber)] text-[11px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
                              >
                                <AlertTriangle className="w-3 h-3" />
                                <span>Sources à relier →</span>
                              </button>
                            ) : (
                              <StatusBadge
                                label={isActive ? 'Actif' : 'Inactif'}
                                tone={isActive ? 'emerald' : 'neutral'}
                              />
                            )}
                          </td>

                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <OrciaTooltip content="Configurer les connecteurs">
                                <button
                                  type="button"
                                  onClick={() => onNavigateSpaceSection('sources')}
                                  aria-label={`Connecteurs de ${pack.name}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-primary-cobalt)] hover:border-[var(--color-primary-cobalt)]/40 transition-colors"
                                >
                                  <Plug className="w-3.5 h-3.5" />
                                </button>
                              </OrciaTooltip>
                              <OrciaTooltip
                                content={
                                  !canManage
                                    ? 'Réservé au Responsable d’Équipe ou Administrateur'
                                    : isActive
                                      ? 'Désactiver le pack'
                                      : 'Activer le pack'
                                }
                              >
                                <button
                                  type="button"
                                  disabled={!canManage}
                                  onClick={() => onTogglePack(space.id, pack.id)}
                                  aria-label={
                                    isActive
                                      ? `Désactiver ${pack.name}`
                                      : `Activer ${pack.name}`
                                  }
                                  className={`w-8 h-8 inline-flex items-center justify-center rounded-lg border transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                                    isActive
                                      ? 'bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border-[var(--color-border)] hover:text-[var(--color-stale-crimson)] hover:border-[var(--color-stale-crimson)]/40'
                                      : 'text-white bg-[var(--color-primary-cobalt)] border-transparent hover:bg-[var(--color-action-primary-hover)]'
                                  }`}
                                >
                                  {isActive ? (
                                    <PowerOff className="w-3.5 h-3.5" />
                                  ) : (
                                    <Power className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </OrciaTooltip>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Collapsible Catalogue des ressources fédérées (ORCIA screenshot) */}
          <section className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
            <button
              type="button"
              onClick={() => setFederatedOpen((prev) => !prev)}
              aria-expanded={federatedOpen}
              className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--color-surface-hover)] transition-colors"
            >
              <div className="inline-flex items-center gap-2">
                {federatedOpen ? (
                  <ChevronDown className="w-4 h-4 text-[var(--color-muted-foreground)]" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-[var(--color-muted-foreground)]" />
                )}
                <span className="text-xs font-semibold text-[var(--color-foreground)]">
                  Catalogue des ressources fédérées
                </span>
                <StatusBadge
                  label={String(FEDERATED_RESOURCES.length)}
                  tone="neutral"
                  monospace
                />
              </div>
              <span className="text-xs text-[var(--color-primary-cobalt)] font-medium">
                {federatedOpen ? 'Replier' : 'Déplier'}
              </span>
            </button>

            {federatedOpen && (
              <div className="border-t border-[var(--color-border)] overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      <th className="py-2.5 px-4">Ressource fédérée</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Type</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Pack source</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Portée</th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">État</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] text-xs">
                    {FEDERATED_RESOURCES.map((res) => (
                      <tr
                        key={res.id}
                        className="hover:bg-[var(--color-surface-hover)] transition-colors"
                      >
                        <td className="py-2.5 px-4 font-medium text-[var(--color-foreground)]">
                          {res.name}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                          {res.kind}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                          {res.packName}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                          {res.scope}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <StatusBadge
                            label={res.status}
                            tone={res.status === 'Actif' ? 'emerald' : 'neutral'}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
