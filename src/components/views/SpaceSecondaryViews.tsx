import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  ArrowUpRight,
  BookMarked,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Database,
  Eye,
  FileText,
  GitBranch,
  Layers,
  Lock,
  Pencil,
  Plug,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Table2,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import {
  Deliverable,
  GlossaryLevel,
  GlossaryPromotionRequest,
  GlossaryTerm,
  Pack,
  ReviewGate,
  SourceNature,
  SourceType,
  Space,
  SpaceSection,
  SpaceSource,
  UserRole,
} from '../../types';
import {
  BILLING_TEAMS,
  canEditGlossaryLevel,
  canManageSpace,
  getDirectionForTeam,
  getGlossaryPromotionTarget,
  getMissingSourcesForPack,
  isPromotionPendingForTarget,
  isTermPresentAtTarget,
} from '../../data/mockData';
import {
  OrciaButton,
  OrciaDialog,
  OrciaTabStrip,
  OrciaTooltip,
  StatusBadge,
  type StatusBadgeTone,
} from '../../design-system';
import { OrciaIntegratedPageHeader } from '../../proposals/primitives/OrciaIntegratedPageHeader';

/* ======================== MES SOURCES VIEW ======================== */

interface SourcesViewProps {
  space: Space;
  role: UserRole;
  packs: Pack[];
  onToggleSource: (spaceId: string, sourceId: string) => void;
  onSyncSource?: (spaceId: string, sourceId: string) => void;
  onRenewReferent?: (spaceId: string, sourceId: string) => void;
  onAttachSource?: (spaceId: string, source: Omit<SpaceSource, 'id'>) => void;
  onUpdateSource?: (
    spaceId: string,
    sourceId: string,
    updates: Pick<SpaceSource, 'label' | 'target' | 'targetRef' | 'syncMode'>
  ) => void;
  onNavigateSpaceSection: (section: SpaceSection) => void;
  onCopyRequest: (text: string, toastMessage: string) => void;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'warning') => void;
}

type SourcesNatureTab = 'all' | SourceNature;

function natureIcon(nature: SourceNature) {
  switch (nature) {
    case 'Code & Contrats':
      return <Code2 className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0" />;
    case 'Backlog & Tickets':
      return <Ticket className="w-3.5 h-3.5 text-[var(--color-arbitration-amber)] shrink-0" />;
    case 'Connaissances':
      return <BookMarked className="w-3.5 h-3.5 text-[var(--color-gate-emerald)] shrink-0" />;
    case 'Schémas SQL':
      return <Table2 className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] shrink-0" />;
  }
}

