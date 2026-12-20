import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Copy,
  LayoutGrid,
  List,
  MessageSquare,
  Package,
  Search,
  X,
} from 'lucide-react';
import { Agent, Pack, Space, SpaceSection, UserRole } from '../../types';
import { canManageSpace } from '../../data/mockData';
import { OrciaButton, OrciaTooltip, StatusBadge } from '../../design-system';
import { OrciaIntegratedPageHeader } from '../../proposals/primitives/OrciaIntegratedPageHeader';

interface AgentsViewProps {
  space: Space;
  role: UserRole;
  packs: Pack[];
  agents: Agent[];
  onUseInAssistant: (agent: Agent) => void;
  onNavigateSpaceSection: (section: SpaceSection) => void;
  onCopyRequest: (text: string, toastMessage: string) => void;
}

type ViewMode = 'cards' | 'list';

export function AgentsView({
  space,
  role,
  packs,
  agents,
  onUseInAssistant,
  onNavigateSpaceSection,
  onCopyRequest,
}: AgentsViewProps) {
  const canManage = canManageSpace(role, space);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPackId, setSelectedPackId] = useState<string>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');

  useEffect(() => {
    setSearchQuery('');
    setSelectedPackId('all');
  }, [space.id]);

  const activeAgents = useMemo(
    () => agents.filter((a) => space.activePackIds.includes(a.packId)),
    [agents, space.activePackIds]
  );

  const activePacks = useMemo(
    () => packs.filter((p) => space.activePackIds.includes(p.id)),
    [packs, space.activePackIds]
  );

  const getPackName = (packId: string) =>
    packs.find((p) => p.id === packId)?.name ?? 'Pack';

  const filteredAgents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeAgents.filter((agent) => {
      if (selectedPackId !== 'all' && agent.packId !== selectedPackId) {
        return false;
      }
      if (!q) return true;
      return (
        agent.name.toLowerCase().includes(q) ||
        agent.slug.toLowerCase().includes(q) ||
        agent.roleTitle.toLowerCase().includes(q) ||
        agent.description.toLowerCase().includes(q) ||
        agent.capabilities.some((c) => c.toLowerCase().includes(q)) ||
        getPackName(agent.packId).toLowerCase().includes(q)
      );
    });
  }, [activeAgents, selectedPackId, searchQuery, packs]);

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="agents"
        title="Agents"
        subtitle="Agents spécialisés mis à disposition par les packs actifs"
        secondaryActions={
          canManage ? (
            <OrciaButton
              variant="secondary"
              size="sm"
              onClick={() => onNavigateSpaceSection('packs')}
            >
              <Package className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)]" />
              <span>Gérer les packs</span>
            </OrciaButton>
          ) : undefined
        }
      />

      {/* Filter & Search Toolbar */}
      {activeAgents.length > 0 && (
        <div className="px-6 py-3 bg-[var(--color-surface-base)] border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 flex-wrap flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un agent, un @slug, une compétence…"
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

            {activePacks.length > 1 && (
              <div className="inline-flex items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-card)] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedPackId('all')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                    selectedPackId === 'all'
                      ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)]'
                      : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                  }`}
                >
                  Tous les packs
                </button>
                {activePacks.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => setSelectedPackId(pack.id)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                      selectedPackId === pack.id
                        ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)]'
                        : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                    }`}
                  >
                    {pack.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums">
              {filteredAgents.length} agent{filteredAgents.length > 1 ? 's' : ''} actif
              {filteredAgents.length > 1 ? 's' : ''}
            </span>

            <div
              role="group"
              aria-label="Mode d’affichage des agents"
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
      )}

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto">
          {activeAgents.length === 0 ? (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-6 py-12 text-center max-w-xl mx-auto space-y-4 shadow-[var(--shadow-card)]">
              <div className="w-11 h-11 rounded-xl bg-[var(--color-surface-muted)] text-[var(--color-muted-foreground)] flex items-center justify-center mx-auto">
                <Package className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-[var(--color-foreground)]">
                  Aucun pack activé sur cet espace
                </h2>
                <p className="text-sm text-[var(--color-muted-foreground)] leading-relaxed">
                  {canManage
                    ? 'Activez un ou plusieurs packs métiers pour rendre leurs agents spécialisés disponibles dans cet espace.'
                    : "Aucun pack activé sur cet espace. En attente d'un Responsable d'Équipe."}
                </p>
              </div>
              <div className="pt-1 flex justify-center">
                {canManage ? (
                  <OrciaButton
                    variant="primary"
                    size="sm"
                    onClick={() => onNavigateSpaceSection('packs')}
                  >
                    <span>Activer des packs</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </OrciaButton>
                ) : (
                  <OrciaButton
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      onCopyRequest(
                        `Bonjour, aucun pack n'est activé sur l'espace « ${space.name} » dans ORCIA. Pourriez-vous activer les packs nécessaires ? Merci.`,
                        'Demande copiée pour votre Responsable d’Équipe.'
                      )
                    }
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copier la demande</span>
                  </OrciaButton>
                )}
              </div>
            </div>
          ) : filteredAgents.length === 0 ? (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)] shadow-[var(--shadow-card)]">
              Aucun agent ne correspond à vos filtres.
            </div>
          ) : viewMode === 'cards' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredAgents.map((agent) => (
                <article
                  key={agent.id}
                  className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-5 shadow-[var(--shadow-card)] flex flex-col justify-between gap-4 hover:border-[var(--color-badge-cobalt-border)] transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-[var(--color-badge-cobalt-bg)] text-[var(--color-primary-cobalt)] flex items-center justify-center shrink-0">
                          <Bot className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <h2 className="text-sm font-semibold text-[var(--color-foreground)] truncate">
                            {agent.name}
                          </h2>
                          <div className="text-xs text-[var(--color-muted-foreground)] font-mono truncate">
                            @{agent.slug}
                          </div>
                        </div>
                      </div>
                      <StatusBadge
                        label={getPackName(agent.packId)}
                        tone="neutral"
                      />
                    </div>

                    <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                      {agent.description}
                    </p>

                    <div className="text-[11px] text-[var(--color-muted-foreground)] flex flex-wrap items-center gap-x-1.5 gap-y-1">
                      {agent.capabilities.map((cap, idx) => (
                        <span
                          key={cap}
                          className="inline-flex items-center gap-1.5"
                        >
                          {idx > 0 && <span aria-hidden="true">·</span>}
                          <span>{cap}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3.5 border-t border-[var(--color-border)] flex items-center justify-between gap-3">
                    <span className="text-xs text-[var(--color-muted-foreground)] truncate">
                      {agent.roleTitle}
                    </span>
                    <OrciaButton
                      variant="secondary"
                      size="sm"
                      onClick={() => onUseInAssistant(agent)}
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)]" />
                      <span>Mon Assistant</span>
                    </OrciaButton>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      <th className="py-3 px-4">Agent</th>
                      <th className="py-3 px-3 whitespace-nowrap">Rôle</th>
                      <th className="py-3 px-3 whitespace-nowrap">Pack</th>
                      <th className="py-3 px-4">Compétences</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] text-xs">
                    {filteredAgents.map((agent) => (
                      <tr
                        key={agent.id}
                        className="hover:bg-[var(--color-surface-hover)] transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-lg bg-[var(--color-badge-cobalt-bg)] text-[var(--color-primary-cobalt)] flex items-center justify-center shrink-0 mt-0.5">
                              <Bot className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold text-[var(--color-foreground)]">
                                  {agent.name}
                                </span>
                                <span className="text-[11px] font-mono text-[var(--color-muted-foreground)]">
                                  @{agent.slug}
                                </span>
                              </div>
                              <p className="text-[11px] text-[var(--color-muted-foreground)] leading-relaxed mt-0.5 line-clamp-2 max-w-md">
                                {agent.description}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-[var(--color-foreground)]">
                          {agent.roleTitle}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <StatusBadge
                            label={getPackName(agent.packId)}
                            tone="neutral"
                          />
                        </td>
                        <td className="py-3 px-4 text-[11px] text-[var(--color-muted-foreground)]">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            {agent.capabilities.map((cap, idx) => (
                              <span
                                key={cap}
                                className="inline-flex items-center gap-1.5"
                              >
                                {idx > 0 && <span aria-hidden="true">·</span>}
                                <span>{cap}</span>
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <OrciaTooltip content="Utiliser dans Mon Assistant">
                            <button
                              type="button"
                              onClick={() => onUseInAssistant(agent)}
                              aria-label={`Utiliser ${agent.name} dans Mon Assistant`}
                              className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-primary-cobalt)] border border-[var(--color-border)] hover:border-[var(--color-primary-cobalt)]/50 hover:bg-[var(--color-badge-cobalt-bg)] transition-colors"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                          </OrciaTooltip>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
