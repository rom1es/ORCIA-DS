import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  ArrowUpRight,
  BookMarked,
  Check,
  CheckCircle2,
  Clock,
  Filter,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  GlossaryLevel,
  GlossaryPromotionRequest,
  GlossaryTerm,
  Space,
  UserRole,
} from '../../types';
import {
  canEditGlossaryLevel,
  getGlossaryPromotionTarget,
  INITIAL_ORG_UNITS,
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

export interface PlatformGlossaryAddPayload {
  term: string;
  definition: string;
  level: GlossaryLevel;
  spaceId?: string;
  teamName?: string;
  directionName?: string;
}

interface PlatformGlossaryViewProps {
  role: UserRole;
  spaces: Space[];
  glossary: GlossaryTerm[];
  promotionQueue: GlossaryPromotionRequest[];
  onAddTerm: (payload: PlatformGlossaryAddPayload) => void;
  onUpdateTerm: (
    termId: string,
    updates: { term: string; definition: string }
  ) => void;
  onPromoteTerm: (term: GlossaryTerm, space?: Space) => void;
  onDecidePromotion: (
    requestId: string,
    decision: 'Promu' | 'Refusé'
  ) => void;
}

type PlatformGlossaryTab = 'terms' | 'promotions';
type LevelFilter = 'all' | GlossaryLevel;

interface EntityOption {
  key: string;
  level: GlossaryLevel;
  label: string;
  shortLabel: string;
  spaceId?: string;
  teamName?: string;
  directionName?: string;
  isPersonalSpace?: boolean;
}

function getEntityKeyForTerm(term: GlossaryTerm): string {
  if (term.level === 'L1') return 'L1:entreprise';
  if (term.level === 'L2') {
    return `L2:${term.directionName ?? 'Direction Produit & Ingénierie'}`;
  }
  if (term.level === 'L3') {
    return `L3:${term.teamName ?? ''}`;
  }
  return `L4:${term.spaceId ?? ''}`;
}

export function PlatformGlossaryView({
  role,
  spaces,
  glossary,
  promotionQueue,
  onAddTerm,
  onUpdateTerm,
  onPromoteTerm,
  onDecidePromotion,
}: PlatformGlossaryViewProps) {
  const [activeTab, setActiveTab] = useState<PlatformGlossaryTab>('terms');
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');

  // Inline quick-add state
  const [termName, setTermName] = useState('');
  const [termDef, setTermDef] = useState('');
  const [targetEntityKey, setTargetEntityKey] = useState<string>('');

  // Edit dialog state
  const [editingTerm, setEditingTerm] = useState<GlossaryTerm | null>(null);
  const [editTermName, setEditTermName] = useState('');
  const [editTermDef, setEditTermDef] = useState('');

  const spacesById = useMemo(
    () => new Map(spaces.map((sp) => [sp.id, sp])),
    [spaces]
  );

  // Build full list of accessible attachment entities (L1 Entreprise, L2 Directions, L3 Équipes, L4 Espaces)
  const entityOptions = useMemo<EntityOption[]>(() => {
    const options: EntityOption[] = [
      {
        key: 'L1:entreprise',
        level: 'L1',
        label: 'Entreprise · Groupe Horizon (L1)',
        shortLabel: 'Entreprise (Global)',
      },
    ];

    const seenDirections = new Set<string>();
    for (const unit of INITIAL_ORG_UNITS) {
      if (unit.kind === 'Pôle / Sous-BU' && !seenDirections.has(unit.name)) {
        seenDirections.add(unit.name);
        options.push({
          key: `L2:${unit.name}`,
          level: 'L2',
          label: `Direction · ${unit.name} (L2)`,
          shortLabel: unit.name,
          directionName: unit.name,
        });
      }
    }
    for (const t of glossary) {
      if (t.level === 'L2' && t.directionName && !seenDirections.has(t.directionName)) {
        seenDirections.add(t.directionName);
        options.push({
          key: `L2:${t.directionName}`,
          level: 'L2',
          label: `Direction · ${t.directionName} (L2)`,
          shortLabel: t.directionName,
          directionName: t.directionName,
        });
      }
    }

    const seenTeams = new Set<string>();
    for (const unit of INITIAL_ORG_UNITS) {
      if (unit.kind === 'ÉQUIPE') {
        const teamName = unit.billingTeamName ?? unit.name;
        if (!seenTeams.has(teamName)) {
          seenTeams.add(teamName);
          options.push({
            key: `L3:${teamName}`,
            level: 'L3',
            label: `Équipe · ${teamName} (L3)`,
            shortLabel: teamName,
            teamName,
          });
        }
      }
    }
    for (const t of glossary) {
      if (t.level === 'L3' && t.teamName && !seenTeams.has(t.teamName)) {
        seenTeams.add(t.teamName);
        options.push({
          key: `L3:${t.teamName}`,
          level: 'L3',
          label: `Équipe · ${t.teamName} (L3)`,
          shortLabel: t.teamName,
          teamName: t.teamName,
        });
      }
    }

    for (const sp of spaces) {
      options.push({
        key: `L4:${sp.id}`,
        level: 'L4',
        label: sp.isPersonal
          ? `Espace · ${sp.name} (personnel · L4)`
          : `Espace · ${sp.name} (L4)`,
        shortLabel: sp.name,
        spaceId: sp.id,
        teamName: sp.billingTeam ?? undefined,
        isPersonalSpace: sp.isPersonal,
      });
    }

    return options;
  }, [spaces, glossary]);

  const entityByKey = useMemo(
    () => new Map(entityOptions.map((opt) => [opt.key, opt])),
    [entityOptions]
  );

  // Accessible terms: all L1/L2/L3 terms + all L4 terms belonging to accessible spaces
  const accessibleTerms = useMemo(
    () =>
      glossary.filter((t) => {
        if (t.level !== 'L4') return true;
        return !t.spaceId || spacesById.has(t.spaceId);
      }),
    [glossary, spacesById]
  );

  // Authorized entities for creating a new term according to current role
  const creatableEntities = useMemo(
    () =>
      entityOptions.filter((opt) =>
        canEditGlossaryLevel(role, opt.level, opt.isPersonalSpace ?? false)
      ),
    [entityOptions, role]
  );

  useEffect(() => {
    if (
      entityFilter !== 'all' &&
      creatableEntities.some((opt) => opt.key === entityFilter)
    ) {
      setTargetEntityKey(entityFilter);
      return;
    }
    if (!creatableEntities.some((opt) => opt.key === targetEntityKey)) {
      const preferred =
        creatableEntities.find((o) => o.level === 'L4' && !o.isPersonalSpace) ??
        creatableEntities[0];
      setTargetEntityKey(preferred?.key ?? '');
    }
  }, [creatableEntities, entityFilter, targetEntityKey]);

  // Count per entity for dropdown clarity
  const countsByEntity = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of accessibleTerms) {
      const k = getEntityKeyForTerm(t);
      counts[k] = (counts[k] ?? 0) + 1;
    }
    return counts;
  }, [accessibleTerms]);

  const countsByLevel = useMemo(
    () => ({
      all: accessibleTerms.length,
      L1: accessibleTerms.filter((t) => t.level === 'L1').length,
      L2: accessibleTerms.filter((t) => t.level === 'L2').length,
      L3: accessibleTerms.filter((t) => t.level === 'L3').length,
      L4: accessibleTerms.filter((t) => t.level === 'L4').length,
    }),
    [accessibleTerms]
  );

  // Map normalized term name -> all entries across accessible levels for sibling display
  const entriesByTermName = useMemo(() => {
    const map = new Map<string, GlossaryTerm[]>();
    for (const t of accessibleTerms) {
      const key = t.term.trim().toLowerCase();
      const list = map.get(key) ?? [];
      list.push(t);
      map.set(key, list);
    }
    return map;
  }, [accessibleTerms]);

  const pendingPromotionsCount = useMemo(
    () => promotionQueue.filter((q) => q.status === 'En attente').length,
    [promotionQueue]
  );

  const q = searchQuery.trim().toLowerCase();

  const filteredTerms = useMemo(() => {
    return accessibleTerms.filter((t) => {
      if (levelFilter !== 'all' && t.level !== levelFilter) return false;
      if (entityFilter !== 'all' && getEntityKeyForTerm(t) !== entityFilter) {
        return false;
      }
      if (!q) return true;
      const entity = entityByKey.get(getEntityKeyForTerm(t));
      return (
        t.term.toLowerCase().includes(q) ||
        t.definition.toLowerCase().includes(q) ||
        t.level.toLowerCase().includes(q) ||
        (entity?.label ?? '').toLowerCase().includes(q) ||
        (t.teamName ?? '').toLowerCase().includes(q) ||
        (t.directionName ?? '').toLowerCase().includes(q)
      );
    });
  }, [accessibleTerms, levelFilter, entityFilter, q, entityByKey]);

  const filteredPromotions = useMemo(() => {
    if (!q) return promotionQueue;
    return promotionQueue.filter(
      (req) =>
        req.term.toLowerCase().includes(q) ||
        req.definition.toLowerCase().includes(q) ||
        req.sourceScopeLabel.toLowerCase().includes(q) ||
        req.targetScopeLabel.toLowerCase().includes(q) ||
        req.proposedBy.toLowerCase().includes(q)
    );
  }, [promotionQueue, q]);

  const handleSelectLevel = (nextLevel: LevelFilter) => {
    setLevelFilter(nextLevel);
    if (
      nextLevel !== 'all' &&
      entityFilter !== 'all' &&
      entityByKey.get(entityFilter)?.level !== nextLevel
    ) {
      setEntityFilter('all');
    }
  };

  const handleSelectEntity = (nextKey: string) => {
    setEntityFilter(nextKey);
    if (nextKey === 'all') {
      return;
    }
    const entity = entityByKey.get(nextKey);
    if (entity && levelFilter !== 'all' && levelFilter !== entity.level) {
      setLevelFilter(entity.level);
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const target = entityByKey.get(targetEntityKey);
    if (!target || !termName.trim() || !termDef.trim()) return;
    onAddTerm({
      term: termName.trim(),
      definition: termDef.trim(),
      level: target.level,
      spaceId: target.spaceId,
      teamName: target.teamName,
      directionName: target.directionName,
    });
    setTermName('');
    setTermDef('');
  };

  const entityBadge = (
    term: GlossaryTerm
  ): { label: string; tone: StatusBadgeTone } => {
    if (term.level === 'L1') {
      return { label: 'L1 · Entreprise (Global)', tone: 'neutral' };
    }
    if (term.level === 'L2') {
      return {
        label: `L2 · ${term.directionName ?? 'Direction'}`,
        tone: 'cyan',
      };
    }
    if (term.level === 'L3') {
      return {
        label: `L3 · ${term.teamName ?? 'Équipe'}`,
        tone: 'cobalt',
      };
    }
    const sp = term.spaceId ? spacesById.get(term.spaceId) : undefined;
    return {
      label: sp ? `L4 · ${sp.name}` : 'L4 · Espace',
      tone: 'emerald',
    };
  };

  const siblingShortLabel = (sib: GlossaryTerm): string => {
    if (sib.level === 'L1') return 'L1 · Entreprise';
    if (sib.level === 'L2') return `L2 · ${sib.directionName ?? 'Direction'}`;
    if (sib.level === 'L3') return `L3 · ${sib.teamName ?? 'Équipe'}`;
    const sp = sib.spaceId ? spacesById.get(sib.spaceId) : undefined;
    return `L4 · ${sp?.name ?? 'Espace'}`;
  };

  const groupedEntities = useMemo(
    () => ({
      L1: entityOptions.filter((o) => o.level === 'L1'),
      L2: entityOptions.filter((o) => o.level === 'L2'),
      L3: entityOptions.filter((o) => o.level === 'L3'),
      L4: entityOptions.filter((o) => o.level === 'L4'),
    }),
    [entityOptions]
  );

  const groupedCreatableEntities = useMemo(
    () => ({
      L1: creatableEntities.filter((o) => o.level === 'L1'),
      L2: creatableEntities.filter((o) => o.level === 'L2'),
      L3: creatableEntities.filter((o) => o.level === 'L3'),
      L4: creatableEntities.filter((o) => o.level === 'L4'),
    }),
    [creatableEntities]
  );

  const displayedCount =
    activeTab === 'terms' ? filteredTerms.length : filteredPromotions.length;

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="vocabulary"
        title="Mon Glossaire"
        subtitle="Tous les glossaires accessibles (Entreprise, Directions, Équipes, Espaces), filtrables par entité de rattachement"
        tabs={
          <OrciaTabStrip<PlatformGlossaryTab>
            ariaLabel="Sections Mon Glossaire"
            variant="underline"
            activeTabId={activeTab}
            onSelectTab={(tab) => {
              setActiveTab(tab);
              setSearchQuery('');
            }}
            tabs={[
              {
                key: 'terms',
                label: 'Référentiel des termes',
                icon: 'vocabulary',
                count: accessibleTerms.length,
              },
              {
                key: 'promotions',
                label: 'Demandes de promotion',
                icon: 'promoteUp',
                count: pendingPromotionsCount,
              },
            ]}
          />
        }
      />

      {/* Search & Entity Filter Toolbar */}
      <div className="px-6 py-3 bg-[var(--color-surface-base)] border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'terms'
                  ? 'Rechercher un terme, une définition ou une entité…'
                  : 'Rechercher une demande, une cible, un auteur…'
              }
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

          {activeTab === 'terms' && (
            <>
              {/* Entity of attachment filter */}
              <div className="inline-flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] shrink-0" />
                <select
                  aria-label="Filtrer par entité de rattachement"
                  value={entityFilter}
                  onChange={(e) => handleSelectEntity(e.target.value)}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none max-w-[280px]"
                >
                  <option value="all">
                    Toutes les entités ({accessibleTerms.length})
                  </option>
                  <optgroup label="Entreprise (L1)">
                    {groupedEntities.L1.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.shortLabel} ({countsByEntity[opt.key] ?? 0})
                      </option>
                    ))}
                  </optgroup>
                  {groupedEntities.L2.length > 0 && (
                    <optgroup label="Directions (L2)">
                      {groupedEntities.L2.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.shortLabel} ({countsByEntity[opt.key] ?? 0})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {groupedEntities.L3.length > 0 && (
                    <optgroup label="Équipes (L3)">
                      {groupedEntities.L3.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.shortLabel} ({countsByEntity[opt.key] ?? 0})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {groupedEntities.L4.length > 0 && (
                    <optgroup label="Espaces accessibles (L4)">
                      {groupedEntities.L4.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.shortLabel} ({countsByEntity[opt.key] ?? 0})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              {/* Compact Level filter segmented control */}
              <div
                className="inline-flex items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-card)] p-0.5 text-xs"
                role="group"
                aria-label="Filtrer par niveau hiérarchique"
              >
                {(['all', 'L1', 'L2', 'L3', 'L4'] as const).map((lvl) => {
                  const active = levelFilter === lvl;
                  const count = countsByLevel[lvl];
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => handleSelectLevel(lvl)}
                      className={`px-2 py-1 rounded-md font-medium transition-colors whitespace-nowrap tabular-nums ${
                        active
                          ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)]'
                          : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                      }`}
                    >
                      {lvl === 'all' ? 'Tous' : lvl}{' '}
                      <span className="opacity-75 text-[10px]">({count})</span>
                    </button>
                  );
                })}
              </div>

              {(entityFilter !== 'all' || levelFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setEntityFilter('all');
                    setLevelFilter('all');
                  }}
                  className="text-xs font-medium text-[var(--color-primary-cobalt)] hover:underline whitespace-nowrap"
                >
                  Réinitialiser
                </button>
              )}
            </>
          )}
        </div>

        <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums shrink-0">
          {displayedCount}{' '}
          {activeTab === 'terms'
            ? `terme${displayedCount > 1 ? 's' : ''} affiché${displayedCount > 1 ? 's' : ''}`
            : `demande${displayedCount > 1 ? 's' : ''} affichée${displayedCount > 1 ? 's' : ''}`}
        </span>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto space-y-4">
          {activeTab === 'terms' && (
            <>
              {/* Inline Quick-Add Bar for authorized attachment entities */}
              {creatableEntities.length > 0 && (
                <form
                  onSubmit={handleCreate}
                  className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-3 shadow-[var(--shadow-card)] flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5"
                >
                  <input
                    type="text"
                    value={termName}
                    onChange={(e) => setTermName(e.target.value)}
                    placeholder="Nouveau terme ou règle métier…"
                    className="lg:w-56 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-base)] px-3 py-1.5 text-xs text-[var(--color-foreground)] placeholder:text-[var(--color-muted-foreground)] focus:border-[var(--color-border-focus)] focus:bg-[var(--color-surface-card)] focus:outline-none"
                    required
                  />
                  <input
                    type="text"
                    value={termDef}
                    onChange={(e) => setTermDef(e.target.value)}
                    placeholder="Définition claire ou consigne à respecter…"
                    className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-base)] px-3 py-1.5 text-xs text-[var(--color-foreground)] placeholder:text-[var(--color-muted-foreground)] focus:border-[var(--color-border-focus)] focus:bg-[var(--color-surface-card)] focus:outline-none"
                    required
                  />
                  <div className="inline-flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
                    <select
                      aria-label="Entité de rattachement du nouveau terme"
                      value={targetEntityKey}
                      onChange={(e) => setTargetEntityKey(e.target.value)}
                      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-base)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:bg-[var(--color-surface-card)] focus:outline-none max-w-[260px]"
                    >
                      {groupedCreatableEntities.L1.length > 0 && (
                        <optgroup label="Entreprise (L1)">
                          {groupedCreatableEntities.L1.map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {groupedCreatableEntities.L2.length > 0 && (
                        <optgroup label="Directions (L2)">
                          {groupedCreatableEntities.L2.map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {groupedCreatableEntities.L3.length > 0 && (
                        <optgroup label="Équipes (L3)">
                          {groupedCreatableEntities.L3.map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {groupedCreatableEntities.L4.length > 0 && (
                        <optgroup label="Espaces (L4)">
                          {groupedCreatableEntities.L4.map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    <OrciaButton
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={!termName.trim() || !termDef.trim() || !targetEntityKey}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Ajouter</span>
                    </OrciaButton>
                  </div>
                </form>
              )}

              {/* Consolidated Accessible Glossary Table */}
              <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
                {filteredTerms.length === 0 ? (
                  <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                    Aucun terme ne correspond à vos filtres.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                          <th className="py-3 px-4">Terme & Règle métier</th>
                          <th className="py-3 px-3 whitespace-nowrap">Entité de rattachement</th>
                          <th className="py-3 px-3 whitespace-nowrap">Mis à jour</th>
                          <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)] text-xs">
                        {filteredTerms.map((term) => {
                          const termSpace = term.spaceId
                            ? spacesById.get(term.spaceId)
                            : undefined;
                          const badge = entityBadge(term);
                          const canEdit = canEditGlossaryLevel(
                            role,
                            term.level,
                            termSpace?.isPersonal ?? false
                          );
                          const promoTarget = getGlossaryPromotionTarget(
                            term,
                            termSpace
                          );
                          const alreadyAbove = promoTarget
                            ? isTermPresentAtTarget(term.term, promoTarget, glossary)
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

                          const siblingEntries = (
                            entriesByTermName.get(term.term.trim().toLowerCase()) ?? []
                          ).filter((other) => other.id !== term.id);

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
                                {siblingEntries.length > 0 && (
                                  <div className="text-[10px] text-[var(--color-muted-foreground)] mt-1 pl-5.5 flex items-center gap-1.5 flex-wrap">
                                    <span>Également rattaché à :</span>
                                    {siblingEntries.map((sib) => (
                                      <StatusBadge
                                        key={sib.id}
                                        label={siblingShortLabel(sib)}
                                        tone="neutral"
                                      />
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <StatusBadge label={badge.label} tone={badge.tone} />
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
                                        onClick={() => {
                                          setEditingTerm(term);
                                          setEditTermName(term.term);
                                          setEditTermDef(term.definition);
                                        }}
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
                                          onClick={() =>
                                            onPromoteTerm(term, termSpace)
                                          }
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
                                          onClick={() =>
                                            onPromoteTerm(term, termSpace)
                                          }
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
            </>
          )}

          {activeTab === 'promotions' && (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
              {filteredPromotions.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                  Aucune demande de promotion ne correspond à votre recherche.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        <th className="py-3 px-4">Terme & Définition</th>
                        <th className="py-3 px-3 whitespace-nowrap">Transition & Cible</th>
                        <th className="py-3 px-3 whitespace-nowrap">Proposé par</th>
                        <th className="py-3 px-3 whitespace-nowrap">Statut</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] text-xs">
                      {filteredPromotions.map((req) => {
                        const canArbitrateRow = canEditGlossaryLevel(
                          role,
                          req.targetLevel
                        );
                        return (
                          <tr
                            key={req.id}
                            className="hover:bg-[var(--color-surface-hover)] transition-colors"
                          >
                            <td className="py-3 px-4">
                              <div className="font-semibold text-[var(--color-foreground)]">
                                {req.term}
                              </div>
                              <p className="text-[11px] text-[var(--color-muted-foreground)] leading-relaxed mt-0.5">
                                {req.definition}
                              </p>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                              <div className="flex items-center gap-1.5">
                                <StatusBadge
                                  label={`${req.sourceLevel} → ${req.targetLevel}`}
                                  tone="cobalt"
                                  monospace
                                />
                              </div>
                              <div className="text-[11px] mt-1">
                                {req.sourceScopeLabel} → {req.targetScopeLabel}
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                              <div>{req.proposedBy}</div>
                              <div className="text-[10px] tabular-nums mt-0.5">
                                {req.proposedAt}
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <StatusBadge
                                label={
                                  req.status === 'Promu'
                                    ? `Promu ${req.targetLevel}`
                                    : req.status
                                }
                                tone={
                                  req.status === 'Promu'
                                    ? 'emerald'
                                    : req.status === 'En attente'
                                      ? 'amber'
                                      : 'neutral'
                                }
                              />
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              {req.status === 'En attente' ? (
                                canArbitrateRow ? (
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    <OrciaTooltip content="Refuser la promotion">
                                      <button
                                        type="button"
                                        onClick={() => onDecidePromotion(req.id, 'Refusé')}
                                        aria-label={`Refuser ${req.term}`}
                                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-stale-crimson)] hover:border-[var(--color-stale-crimson)]/40 transition-colors"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </OrciaTooltip>
                                    <OrciaTooltip
                                      content={`Promouvoir au niveau ${req.targetLevel} (${req.targetScopeLabel})`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => onDecidePromotion(req.id, 'Promu')}
                                        aria-label={`Promouvoir ${req.term} en ${req.targetLevel}`}
                                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] transition-colors"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                    </OrciaTooltip>
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-[var(--color-muted-foreground)]">
                                    Arbitrage {req.targetLevel}
                                  </span>
                                )
                              ) : (
                                <span className="text-[11px] text-[var(--color-muted-foreground)]">
                                  —
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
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
            ? `Entité de rattachement : ${entityBadge(editingTerm).label}`
            : undefined
        }
        closeLabel="Fermer"
        contentClassName="max-w-lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!editingTerm || !editTermName.trim() || !editTermDef.trim()) {
              return;
            }
            onUpdateTerm(editingTerm.id, {
              term: editTermName.trim(),
              definition: editTermDef.trim(),
            });
            setEditingTerm(null);
          }}
          className="space-y-4 pt-2"
        >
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