export function SourcesView({
  space,
  role,
  packs,
  onToggleSource,
  onSyncSource,
  onRenewReferent,
  onAttachSource,
  onUpdateSource,
  onNavigateSpaceSection,
  onCopyRequest,
  onNotify,
}: SourcesViewProps) {
  const canManage = canManageSpace(role, space);
  const [activeTab, setActiveTab] = useState<SourcesNatureTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [connectionsModalOpen, setConnectionsModalOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<SpaceSource | null>(null);

  // Attach form state
  const [newNature, setNewNature] = useState<SourceNature>('Code & Contrats');
  const [newLabel, setNewLabel] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newRef, setNewRef] = useState('main');
  const [newSyncMode, setNewSyncMode] =
    useState<SpaceSource['syncMode']>('Sonde 24h');

  // Edit form state
  const [editLabel, setEditLabel] = useState('');
  const [editTarget, setEditTarget] = useState('');
  const [editRef, setEditRef] = useState('');
  const [editSyncMode, setEditSyncMode] =
    useState<SpaceSource['syncMode']>('Sonde 24h');

  useEffect(() => {
    setActiveTab('all');
    setSearchQuery('');
    setAttachOpen(false);
    setEditingSource(null);
  }, [space.id]);

  const missingByActivePacks = useMemo(
    () =>
      new Set(
        packs
          .filter((p) => space.activePackIds.includes(p.id))
          .flatMap((p) => getMissingSourcesForPack(p, space))
      ),
    [packs, space]
  );

  const countsByNature = useMemo(
    () => ({
      all: space.sources.length,
      Connaissances: space.sources.filter((s) => s.nature === 'Connaissances')
        .length,
      'Backlog & Tickets': space.sources.filter(
        (s) => s.nature === 'Backlog & Tickets'
      ).length,
      'Code & Contrats': space.sources.filter(
        (s) => s.nature === 'Code & Contrats'
      ).length,
      'Schémas SQL': space.sources.filter((s) => s.nature === 'Schémas SQL')
        .length,
    }),
    [space.sources]
  );

  const filteredSources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return space.sources.filter((src) => {
      if (activeTab !== 'all' && src.nature !== activeTab) return false;
      if (!q) return true;
      return (
        src.type.toLowerCase().includes(q) ||
        src.nature.toLowerCase().includes(q) ||
        src.label.toLowerCase().includes(q) ||
        src.target.toLowerCase().includes(q) ||
        (src.connector ?? '').toLowerCase().includes(q) ||
        (src.targetRef ?? '').toLowerCase().includes(q)
      );
    });
  }, [space.sources, activeTab, searchQuery]);

  const handleOpenEdit = (src: SpaceSource) => {
    setEditingSource(src);
    setEditLabel(src.label);
    setEditTarget(src.target);
    setEditRef(src.targetRef ?? '');
    setEditSyncMode(src.syncMode);
  };

  const handleConfirmAttach = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newTarget.trim()) return;
    const typeByNature: Record<SourceNature, SourceType> = {
      'Code & Contrats': 'Dépôt Git',
      'Backlog & Tickets': 'Jira',
      Connaissances: 'Confluence',
      'Schémas SQL': 'Schéma SQL',
    };
    const connectorByNature: Record<SourceNature, string> = {
      'Code & Contrats': 'GitHub / GitLab',
      'Backlog & Tickets': 'Jira Cloud',
      Connaissances: 'Confluence',
      'Schémas SQL': 'Introspection SQL',
    };
    onAttachSource?.(space.id, {
      type: typeByNature[newNature],
      nature: newNature,
      label: newLabel.trim(),
      connector: connectorByNature[newNature],
      target: newTarget.trim(),
      targetRef: newRef.trim() || undefined,
      syncMode: newSyncMode,
      freshnessStatus: 'À jour',
      freshnessDetail: 'Empreinte vérifiée',
      referentStatus: 'ok',
      gitNexusStatus: newNature === 'Code & Contrats' ? 'Indexé' : 'N/A',
      gitNexusDetail:
        newNature === 'Code & Contrats'
          ? 'AST & Graphe synchronisés · Compte de service'
          : undefined,
      connected: true,
      lastSync: 'À l’instant',
      documentsCount: 64,
    });
    setNewLabel('');
    setNewTarget('');
    setNewRef('main');
    setAttachOpen(false);
  };

  const handleConfirmEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSource || !editLabel.trim() || !editTarget.trim()) return;
    onUpdateSource?.(space.id, editingSource.id, {
      label: editLabel.trim(),
      target: editTarget.trim(),
      targetRef: editRef.trim() || undefined,
      syncMode: editSyncMode,
    });
    setEditingSource(null);
  };

  const handleCheckFreshness = () => {
    const pausedCount = space.sources.filter(
      (s) => s.connected && s.freshnessStatus === 'En pause'
    ).length;
    onNotify?.(
      pausedCount > 0
        ? `Vérification terminée : ${pausedCount} source(s) en pause nécessite(nt) un renouvellement de référent.`
        : 'Vérification terminée : toutes les sources connectées sont à jour.',
      pausedCount > 0 ? 'warning' : 'success'
    );
  };

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="books"
        title="Mes Sources"
        subtitle="Dépôts, backlogs, connaissances et schémas rattachés à cet espace"
        secondaryActions={
          <OrciaButton
            variant="secondary"
            size="sm"
            onClick={handleCheckFreshness}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Vérifier fraîcheur</span>
          </OrciaButton>
        }
        primaryAction={
          <OrciaButton
            variant="primary"
            size="sm"
            disabled={!canManage}
            onClick={() => setAttachOpen(true)}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Rattacher une Source</span>
          </OrciaButton>
        }
        tabs={
          <OrciaTabStrip<SourcesNatureTab>
            ariaLabel="Nature des sources"
            variant="underline"
            activeTabId={activeTab}
            onSelectTab={setActiveTab}
            tabs={[
              {
                key: 'all',
                label: 'Toutes',
                icon: 'books',
                count: countsByNature.all,
              },
              {
                key: 'Connaissances',
                label: 'Connaissances',
                icon: 'book',
                count: countsByNature.Connaissances,
              },
              {
                key: 'Backlog & Tickets',
                label: 'Backlog & Tickets',
                icon: 'target',
                count: countsByNature['Backlog & Tickets'],
              },
              {
                key: 'Code & Contrats',
                label: 'Code & Contrats',
                icon: 'tools',
                count: countsByNature['Code & Contrats'],
              },
              {
                key: 'Schémas SQL',
                label: 'Schémas SQL',
                icon: 'folder',
                count: countsByNature['Schémas SQL'],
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
            placeholder="Rechercher une source, un connecteur, une cible…"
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

        <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums shrink-0">
          {filteredSources.length} source{filteredSources.length > 1 ? 's' : ''} affichée
          {filteredSources.length > 1 ? 's' : ''}
        </span>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto space-y-4">
          {/* Nominative Attribution Bar (ORCIA screenshot) */}
          <div className="bg-[var(--color-badge-cobalt-bg)] border border-[var(--color-badge-cobalt-border)] rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs text-[var(--color-foreground)]">
              <Plug className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0" />
              <span>
                Attribution nominative : vos droits GitHub / GitLab s’appliquent.
              </span>
            </div>
            <OrciaButton
              variant="secondary"
              size="sm"
              onClick={() => setConnectionsModalOpen(true)}
            >
              <span>Mon Compte › Mes Connexions</span>
            </OrciaButton>
          </div>

          {missingByActivePacks.size > 0 && (
            <div className="bg-[var(--color-arbitration-bg)] border border-[var(--color-arbitration-amber)]/35 rounded-xl px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[var(--color-help-example-text)] leading-relaxed">
                <strong>Prérequis de packs actifs :</strong> reliez{' '}
                <span className="font-semibold">
                  {Array.from(missingByActivePacks).join(', ')}
                </span>{' '}
                pour lever l’indicateur « Sources à relier » sur l’écran Packs.
              </p>
              <button
                type="button"
                onClick={() => onNavigateSpaceSection('packs')}
                className="text-xs font-medium text-[var(--color-help-example-text)] hover:underline whitespace-nowrap shrink-0"
              >
                Voir les Packs →
              </button>
            </div>
          )}

          {!canManage && (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-[var(--color-muted-foreground)]">
                <Lock className="w-4 h-4 text-[var(--color-muted-foreground)] shrink-0" />
                <span>
                  La connexion de nouvelles sources sur un espace d’équipe est gérée par un Responsable d’Équipe.
                </span>
              </div>
              <OrciaButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  onCopyRequest(
                    `Bonjour, pourriez-vous connecter les sources requises sur l'espace « ${space.name} » dans ORCIA ? Merci.`,
                    'Demande copiée pour votre Responsable d’Équipe.'
                  )
                }
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copier la demande</span>
              </OrciaButton>
            </div>
          )}

          <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
            {filteredSources.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                Aucune source ne correspond à vos filtres.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      <th className="py-3 px-4 whitespace-nowrap">Nature</th>
                      <th className="py-3 px-4 min-w-[230px]">Nom / Source</th>
                      <th className="py-3 px-3 whitespace-nowrap">Connecteur</th>
                      <th className="py-3 px-3 whitespace-nowrap">Cible & Réf</th>
                      <th className="py-3 px-3 whitespace-nowrap">Mode</th>
                      <th className="py-3 px-3 whitespace-nowrap">Fraîcheur & Empreinte</th>
                      <th className="py-3 px-3 whitespace-nowrap">GitNexus (AST & Graphe)</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] text-xs">
                    {filteredSources.map((src) => {
                      const isRequested = missingByActivePacks.has(src.type);
                      const needsRenewal =
                        src.connected && src.referentStatus === 'renewal_required';

                      return (
                        <tr
                          key={src.id}
                          className="hover:bg-[var(--color-surface-hover)] transition-colors"
                        >
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5 text-[var(--color-foreground)] font-medium">
                              {natureIcon(src.nature)}
                              <span>{src.nature}</span>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-[var(--color-foreground)]">
                                {src.type}
                              </span>
                              {isRequested && !src.connected && (
                                <StatusBadge label="Requis" tone="amber" />
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--color-muted-foreground)] mt-0.5 truncate max-w-[240px]">
                              {src.label}
                            </div>
                            {needsRenewal && (
                              <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                                <StatusBadge
                                  label="Synchronisation en pause — Référent à renouveler"
                                  tone="amber"
                                />
                                {canManage && onRenewReferent && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onRenewReferent(space.id, src.id)
                                    }
                                    className="px-2 py-0.5 text-[11px] font-medium rounded-md border border-[var(--color-border)] bg-[var(--color-surface-card)] text-[var(--color-foreground)] hover:border-[var(--color-primary-cobalt)] hover:text-[var(--color-primary-cobalt)] transition-colors whitespace-nowrap"
                                  >
                                    Renouveler le référent
                                  </button>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                            {src.connector ?? '—'}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-mono text-[11px] text-[var(--color-foreground)] truncate max-w-[160px]">
                              {src.target}
                            </div>
                            {src.targetRef && (
                              <div className="inline-flex items-center gap-1 text-[10px] text-[var(--color-muted-foreground)] mt-0.5">
                                <GitBranch className="w-2.5 h-2.5" />
                                <span>{src.targetRef}</span>
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <StatusBadge label={src.syncMode} tone="neutral" />
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <StatusBadge
                              label={
                                src.freshnessStatus === 'En pause'
                                  ? 'En pause — Renouvellement'
                                  : src.freshnessStatus
                              }
                              tone={
                                src.freshnessStatus === 'À jour'
                                  ? 'emerald'
                                  : src.freshnessStatus === 'En pause'
                                    ? 'amber'
                                    : 'neutral'
                              }
                            />
                            {src.lastSync && (
                              <div className="text-[10px] text-[var(--color-muted-foreground)] tabular-nums mt-0.5">
                                {src.lastSync}
                                {src.documentsCount
                                  ? ` · ${src.documentsCount} élém.`
                                  : ''}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            {src.gitNexusStatus === 'N/A' ||
                            !src.gitNexusStatus ? (
                              <span className="text-[var(--color-muted-foreground)]">
                                —
                              </span>
                            ) : (
                              <div>
                                <StatusBadge
                                  label={
                                    src.gitNexusStatus === 'En pause'
                                      ? 'En pause — Jeton à renouveler'
                                      : 'AST & Graphe indexé'
                                  }
                                  tone={
                                    src.gitNexusStatus === 'Indexé'
                                      ? 'cobalt'
                                      : 'amber'
                                  }
                                />
                                {src.gitNexusDetail && (
                                  <div className="text-[10px] text-[var(--color-muted-foreground)] mt-0.5">
                                    Compte de service
                                  </div>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <OrciaTooltip
                                content={
                                  src.connected
                                    ? 'Synchroniser maintenant'
                                    : 'Connecter et synchroniser'
                                }
                              >
                                <button
                                  type="button"
                                  disabled={!canManage}
                                  onClick={() =>
                                    src.connected && onSyncSource
                                      ? onSyncSource(space.id, src.id)
                                      : onToggleSource(space.id, src.id)
                                  }
                                  aria-label={`Synchroniser ${src.type}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:border-[var(--color-primary-cobalt)] hover:text-[var(--color-primary-cobalt)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                </button>
                              </OrciaTooltip>

                              <OrciaTooltip content="Modifier la source">
                                <button
                                  type="button"
                                  disabled={!canManage}
                                  onClick={() => handleOpenEdit(src)}
                                  aria-label={`Modifier ${src.type}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              </OrciaTooltip>

                              <OrciaTooltip
                                content={
                                  src.connected
                                    ? 'Déconnecter la source'
                                    : 'Source déjà déconnectée'
                                }
                              >
                                <button
                                  type="button"
                                  disabled={!canManage || !src.connected}
                                  onClick={() => onToggleSource(space.id, src.id)}
                                  aria-label={`Déconnecter ${src.type}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--color-stale-crimson)] border border-transparent hover:border-[var(--color-stale-crimson)]/30 hover:bg-[var(--color-stale-bg)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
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
            )}
          </div>
        </div>
      </div>

      {/* Nominative Connections Info Dialog */}
      <OrciaDialog
        open={connectionsModalOpen}
        onOpenChange={setConnectionsModalOpen}
        title="Mon Compte › Mes Connexions"
        description="Jetons nominatifs utilisés pour respecter vos permissions réelles sur les dépôts et outils externes."
        closeLabel="Fermer"
        contentClassName="max-w-lg"
      >
        <div className="pt-2 space-y-2.5 text-xs">
          {[
            { name: 'GitLab Entreprise (OAuth)', status: 'Connecté', tone: 'emerald' as const },
            { name: 'GitHub Enterprise (App)', status: 'Jeton à renouveler', tone: 'amber' as const },
            { name: 'Jira / Confluence Cloud', status: 'Connecté', tone: 'emerald' as const },
          ].map((conn) => (
            <div
              key={conn.name}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)]"
            >
              <span className="font-medium text-[var(--color-foreground)]">
                {conn.name}
              </span>
              <StatusBadge label={conn.status} tone={conn.tone} />
            </div>
          ))}
        </div>
      </OrciaDialog>

      {/* Attach Source Dialog */}
      <OrciaDialog
        open={attachOpen}
        onOpenChange={setAttachOpen}
        title="Rattacher une Source"
        description="Ajoutez un dépôt de code, un backlog, un espace documentaire ou un schéma SQL à cet espace."
        closeLabel="Fermer"
        contentClassName="max-w-lg"
      >
        <form onSubmit={handleConfirmAttach} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1">
                Nature
              </label>
              <select
                value={newNature}
                onChange={(e) => setNewNature(e.target.value as SourceNature)}
                className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] px-3 py-2 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
              >
                <option value="Code & Contrats">Code & Contrats</option>
                <option value="Backlog & Tickets">Backlog & Tickets</option>
                <option value="Connaissances">Connaissances</option>
                <option value="Schémas SQL">Schémas SQL</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1">
                Mode de synchro
              </label>
              <select
                value={newSyncMode}
                onChange={(e) =>
                  setNewSyncMode(e.target.value as SpaceSource['syncMode'])
                }
                className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] px-3 py-2 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
              >
                <option value="Sonde 24h">Sonde 24h</option>
                <option value="Webhook">Webhook</option>
                <option value="Temps réel">Temps réel</option>
                <option value="Manuel">Manuel</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1">
              Nom ou URL de la source
            </label>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="ex. https://gitlab.interne/mon-service"
              className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] px-3 py-2 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1">
                Cible
              </label>
              <input
                type="text"
                value={newTarget}
                onChange={(e) => setNewTarget(e.target.value)}
                placeholder="ex. gitlab.interne/mon-service"
                className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] px-3 py-2 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1">
                Référence / Branche
              </label>
              <input
                type="text"
                value={newRef}
                onChange={(e) => setNewRef(e.target.value)}
                placeholder="ex. main"
                className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] px-3 py-2 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--color-border)] flex items-center justify-end gap-2">
            <OrciaButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setAttachOpen(false)}
            >
              Annuler
            </OrciaButton>
            <OrciaButton
              type="submit"
              variant="primary"
              size="sm"
              disabled={!newLabel.trim() || !newTarget.trim()}
            >
              Rattacher la source
            </OrciaButton>
          </div>
        </form>
      </OrciaDialog>

      {/* Edit Source Dialog */}
      <OrciaDialog
        open={Boolean(editingSource)}
        onOpenChange={(open) => {
          if (!open) setEditingSource(null);
        }}
        title={
          editingSource ? `Modifier · ${editingSource.type}` : 'Modifier la source'
        }
        closeLabel="Fermer"
        contentClassName="max-w-lg"
      >
        <form onSubmit={handleConfirmEdit} className="space-y-4 pt-2">
          <div>
            <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1">
              Nom / URL
            </label>
            <input
              type="text"
              value={editLabel}
              onChange={(e) => setEditLabel(e.target.value)}
              className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] px-3 py-2 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1">
                Cible
              </label>
              <input
                type="text"
                value={editTarget}
                onChange={(e) => setEditTarget(e.target.value)}
                className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] px-3 py-2 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1">
                Référence
              </label>
              <input
                type="text"
                value={editRef}
                onChange={(e) => setEditRef(e.target.value)}
                className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] px-3 py-2 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1">
              Mode de synchronisation
            </label>
            <select
              value={editSyncMode}
              onChange={(e) =>
                setEditSyncMode(e.target.value as SpaceSource['syncMode'])
              }
              className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] px-3 py-2 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
            >
              <option value="Sonde 24h">Sonde 24h</option>
              <option value="Webhook">Webhook</option>
              <option value="Temps réel">Temps réel</option>
              <option value="Manuel">Manuel</option>
            </select>
          </div>
          <div className="pt-3 border-t border-[var(--color-border)] flex items-center justify-end gap-2">
            <OrciaButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setEditingSource(null)}
            >
              Annuler
            </OrciaButton>
            <OrciaButton type="submit" variant="primary" size="sm">
              Enregistrer
            </OrciaButton>
          </div>
        </form>
      </OrciaDialog>
    </div>
  );
}

/* ======================== MES REVUES VIEW ======================== */

interface ReviewsViewProps {
  space: Space;
  role: UserRole;
  reviews: ReviewGate[];
  onDecideReview: (
    reviewId: string,
    decision: 'Approuvée' | 'Corrections demandées'
  ) => void;
}

type ReviewsTab = 'pending' | 'decided' | 'all';

function reviewStatusTone(status: ReviewGate['status']): StatusBadgeTone {
  switch (status) {
    case 'En attente':
      return 'amber';
    case 'Approuvée':
      return 'emerald';
    case 'Corrections demandées':
      return 'neutral';
  }
}

export function ReviewsView({
  space,
  role,
  reviews,
  onDecideReview,
}: ReviewsViewProps) {
  const [activeTab, setActiveTab] = useState<ReviewsTab>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab('pending');
    setSearchQuery('');
    setSelectedReviewId(null);
  }, [space.id]);

  const spaceReviews = useMemo(
    () => reviews.filter((r) => r.spaceId === space.id),
    [reviews, space.id]
  );
  const canApprove = canManageSpace(role, space);

  const pendingReviews = useMemo(
    () => spaceReviews.filter((r) => r.status === 'En attente'),
    [spaceReviews]
  );
  const decidedReviews = useMemo(
    () => spaceReviews.filter((r) => r.status !== 'En attente'),
    [spaceReviews]
  );

  const filteredReviews = useMemo(() => {
    const base =
      activeTab === 'pending'
        ? pendingReviews
        : activeTab === 'decided'
          ? decidedReviews
          : spaceReviews;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (rev) =>
        rev.title.toLowerCase().includes(q) ||
        rev.processName.toLowerCase().includes(q) ||
        rev.artifactTitle.toLowerCase().includes(q) ||
        rev.impactSummary.toLowerCase().includes(q) ||
        rev.requestedBy.toLowerCase().includes(q)
    );
  }, [activeTab, pendingReviews, decidedReviews, spaceReviews, searchQuery]);

  const selectedReview = useMemo(
    () => spaceReviews.find((r) => r.id === selectedReviewId) ?? null,
    [spaceReviews, selectedReviewId]
  );

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="scale"
        title="Mes Revues"
        subtitle="Jalons de validation humaine déclenchés par les processus à impact"
        tabs={
          <OrciaTabStrip<ReviewsTab>
            ariaLabel="Statuts des revues"
            variant="underline"
            activeTabId={activeTab}
            onSelectTab={setActiveTab}
            tabs={[
              {
                key: 'pending',
                label: 'En attente',
                icon: 'clock',
                count: pendingReviews.length,
              },
              {
                key: 'decided',
                label: 'Traitées',
                icon: 'check',
                count: decidedReviews.length,
              },
              {
                key: 'all',
                label: 'Toutes',
                icon: 'scale',
                count: spaceReviews.length,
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
            placeholder="Rechercher une revue, un processus, un livrable…"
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

        <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums shrink-0">
          {filteredReviews.length} revue{filteredReviews.length > 1 ? 's' : ''} affichée
          {filteredReviews.length > 1 ? 's' : ''}
        </span>
      </div>

      {/* Scrollable Table Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto">
          <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
            {filteredReviews.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <CheckCircle2 className="w-6 h-6 text-[var(--color-gate-emerald)] mx-auto mb-2" />
                <div className="text-sm font-medium text-[var(--color-foreground)]">
                  Aucune revue à afficher
                </div>
                <p className="text-xs text-[var(--color-muted-foreground)] mt-1">
                  {activeTab === 'pending' && !searchQuery
                    ? 'Tous les jalons humains de cet espace ont été arbitrés.'
                    : 'Aucune revue ne correspond à vos filtres.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      <th className="py-3 px-4">Revue & Livrable</th>
                      <th className="py-3 px-3 whitespace-nowrap">Processus</th>
                      <th className="py-3 px-3 whitespace-nowrap">Statut</th>
                      <th className="py-3 px-3 whitespace-nowrap">Demandé par</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] text-xs">
                    {filteredReviews.map((rev) => (
                      <tr
                        key={rev.id}
                        onClick={() => setSelectedReviewId(rev.id)}
                        className="hover:bg-[var(--color-surface-hover)] transition-colors cursor-pointer group"
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[var(--color-foreground)] group-hover:text-[var(--color-primary-cobalt)] transition-colors">
                            {rev.title}
                          </div>
                          <div className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5 line-clamp-1">
                            {rev.impactSummary} · <span className="font-medium">{rev.artifactTitle}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                          {rev.processName}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <StatusBadge
                            label={rev.status}
                            tone={reviewStatusTone(rev.status)}
                          />
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                          <div>{rev.requestedBy}</div>
                          <div className="text-[10px] tabular-nums mt-0.5">
                            {rev.requestedAt}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <OrciaTooltip content="Consulter la synthèse">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedReviewId(rev.id);
                                }}
                                aria-label={`Consulter ${rev.title}`}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:border-[var(--color-primary-cobalt)] hover:text-[var(--color-primary-cobalt)] transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            </OrciaTooltip>

                            {rev.status === 'En attente' && canApprove && (
                              <>
                                <OrciaTooltip content="Demander des corrections">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDecideReview(rev.id, 'Corrections demandées');
                                    }}
                                    aria-label={`Demander des corrections pour ${rev.title}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] transition-colors"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </button>
                                </OrciaTooltip>
                                <OrciaTooltip content="Approuver ce jalon">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDecideReview(rev.id, 'Approuvée');
                                    }}
                                    aria-label={`Approuver ${rev.title}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] transition-colors"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                </OrciaTooltip>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Review Inspection & Decision Dialog */}
      <OrciaDialog
        open={Boolean(selectedReview)}
        onOpenChange={(open) => {
          if (!open) setSelectedReviewId(null);
        }}
        title={selectedReview?.title ?? 'Synthèse de revue'}
        description={
          selectedReview
            ? `${selectedReview.processName} · Demandé par ${selectedReview.requestedBy} · ${selectedReview.requestedAt}`
            : undefined
        }
        headerExtra={
          selectedReview ? (
            <StatusBadge
              label={selectedReview.status}
              tone={reviewStatusTone(selectedReview.status)}
            />
          ) : undefined
        }
        closeLabel="Fermer"
        contentClassName="max-w-2xl"
      >
        {selectedReview && (
          <div className="space-y-4 pt-2">
            <p className="text-xs text-[var(--color-muted-foreground)]">
              {selectedReview.impactSummary}
            </p>

            <div className="rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)] p-4 space-y-1.5">
              <div className="text-xs font-semibold text-[var(--color-foreground)]">
                Synthèse · {selectedReview.artifactTitle}
              </div>
              <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed whitespace-pre-line">
                {selectedReview.excerpt}
              </p>
            </div>

            <div className="pt-3 border-t border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[var(--color-muted-foreground)]">
                {selectedReview.status === 'En attente'
                  ? canApprove
                    ? 'Votre décision mettra immédiatement à jour le processus et le Cockpit.'
                    : 'En attente d’approbation par un Responsable d’Équipe.'
                  : `Décision enregistrée par ${selectedReview.decidedBy ?? 'Camille Laurent'}.`}
              </div>
              {selectedReview.status === 'En attente' && canApprove && (
                <div className="flex items-center gap-2 shrink-0">
                  <OrciaButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      onDecideReview(selectedReview.id, 'Corrections demandées');
                      setSelectedReviewId(null);
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Demander des corrections</span>
                  </OrciaButton>
                  <OrciaButton
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      onDecideReview(selectedReview.id, 'Approuvée');
                      setSelectedReviewId(null);
                    }}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Approuver</span>
                  </OrciaButton>
                </div>
              )}
            </div>
          </div>
        )}
      </OrciaDialog>
    </div>
  );
}

/* ======================== MES LIVRABLES VIEW ======================== */

interface DeliverablesViewProps {
  space: Space;
  deliverables: Deliverable[];
}

type DeliverablesTab = 'all' | 'Validé' | 'En revue' | 'Brouillon';

function deliverableTone(status: Deliverable['status']): StatusBadgeTone {
  switch (status) {
    case 'Validé':
      return 'emerald';
    case 'En revue':
      return 'amber';
    case 'Brouillon':
      return 'neutral';
  }
}

export function DeliverablesView({
  space,
  deliverables,
}: DeliverablesViewProps) {
  const [activeTab, setActiveTab] = useState<DeliverablesTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selected, setSelected] = useState<Deliverable | null>(null);

  useEffect(() => {
    setActiveTab('all');
    setSearchQuery('');
    setSelected(null);
  }, [space.id]);

  const spaceDeliverables = useMemo(
    () => deliverables.filter((d) => d.spaceId === space.id),
    [deliverables, space.id]
  );

  const counts = useMemo(
    () => ({
      all: spaceDeliverables.length,
      Validé: spaceDeliverables.filter((d) => d.status === 'Validé').length,
      'En revue': spaceDeliverables.filter((d) => d.status === 'En revue').length,
      Brouillon: spaceDeliverables.filter((d) => d.status === 'Brouillon').length,
    }),
    [spaceDeliverables]
  );

  const filteredDeliverables = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return spaceDeliverables.filter((item) => {
      if (activeTab !== 'all' && item.status !== activeTab) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.sourceProcess.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q)
      );
    });
  }, [spaceDeliverables, activeTab, searchQuery]);

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="document"
        title="Mes Livrables"
        subtitle="Documents structurés produits et versionnés par vos processus"
        tabs={
          <OrciaTabStrip<DeliverablesTab>
            ariaLabel="Statuts des livrables"
            variant="underline"
            activeTabId={activeTab}
            onSelectTab={setActiveTab}
            tabs={[
              {
                key: 'all',
                label: 'Tous',
                icon: 'document',
                count: counts.all,
              },
              {
                key: 'Validé',
                label: 'Validés',
                icon: 'check',
                count: counts['Validé'],
              },
              {
                key: 'En revue',
                label: 'En revue',
                icon: 'clock',
                count: counts['En revue'],
              },
              {
                key: 'Brouillon',
                label: 'Brouillons',
                icon: 'pen',
                count: counts['Brouillon'],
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
            placeholder="Rechercher un livrable, un type, un auteur…"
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

        <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums shrink-0">
          {filteredDeliverables.length} livrable{filteredDeliverables.length > 1 ? 's' : ''} affiché
          {filteredDeliverables.length > 1 ? 's' : ''}
        </span>
      </div>

      {/* Scrollable Table Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto">
          <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
            {filteredDeliverables.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                Aucun livrable ne correspond à vos filtres.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      <th className="py-3 px-4">Document</th>
                      <th className="py-3 px-3 whitespace-nowrap">Type</th>
                      <th className="py-3 px-3 whitespace-nowrap">Statut</th>
                      <th className="py-3 px-3 whitespace-nowrap">Auteur</th>
                      <th className="py-3 px-3 whitespace-nowrap">Mis à jour</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] text-xs">
                    {filteredDeliverables.map((item) => (
                      <tr
                        key={item.id}
                        onClick={() => setSelected(item)}
                        className="hover:bg-[var(--color-surface-hover)] cursor-pointer transition-colors group"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2 font-semibold text-[var(--color-foreground)] group-hover:text-[var(--color-primary-cobalt)] transition-colors">
                            <FileText className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0" />
                            <span className="truncate">{item.title}</span>
                          </div>
                          <div className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5 pl-5.5 line-clamp-1">
                            {item.summary}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="text-[var(--color-foreground)]">{item.type}</div>
                          <div className="text-[10px] text-[var(--color-muted-foreground)] mt-0.5">
                            {item.sourceProcess}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <StatusBadge
                            label={item.status}
                            tone={deliverableTone(item.status)}
                          />
                        </td>
                        <td className="py-3 px-3 text-[var(--color-muted-foreground)] whitespace-nowrap">
                          {item.author}
                        </td>
                        <td className="py-3 px-3 text-[var(--color-muted-foreground)] whitespace-nowrap tabular-nums">
                          {item.updatedAt}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <OrciaTooltip content="Aperçu du livrable">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelected(item);
                              }}
                              aria-label={`Aperçu ${item.title}`}
                              className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:border-[var(--color-primary-cobalt)] hover:text-[var(--color-primary-cobalt)] transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </OrciaTooltip>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Preview Dialog */}
      <OrciaDialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={selected?.title ?? 'Aperçu du livrable'}
        description={
          selected ? `${selected.type} · ${selected.sourceProcess}` : undefined
        }
        headerExtra={
          selected ? (
            <StatusBadge
              label={selected.status}
              tone={deliverableTone(selected.status)}
            />
          ) : undefined
        }
        closeLabel="Fermer"
        contentClassName="max-w-2xl"
      >
        {selected && (
          <div className="space-y-4 pt-2">
            <div className="text-xs text-[var(--color-foreground)] leading-relaxed whitespace-pre-line bg-[var(--color-surface-base)] border border-[var(--color-border)] rounded-lg p-4">
              {selected.contentPreview}
            </div>
            <div className="pt-2 border-t border-[var(--color-border)] flex items-center justify-between gap-3">
              <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums">
                Auteur : {selected.author} · {selected.updatedAt}
              </span>
              <OrciaButton
                variant="secondary"
                size="sm"
                onClick={() => setSelected(null)}
              >
                Fermer
              </OrciaButton>
            </div>
          </div>
        )}
      </OrciaDialog>
    </div>
  );
}

/* ======================== GLOSSAIRE VIEW ======================== */

interface GlossaryViewProps {
  space: Space;
  role: UserRole;
  terms: GlossaryTerm[];
  promotionQueue: GlossaryPromotionRequest[];
  onAddTerm: (
    spaceId: string,
    term: string,
    definition: string,
    level: GlossaryLevel
  ) => void;
  onUpdateTerm: (
    termId: string,
    updates: { term: string; definition: string }
  ) => void;
  onPromoteTerm: (term: GlossaryTerm, space: Space) => void;
  onOpenPlatformGlossary?: () => void;
}

export function GlossaryView({
  space,
  role,
  terms,
  promotionQueue,
  onAddTerm,
  onUpdateTerm,
  onPromoteTerm,
  onOpenPlatformGlossary,
}: GlossaryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [termName, setTermName] = useState('');
  const [termDef, setTermDef] = useState('');

  // Edit term dialog state
  const [editingTerm, setEditingTerm] = useState<GlossaryTerm | null>(null);
  const [editTermName, setEditTermName] = useState('');
  const [editTermDef, setEditTermDef] = useState('');

  useEffect(() => {
    setSearchQuery('');
  }, [space.id]);

  // Restricted strictly to this space (L4)
  const spaceTerms = useMemo(
    () => terms.filter((t) => t.scope === 'Espace' && t.spaceId === space.id),
    [terms, space.id]
  );

  // Map normalized term name -> upper-level entries (L1-L3) where the same term also exists
  const upperLevelEntriesByName = useMemo(() => {
    const spaceDir = getDirectionForTeam(space.billingTeam);
    const map = new Map<string, GlossaryTerm[]>();
    for (const t of terms) {
      if (t.scope === 'Espace') continue;
      if (
        t.scope === 'Équipe' &&
        (space.isPersonal || t.teamName !== space.billingTeam)
      ) {
        continue;
      }
      if (
        t.scope === 'Direction' &&
        (space.isPersonal || (t.directionName && t.directionName !== spaceDir))
      ) {
        continue;
      }
      const key = t.term.trim().toLowerCase();
      const list = map.get(key) ?? [];
      list.push(t);
      map.set(key, list);
    }
    return map;
  }, [terms, space]);

  const filteredTerms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return spaceTerms;
    return spaceTerms.filter(
      (t) =>
        t.term.toLowerCase().includes(q) ||
        t.definition.toLowerCase().includes(q)
    );
  }, [spaceTerms, searchQuery]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!termName.trim() || !termDef.trim()) return;
    onAddTerm(space.id, termName.trim(), termDef.trim(), 'L4');
    setTermName('');
    setTermDef('');
  };

  const openEditModal = (t: GlossaryTerm) => {
    setEditingTerm(t);
    setEditTermName(t.term);
    setEditTermDef(t.definition);
  };

  const handleConfirmEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTerm || !editTermName.trim() || !editTermDef.trim()) return;
    onUpdateTerm(editingTerm.id, {
      term: editTermName.trim(),
      definition: editTermDef.trim(),
    });
    setEditingTerm(null);
  };

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="vocabulary"
        title="Glossaire"
        subtitle="Termes et règles métier propres à cet espace"
        secondaryActions={
          onOpenPlatformGlossary ? (
            <OrciaButton
              variant="secondary"
              size="sm"
              onClick={onOpenPlatformGlossary}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Mon Glossaire (Plateforme) →</span>
            </OrciaButton>
          ) : undefined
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
            placeholder="Rechercher un terme ou une règle métier de cet espace…"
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

        <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums shrink-0">
          {filteredTerms.length} terme{filteredTerms.length > 1 ? 's' : ''} dans cet espace
        </span>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto space-y-4">
          {/* Inline Quick-Add Bar (strictly attached to this space L4) */}
          <form
            onSubmit={handleCreate}
            className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-3 shadow-[var(--shadow-card)] flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5"
          >
            <input
              type="text"
              value={termName}
              onChange={(e) => setTermName(e.target.value)}
              placeholder="Nouveau terme ou règle métier…"
              className="lg:w-60 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-base)] px-3 py-1.5 text-xs text-[var(--color-foreground)] placeholder:text-[var(--color-muted-foreground)] focus:border-[var(--color-border-focus)] focus:bg-[var(--color-surface-card)] focus:outline-none"
              required
            />
            <input
              type="text"
              value={termDef}
              onChange={(e) => setTermDef(e.target.value)}
              placeholder="Définition claire ou consigne à respecter par les agents…"
              className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-base)] px-3 py-1.5 text-xs text-[var(--color-foreground)] placeholder:text-[var(--color-muted-foreground)] focus:border-[var(--color-border-focus)] focus:bg-[var(--color-surface-card)] focus:outline-none"
              required
            />
            <div className="inline-flex items-center gap-2 shrink-0">
              <OrciaButton
                type="submit"
                variant="primary"
                size="sm"
                disabled={!termName.trim() || !termDef.trim()}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter à cet espace</span>
              </OrciaButton>
            </div>
          </form>

          {/* Table restricted to this space */}
          <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
            {filteredTerms.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                {searchQuery
                  ? 'Aucun terme de cet espace ne correspond à votre recherche.'
                  : 'Aucun terme propre à cet espace pour le moment.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      <th className="py-3 px-4">Terme & Règle métier</th>
                      <th className="py-3 px-3 whitespace-nowrap">Rattachement</th>
                      <th className="py-3 px-3 whitespace-nowrap">Mis à jour</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] text-xs">
                    {filteredTerms.map((term) => {
                      const canEdit = canEditGlossaryLevel(
                        role,
                        term.level,
                        space.isPersonal
                      );
                      const promoTarget = getGlossaryPromotionTarget(term, space);
                      const alreadyAbove = promoTarget
                        ? isTermPresentAtTarget(term.term, promoTarget, terms)
                        : false;
                      const pendingAbove = promoTarget
                        ? isPromotionPendingForTarget(
                            term.term,
                            promoTarget,
                            promotionQueue
                          )
                        : false;
                      const canDirectPromote = promoTarget
                        ? canEditGlossaryLevel(role, promoTarget.targetLevel)
                        : false;

                      const upperSiblings =
                        upperLevelEntriesByName.get(
                          term.term.trim().toLowerCase()
                        ) ?? [];

                      return (
                        <tr
                          key={term.id}
                          className="hover:bg-[var(--color-surface-hover)] transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2 font-semibold text-[var(--color-foreground)]">
                              <BookMarked className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0" />
                              <span>{term.term}</span>
                            </div>
                            <p className="text-[11px] text-[var(--color-muted-foreground)] leading-relaxed mt-0.5 pl-5.5">
                              {term.definition}
                            </p>
                            {upperSiblings.length > 0 && (
                              <div className="text-[10px] text-[var(--color-muted-foreground)] mt-1 pl-5.5 flex items-center gap-1.5 flex-wrap">
                                <span>Également rattaché à :</span>
                                {upperSiblings.map((sib) => (
                                  <StatusBadge
                                    key={sib.id}
                                    label={`${sib.level}${
                                      sib.teamName && sib.level === 'L3'
                                        ? ` · ${sib.teamName}`
                                        : sib.directionName && sib.level === 'L2'
                                          ? ` · ${sib.directionName}`
                                          : sib.level === 'L1'
                                            ? ' · Entreprise'
                                            : ''
                                    }`}
                                    tone="neutral"
                                  />
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <StatusBadge
                              label={
                                space.isPersonal
                                  ? 'Cet Espace (personnel)'
                                  : `L4 · ${space.name}`
                              }
                              tone="emerald"
                            />
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                            {term.updatedAt}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {canEdit && (
                                <OrciaTooltip content="Modifier ce terme">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(term)}
                                    aria-label={`Modifier ${term.term}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-foreground)] hover:border-[var(--color-border-focus)] transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                </OrciaTooltip>
                              )}

                              {promoTarget && (
                                alreadyAbove ? (
                                  <OrciaTooltip
                                    content={`Déjà présent au niveau supérieur (${promoTarget.targetLevel} · ${promoTarget.targetLabel})`}
                                  >
                                    <span
                                      aria-label={`Déjà présent en ${promoTarget.targetLevel}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)] border border-[var(--color-gate-emerald)]/30"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    </span>
                                  </OrciaTooltip>
                                ) : pendingAbove ? (
                                  <OrciaTooltip
                                    content={`Demande de promotion vers ${promoTarget.targetLevel} (${promoTarget.targetLabel}) en attente`}
                                  >
                                    <span
                                      aria-label={`Promotion vers ${promoTarget.targetLevel} en attente`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)] border border-[var(--color-arbitration-amber)]/35"
                                    >
                                      <Clock className="w-3.5 h-3.5" />
                                    </span>
                                  </OrciaTooltip>
                                ) : canDirectPromote ? (
                                  <OrciaTooltip
                                    content={`Promouvoir directement vers ${promoTarget.targetLevel} (${promoTarget.targetLabel})`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => onPromoteTerm(term, space)}
                                      aria-label={`Promouvoir directement ${term.term} vers ${promoTarget.targetLevel}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] transition-colors"
                                    >
                                      <ArrowUpCircle className="w-3.5 h-3.5" />
                                    </button>
                                  </OrciaTooltip>
                                ) : (
                                  <OrciaTooltip
                                    content={`Demander la promotion vers ${promoTarget.targetLevel} (${promoTarget.targetLabel})`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => onPromoteTerm(term, space)}
                                      aria-label={`Demander la promotion de ${term.term} vers ${promoTarget.targetLevel}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-primary-cobalt)] border border-[var(--color-border)] hover:border-[var(--color-primary-cobalt)] hover:bg-[var(--color-badge-cobalt-bg)] transition-colors"
                                    >
                                      <ArrowUpRight className="w-3.5 h-3.5" />
                                    </button>
                                  </OrciaTooltip>
                                )
                              )}

                              {!canEdit && !promoTarget && (
                                <span className="text-[11px] text-[var(--color-muted-foreground)]">
                                  —
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Glossary Term Dialog */}
      <OrciaDialog
        open={editingTerm !== null}
        onOpenChange={(open) => {
          if (!open) setEditingTerm(null);
        }}
        title="Modifier le terme du glossaire"
        description={
          editingTerm
            ? `Rattachement : ${space.isPersonal ? 'Cet Espace (personnel)' : `L4 · ${space.name}`}`
            : undefined
        }
        closeLabel="Fermer"
        contentClassName="max-w-lg"
      >
        <form onSubmit={handleConfirmEdit} className="space-y-4 pt-2">
          <div>
            <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1">
              Terme ou règle métier
            </label>
            <input
              type="text"
              value={editTermName}
              onChange={(e) => setEditTermName(e.target.value)}
              className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] px-3 py-2 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1">
              Définition ou consigne à respecter
            </label>
            <textarea
              rows={4}
              value={editTermDef}
              onChange={(e) => setEditTermDef(e.target.value)}
              className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] px-3 py-2 text-xs text-[var(--color-foreground)] leading-relaxed focus:border-[var(--color-border-focus)] focus:outline-none resize-y"
              required
            />
          </div>
          <div className="pt-3 border-t border-[var(--color-border)] flex items-center justify-end gap-2">
            <OrciaButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setEditingTerm(null)}
            >
              Annuler
            </OrciaButton>
            <OrciaButton
              type="submit"
              variant="primary"
              size="sm"
              disabled={!editTermName.trim() || !editTermDef.trim()}
            >
              Enregistrer
            </OrciaButton>
          </div>
        </form>
      </OrciaDialog>
    </div>
  );
}

/* ======================== PARAMÈTRES VIEW ======================== */

interface SettingsViewProps {
  space: Space;
  role: UserRole;
  onUpdateSpace: (
    spaceId: string,
    updates: { name: string; billingTeam: string | null }
  ) => void;
}

type SettingsTab = 'general' | 'members';

export function SettingsView({
  space,
  role,
  onUpdateSpace,
}: SettingsViewProps) {
  const canManage = canManageSpace(role, space);
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [memberSearch, setMemberSearch] = useState('');
  const [name, setName] = useState(space.name);
  const [billingTeam, setBillingTeam] = useState(
    space.billingTeam ?? BILLING_TEAMS[0]
  );

  // Sync local state when space changes
  useEffect(() => {
    setName(space.name);
    setBillingTeam(space.billingTeam ?? BILLING_TEAMS[0]);
    setMemberSearch('');
  }, [space.id, space.name, space.billingTeam]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !name.trim()) return;
    onUpdateSpace(space.id, {
      name: space.isPersonal ? space.name : name.trim(),
      billingTeam: space.isPersonal ? null : billingTeam,
    });
  };

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return space.members;
    return space.members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
    );
  }, [space.members, memberSearch]);

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="configuration"
        title="Paramètres"
        subtitle="Identité, rattachement budgétaire et membres habilités sur cet espace"
        contextBadge={
          <StatusBadge
            label={space.isPersonal ? 'Espace personnel' : 'Espace d’équipe'}
            tone={space.isPersonal ? 'neutral' : 'cobalt'}
          />
        }
        tabs={
          <OrciaTabStrip<SettingsTab>
            ariaLabel="Sections de paramètres"
            variant="underline"
            activeTabId={activeTab}
            onSelectTab={setActiveTab}
            tabs={[
              {
                key: 'general',
                label: 'Général',
                icon: 'configuration',
              },
              {
                key: 'members',
                label: 'Membres',
                icon: 'team',
                count: space.members.length,
              },
            ]}
          />
        }
      />

      {activeTab === 'members' && (
        <div className="px-6 py-3 bg-[var(--color-surface-base)] border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Rechercher un membre, un e-mail, un rôle…"
              className="w-full pl-9 pr-8 py-1.5 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg placeholder:text-[var(--color-muted-foreground)] focus:outline-none focus:border-[var(--color-border-focus)]"
            />
            {memberSearch.length > 0 && (
              <button
                type="button"
                onClick={() => setMemberSearch('')}
                title="Effacer la recherche"
                aria-label="Effacer la recherche"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums shrink-0">
            {filteredMembers.length} membre{filteredMembers.length > 1 ? 's' : ''} affiché
            {filteredMembers.length > 1 ? 's' : ''}
          </span>
        </div>
      )}

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto">
          {activeTab === 'general' && (
            <form
              onSubmit={handleSave}
              className="max-w-3xl bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-[var(--color-border)]">
                <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
                  Informations générales
                </h2>
              </div>

              <div className="p-6 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1.5">
                      Nom de l'espace
                    </label>
                    <input
                      type="text"
                      value={name}
                      disabled={!canManage || space.isPersonal}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] disabled:bg-[var(--color-surface-base)] disabled:text-[var(--color-muted-foreground)] px-3.5 py-2 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1.5">
                      Équipe de facturation
                    </label>
                    {space.isPersonal ? (
                      <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-base)] px-3.5 py-2 text-xs text-[var(--color-muted-foreground)]">
                        Espace personnel (exclu des budgets d'équipe)
                      </div>
                    ) : (
                      <select
                        value={billingTeam}
                        disabled={!canManage}
                        onChange={(e) => setBillingTeam(e.target.value)}
                        className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] disabled:bg-[var(--color-surface-base)] disabled:text-[var(--color-muted-foreground)] px-3.5 py-2 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
                      >
                        {BILLING_TEAMS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                {!space.isPersonal && canManage && (
                  <div className="flex justify-end pt-2 border-t border-[var(--color-border)]">
                    <OrciaButton type="submit" variant="primary" size="sm">
                      Enregistrer les modifications
                    </OrciaButton>
                  </div>
                )}
              </div>
            </form>
          )}

          {activeTab === 'members' && (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
              {filteredMembers.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                  Aucun membre ne correspond à votre recherche.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        <th className="py-3 px-4">Membre</th>
                        <th className="py-3 px-4">Adresse e-mail</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Rôle</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] text-xs">
                      {filteredMembers.map((member) => (
                        <tr
                          key={member.id}
                          className="hover:bg-[var(--color-surface-hover)] transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-7 h-7 rounded-full bg-[var(--color-surface-muted)] text-[var(--color-foreground)] text-[11px] font-semibold flex items-center justify-center shrink-0">
                                {member.initials}
                              </span>
                              <span className="font-semibold text-[var(--color-foreground)] truncate">
                                {member.name}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[var(--color-muted-foreground)]">
                            {member.email}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <StatusBadge
                              label={member.role}
                              tone={
                                member.role.includes('Responsable') ||
                                member.role.includes('Admin')
                                  ? 'cobalt'
                                  : 'neutral'
                              }
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
