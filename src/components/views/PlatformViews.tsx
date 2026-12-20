import { useMemo, useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  CornerDownRight,
  Cpu,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  HelpCircle,
  Info,
  KeyRound,
  Keyboard,
  Lock,
  Package,
  Pencil,
  Plug,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  OrgTeam,
  OrgUnit,
  OrgUnitKind,
  Pack,
  PlatformAccount,
  PlatformSettings,
  Space,
} from '../../types';
import {
  INITIAL_ORG_UNITS,
  INITIAL_PLATFORM_ACCOUNTS,
  INITIAL_SECOPS_EXCEPTIONS,
  PLATFORM_ROLES_MATRIX,
} from '../../data/mockData';
import {
  OrciaButton,
  OrciaDialog,
  OrciaSwitch,
  OrciaTabStrip,
  OrciaTooltip,
  StatusBadge,
} from '../../design-system';
import { OrciaIntegratedPageHeader } from '../../proposals/primitives/OrciaIntegratedPageHeader';

/* ======================== MON ORGANISATION ======================== */

interface OrganizationViewProps {
  teams: OrgTeam[];
  spaces: Space[];
  onOpenSpace?: (spaceId: string) => void;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'warning') => void;
}

interface FlattenedOrgNode {
  unit: OrgUnit;
  depth: number;
  parentName: string | null;
  directTeamChildrenCount: number;
  hasChildren: boolean;
}

function slugifyUnit(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28) || 'unite';
}

export function OrganizationView({
  spaces,
  onOpenSpace,
  onNotify,
}: OrganizationViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [units, setUnits] = useState<OrgUnit[]>(INITIAL_ORG_UNITS);

  // Dialogs state
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [unitName, setUnitName] = useState('');
  const [unitSlug, setUnitSlug] = useState('');
  const [unitKind, setUnitKind] = useState<OrgUnitKind>('ÉQUIPE');
  const [unitParentId, setUnitParentId] = useState<string>('unit-tech');
  const [unitLeadName, setUnitLeadName] = useState('');
  const [unitLeadEmail, setUnitLeadEmail] = useState('');
  const [unitFinopsActive, setUnitFinopsActive] = useState(true);

  const [membersUnitId, setMembersUnitId] = useState<string | null>(null);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteUnitId, setInviteUnitId] = useState<string>('unit-alpha');
  const [inviteRole, setInviteRole] = useState<string>('Contributeur');

  const q = searchQuery.trim().toLowerCase();

  // Build hierarchical flattened list preserving tree order and ancestors when filtering
  const flattenedUnits = useMemo<FlattenedOrgNode[]>(() => {
    const byId = new Map<string, OrgUnit>(units.map((u) => [u.id, u]));
    const childrenByParent = new Map<string | null, OrgUnit[]>();
    for (const u of units) {
      const key = u.parentId && byId.has(u.parentId) ? u.parentId : null;
      const list = childrenByParent.get(key) ?? [];
      list.push(u);
      childrenByParent.set(key, list);
    }

    const visibleIds = new Set<string>();
    if (!q) {
      units.forEach((u) => visibleIds.add(u.id));
    } else {
      for (const u of units) {
        const matches =
          u.name.toLowerCase().includes(q) ||
          u.slug.toLowerCase().includes(q) ||
          u.kind.toLowerCase().includes(q) ||
          (u.leadName ?? '').toLowerCase().includes(q) ||
          (u.leadEmail ?? '').toLowerCase().includes(q);
        if (matches) {
          let cursor: OrgUnit | undefined = u;
          while (cursor) {
            visibleIds.add(cursor.id);
            cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
          }
        }
      }
    }

    const result: FlattenedOrgNode[] = [];
    const visit = (parentId: string | null, depth: number) => {
      const children = childrenByParent.get(parentId) ?? [];
      for (const child of children) {
        if (!visibleIds.has(child.id)) continue;
        const directChildren = childrenByParent.get(child.id) ?? [];
        const directTeamChildrenCount = directChildren.filter(
          (c) => c.kind === 'ÉQUIPE'
        ).length;
        result.push({
          unit: child,
          depth,
          parentName: child.parentId ? (byId.get(child.parentId)?.name ?? null) : null,
          directTeamChildrenCount,
          hasChildren: directChildren.length > 0,
        });
        visit(child.id, depth + 1);
      }
    };
    visit(null, 0);
    return result;
  }, [units, q]);

  const currentCount = flattenedUnits.length;

  const openCreateUnitModal = () => {
    setEditingUnitId(null);
    setUnitName('');
    setUnitSlug('');
    setUnitKind('ÉQUIPE');
    setUnitParentId(units[1]?.id ?? units[0]?.id ?? '');
    setUnitLeadName('');
    setUnitLeadEmail('');
    setUnitFinopsActive(true);
    setUnitModalOpen(true);
  };

  const openEditUnitModal = (unit: OrgUnit) => {
    setEditingUnitId(unit.id);
    setUnitName(unit.name);
    setUnitSlug(unit.slug);
    setUnitKind(unit.kind);
    setUnitParentId(unit.parentId ?? '');
    setUnitLeadName(unit.leadName ?? '');
    setUnitLeadEmail(unit.leadEmail ?? '');
    setUnitFinopsActive(unit.finopsActive);
    setUnitModalOpen(true);
  };

  const handleSaveUnit = () => {
    const cleanName = unitName.trim();
    if (!cleanName) return;
    const cleanSlug = unitSlug.trim() || slugifyUnit(cleanName);
    const parentId = unitParentId ? unitParentId : null;

    if (editingUnitId) {
      setUnits((prev) =>
        prev.map((u) =>
          u.id === editingUnitId
            ? {
                ...u,
                name: cleanName,
                slug: cleanSlug,
                kind: unitKind,
                parentId: parentId === editingUnitId ? u.parentId : parentId,
                leadName: unitLeadName.trim() || undefined,
                leadEmail: unitLeadEmail.trim() || undefined,
                finopsActive: unitFinopsActive,
              }
            : u
        )
      );
      onNotify?.(`Unité « ${cleanName} » mise à jour.`, 'success');
    } else {
      const newUnit: OrgUnit = {
        id: `unit-${Date.now()}`,
        name: cleanName,
        slug: cleanSlug,
        kind: unitKind,
        parentId,
        leadName: unitLeadName.trim() || undefined,
        leadEmail: unitLeadEmail.trim() || undefined,
        membersCount: unitKind === 'ÉQUIPE' ? 1 : 0,
        spacesCount: 0,
        finopsActive: unitFinopsActive,
        billingTeamName: unitKind === 'ÉQUIPE' ? cleanName : undefined,
      };
      setUnits((prev) => [...prev, newUnit]);
      onNotify?.(`Unité « ${cleanName} » créée dans l’organisation.`, 'success');
    }
    setUnitModalOpen(false);
  };

  const handleDeleteUnit = (node: FlattenedOrgNode) => {
    if (node.hasChildren) {
      onNotify?.(
        `Impossible de supprimer « ${node.unit.name} » tant que des sous-unités y sont rattachées.`,
        'warning'
      );
      return;
    }
    setUnits((prev) => prev.filter((u) => u.id !== node.unit.id));
    onNotify?.(`Unité « ${node.unit.name} » supprimée.`, 'info');
  };

  const handleSendInvite = () => {
    const email = inviteEmail.trim();
    if (!email) return;
    const targetUnit = units.find((u) => u.id === inviteUnitId);
    if (targetUnit) {
      setUnits((prev) =>
        prev.map((u) =>
          u.id === targetUnit.id
            ? { ...u, membersCount: u.membersCount + 1 }
            : u
        )
      );
    }
    onNotify?.(
      `Invitation envoyée à ${inviteName.trim() || email} (${inviteRole}${targetUnit ? ` · ${targetUnit.name}` : ''}).`,
      'success'
    );
    setInviteName('');
    setInviteEmail('');
    setInviteModalOpen(false);
  };

  const handleOpenSpaces = () => {
    const target = spaces.find((s) => !s.isPersonal) ?? spaces[0];
    if (target && onOpenSpace) {
      onOpenSpace(target.id);
    }
  };

  const selectedMembersUnit = useMemo(
    () => units.find((u) => u.id === membersUnitId) ?? null,
    [units, membersUnitId]
  );

  const selectedUnitMembers = useMemo(() => {
    if (!selectedMembersUnit) return [];
    const matchingSpaces = spaces.filter(
      (s) =>
        !s.isPersonal &&
        selectedMembersUnit.billingTeamName &&
        s.billingTeam === selectedMembersUnit.billingTeamName
    );
    const seen = new Map<string, { name: string; email: string; role: string }>();
    for (const sp of matchingSpaces) {
      for (const m of sp.members) {
        if (!seen.has(m.email)) {
          seen.set(m.email, { name: m.name, email: m.email, role: m.role });
        }
      }
    }
    if (seen.size === 0 && selectedMembersUnit.leadName && selectedMembersUnit.leadEmail) {
      seen.set(selectedMembersUnit.leadEmail, {
        name: selectedMembersUnit.leadName,
        email: selectedMembersUnit.leadEmail,
        role: "Responsable d'Équipe",
      });
    }
    return Array.from(seen.values());
  }, [selectedMembersUnit, spaces]);

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="organizationBu"
        title="Mon Organisation"
        subtitle="Pilotez les Directions (BU), sous-BU, équipes et responsables de votre périmètre."
        secondaryActions={
          <div className="flex items-center gap-2">
            {onOpenSpace && (
              <OrciaButton
                variant="secondary"
                size="sm"
                onClick={handleOpenSpaces}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Ouvrir Mes Espaces →</span>
              </OrciaButton>
            )}
            <OrciaButton
              variant="secondary"
              size="sm"
              onClick={() => setInviteModalOpen(true)}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Inviter un utilisateur</span>
            </OrciaButton>
          </div>
        }
        primaryAction={
          <OrciaButton
            variant="primary"
            size="sm"
            onClick={openCreateUnitModal}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nouvelle unité</span>
          </OrciaButton>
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
            placeholder="Rechercher une direction, une équipe, un slug ou un responsable…"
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
          {currentCount} unité{currentCount > 1 ? 's' : ''} affichée{currentCount > 1 ? 's' : ''}
        </span>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto">
          <section className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--color-border)] bg-[var(--color-surface-base)] flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
                  Structure de l’Organisation (Directions / BU & Équipes)
                </h2>
                <span className="text-[11px] text-[var(--color-muted-foreground)]">
                  Hiérarchie multi-niveaux & périmètres FinOps
                </span>
              </div>

              {flattenedUnits.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                  Aucune unité organisationnelle ne correspond à votre recherche.
                </div>
              ) : (
                <div className="p-4 space-y-2.5">
                  {flattenedUnits.map((node) => {
                    const { unit, depth, parentName, directTeamChildrenCount, hasChildren } =
                      node;
                    const liveSpacesCount = unit.billingTeamName
                      ? spaces.filter(
                          (s) => !s.isPersonal && s.billingTeam === unit.billingTeamName
                        ).length
                      : unit.spacesCount;
                    const indentClass =
                      depth === 0 ? '' : depth === 1 ? 'ml-6' : 'ml-12';

                    return (
                      <div
                        key={unit.id}
                        className={`${indentClass} rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-card)] px-4 py-3 hover:bg-[var(--color-surface-hover)]/40 transition-colors`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          {/* Left: connector + icon + identity + badges + hierarchy */}
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            {depth > 0 && (
                              <CornerDownRight className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0" />
                            )}
                            <span className="w-7 h-7 rounded-lg bg-[var(--color-badge-cobalt-bg)] text-[var(--color-primary-cobalt)] flex items-center justify-center shrink-0">
                              {unit.kind === 'ÉQUIPE' ? (
                                <Users className="w-3.5 h-3.5" />
                              ) : (
                                <Building2 className="w-3.5 h-3.5" />
                              )}
                            </span>
                            <span className="text-sm font-semibold text-[var(--color-foreground)]">
                              {unit.name}
                            </span>
                            <StatusBadge
                              label={unit.kind}
                              tone={unit.kind === 'ÉQUIPE' ? 'emerald' : 'cobalt'}
                            />
                            <StatusBadge
                              label={unit.slug}
                              tone="neutral"
                              monospace
                            />
                            <span className="text-[11px] text-[var(--color-muted-foreground)]">
                              {parentName
                                ? `↳ Rattaché à : ${parentName}${
                                    directTeamChildrenCount > 0
                                      ? ` (${directTeamChildrenCount} Équipe${directTeamChildrenCount > 1 ? 's' : ''} rattachée${directTeamChildrenCount > 1 ? 's' : ''})`
                                      : ''
                                  }`
                                : '↳ Racine — Plateforme entière'}
                            </span>
                          </div>

                          {/* Right: lead + counters + FinOps + icon-only actions */}
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {unit.leadName && (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] bg-[var(--color-surface-base)] border border-[var(--color-border)] text-[var(--color-muted-foreground)]">
                                Responsable :{' '}
                                <strong className="ml-1 font-medium text-[var(--color-foreground)]">
                                  {unit.leadName}
                                </strong>
                                {unit.leadEmail && (
                                  <span className="ml-1 hidden xl:inline">
                                    ({unit.leadEmail})
                                  </span>
                                )}
                              </span>
                            )}

                            {unit.kind === 'ÉQUIPE' && (
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] tabular-nums bg-[var(--color-surface-base)] border border-[var(--color-border)] text-[var(--color-muted-foreground)]">
                                <Users className="w-3 h-3" />
                                {unit.membersCount} membre{unit.membersCount > 1 ? 's' : ''}
                              </span>
                            )}

                            <span className="inline-flex items-center px-2 py-1 rounded-lg text-[11px] tabular-nums bg-[var(--color-surface-base)] border border-[var(--color-border)] text-[var(--color-muted-foreground)]">
                              {liveSpacesCount} espace{liveSpacesCount > 1 ? 's' : ''}
                            </span>

                            {unit.finopsActive && (
                              <StatusBadge
                                label="Facturation FinOps active"
                                tone="emerald"
                              />
                            )}

                            <div className="inline-flex items-center gap-1 pl-1">
                              {unit.kind === 'ÉQUIPE' && (
                                <OrciaTooltip content="Gérer les membres de l’équipe">
                                  <button
                                    type="button"
                                    onClick={() => setMembersUnitId(unit.id)}
                                    aria-label={`Membres de ${unit.name}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-primary-cobalt)] hover:border-[var(--color-primary-cobalt)]/40 transition-colors"
                                  >
                                    <Users className="w-3.5 h-3.5" />
                                  </button>
                                </OrciaTooltip>
                              )}
                              <OrciaTooltip content="Modifier l’unité">
                                <button
                                  type="button"
                                  onClick={() => openEditUnitModal(unit)}
                                  aria-label={`Modifier ${unit.name}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-foreground)] hover:border-[var(--color-border-focus)] transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              </OrciaTooltip>
                              <OrciaTooltip
                                content={
                                  hasChildren
                                    ? 'Suppression indisponible (des sous-unités sont rattachées)'
                                    : 'Supprimer l’unité'
                                }
                              >
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUnit(node)}
                                  aria-label={`Supprimer ${unit.name}`}
                                  className={`w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)] transition-colors ${
                                    hasChildren
                                      ? 'text-[var(--color-muted-foreground)]/50 cursor-not-allowed'
                                      : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-stale-crimson)] hover:border-[var(--color-stale-crimson)]/40'
                                  }`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </OrciaTooltip>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
        </div>
      </div>

      {/* Create / Edit Unit Dialog */}
      <OrciaDialog
        open={unitModalOpen}
        onOpenChange={setUnitModalOpen}
        title={editingUnitId ? 'Modifier l’unité organisationnelle' : 'Nouvelle unité organisationnelle'}
        description="Définissez le niveau hiérarchique, le rattachement et le responsable de cette unité."
        contentClassName="max-w-lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--color-foreground)]">
                Nom de l’unité
              </span>
              <input
                type="text"
                value={unitName}
                onChange={(e) => {
                  setUnitName(e.target.value);
                  if (!editingUnitId) setUnitSlug(slugifyUnit(e.target.value));
                }}
                placeholder="ex. Équipe Data Plateforme"
                className="w-full px-3 py-2 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--color-foreground)]">
                Slug technique
              </span>
              <input
                type="text"
                value={unitSlug}
                onChange={(e) => setUnitSlug(e.target.value)}
                placeholder="ex. data-plateforme"
                className="w-full px-3 py-2 text-xs font-mono bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--color-foreground)]">
                Niveau hiérarchique
              </span>
              <select
                value={unitKind}
                onChange={(e) => setUnitKind(e.target.value as OrgUnitKind)}
                className="w-full px-3 py-2 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
              >
                <option value="Direction / BU">Direction / BU</option>
                <option value="Pôle / Sous-BU">Pôle / Sous-BU</option>
                <option value="ÉQUIPE">ÉQUIPE</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--color-foreground)]">
                Unité parente
              </span>
              <select
                value={unitParentId}
                onChange={(e) => setUnitParentId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
              >
                <option value="">Racine — Plateforme entière</option>
                {units
                  .filter((u) => u.id !== editingUnitId && u.kind !== 'ÉQUIPE')
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.kind})
                    </option>
                  ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--color-foreground)]">
                Responsable (nom)
              </span>
              <input
                type="text"
                value={unitLeadName}
                onChange={(e) => setUnitLeadName(e.target.value)}
                placeholder="ex. Camille Laurent"
                className="w-full px-3 py-2 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--color-foreground)]">
                Email du responsable
              </span>
              <input
                type="email"
                value={unitLeadEmail}
                onChange={(e) => setUnitLeadEmail(e.target.value)}
                placeholder="nom@groupe-horizon.fr"
                className="w-full px-3 py-2 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)]">
            <div>
              <div className="text-xs font-medium text-[var(--color-foreground)]">
                Facturation FinOps active
              </div>
              <div className="text-[11px] text-[var(--color-muted-foreground)]">
                Autorise l’imputation budgétaire des espaces rattachés à cette unité.
              </div>
            </div>
            <OrciaSwitch
              checked={unitFinopsActive}
              onCheckedChange={setUnitFinopsActive}
              ariaLabel="Facturation FinOps active"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
            <OrciaButton
              variant="secondary"
              size="sm"
              onClick={() => setUnitModalOpen(false)}
            >
              Annuler
            </OrciaButton>
            <OrciaButton
              variant="primary"
              size="sm"
              disabled={!unitName.trim()}
              onClick={handleSaveUnit}
            >
              {editingUnitId ? 'Enregistrer' : 'Créer l’unité'}
            </OrciaButton>
          </div>
        </div>
      </OrciaDialog>

      {/* Team Members Dialog */}
      <OrciaDialog
        open={selectedMembersUnit !== null}
        onOpenChange={(open) => {
          if (!open) setMembersUnitId(null);
        }}
        title={
          selectedMembersUnit
            ? `Membres — ${selectedMembersUnit.name}`
            : 'Membres de l’équipe'
        }
        description="Collaborateurs rattachés à cette équipe et habilités sur ses espaces partagés."
        contentClassName="max-w-lg"
      >
        <div className="space-y-4">
          <div className="border border-[var(--color-border)] rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                  <th className="py-2.5 px-3.5">Collaborateur</th>
                  <th className="py-2.5 px-3.5 text-right">Rôle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {selectedUnitMembers.map((m) => (
                  <tr key={m.email}>
                    <td className="py-2.5 px-3.5">
                      <div className="font-medium text-[var(--color-foreground)]">
                        {m.name}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--color-muted-foreground)]">
                        {m.email}
                      </div>
                    </td>
                    <td className="py-2.5 px-3.5 text-right">
                      <StatusBadge label={m.role} tone="cobalt" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--color-border)]">
            <OrciaButton
              variant="secondary"
              size="sm"
              onClick={() => {
                if (selectedMembersUnit) setInviteUnitId(selectedMembersUnit.id);
                setMembersUnitId(null);
                setInviteModalOpen(true);
              }}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Inviter dans cette équipe</span>
            </OrciaButton>
            <OrciaButton
              variant="primary"
              size="sm"
              onClick={() => setMembersUnitId(null)}
            >
              Fermer
            </OrciaButton>
          </div>
        </div>
      </OrciaDialog>

      {/* Invite User Dialog */}
      <OrciaDialog
        open={inviteModalOpen}
        onOpenChange={setInviteModalOpen}
        title="Inviter un utilisateur"
        description="Envoyez une invitation nominative et rattachez le collaborateur à une unité de votre périmètre."
        contentClassName="max-w-md"
      >
        <div className="space-y-3.5">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[var(--color-foreground)]">
              Nom complet
            </span>
            <input
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="ex. Julien Marchand"
              className="w-full px-3 py-2 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[var(--color-foreground)]">
              Adresse email professionnelle
            </span>
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="julien.marchand@groupe-horizon.fr"
              className="w-full px-3 py-2 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--color-foreground)]">
                Unité de rattachement
              </span>
              <select
                value={inviteUnitId}
                onChange={(e) => setInviteUnitId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--color-foreground)]">
                Rôle attribué
              </span>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
              >
                {PLATFORM_ROLES_MATRIX.map((r) => (
                  <option key={r.role} value={r.role}>
                    {r.role}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
            <OrciaButton
              variant="secondary"
              size="sm"
              onClick={() => setInviteModalOpen(false)}
            >
              Annuler
            </OrciaButton>
            <OrciaButton
              variant="primary"
              size="sm"
              disabled={!inviteEmail.trim()}
              onClick={handleSendInvite}
            >
              Envoyer l’invitation
            </OrciaButton>
          </div>
        </div>
      </OrciaDialog>
    </div>
  );
}

/* ======================== FINOPS ======================== */

interface FinOpsViewProps {
  teams: OrgTeam[];
  spaces: Space[];
}

type FinOpsTab = 'teams' | 'spaces';

export function FinOpsView({ teams, spaces }: FinOpsViewProps) {
  const [activeTab, setActiveTab] = useState<FinOpsTab>('teams');
  const [searchQuery, setSearchQuery] = useState('');

  const totalBudget = teams.reduce((acc, t) => acc + t.monthlyBudgetEur, 0);
  const totalSpend = teams.reduce((acc, t) => acc + t.monthlySpendEur, 0);
  const teamSpaces = useMemo(() => spaces.filter((s) => !s.isPersonal), [spaces]);

  const spaceSpendMap: Record<string, { eur: number; runs: number }> = {
    'space-portail-client': { eur: 1640, runs: 312 },
    'space-socle-iam': { eur: 2890, runs: 498 },
    'space-rh-france': { eur: 615, runs: 118 },
  };

  const q = searchQuery.trim().toLowerCase();

  const filteredTeams = useMemo(() => {
    if (!q) return teams;
    return teams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) || t.lead.toLowerCase().includes(q)
    );
  }, [teams, q]);

  const filteredSpaces = useMemo(() => {
    if (!q) return teamSpaces;
    return teamSpaces.filter(
      (sp) =>
        sp.name.toLowerCase().includes(q) ||
        (sp.billingTeam ?? '').toLowerCase().includes(q)
    );
  }, [teamSpaces, q]);

  const currentCount =
    activeTab === 'teams' ? filteredTeams.length : filteredSpaces.length;

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="finops"
        title="FinOps"
        subtitle="Consommation IA consolidée par équipe de facturation et par espace métier (mois en cours)"
        tabs={
          <OrciaTabStrip<FinOpsTab>
            ariaLabel="Vues FinOps"
            variant="underline"
            activeTabId={activeTab}
            onSelectTab={(tab) => {
              setActiveTab(tab);
              setSearchQuery('');
            }}
            tabs={[
              {
                key: 'teams',
                label: 'Par équipe',
                icon: 'team',
                count: teams.length,
              },
              {
                key: 'spaces',
                label: 'Par espace',
                icon: 'spaces',
                count: teamSpaces.length,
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
            placeholder={
              activeTab === 'teams'
                ? 'Rechercher une équipe de facturation…'
                : 'Rechercher un espace ou une équipe…'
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

        <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums shrink-0">
          {currentCount} ligne{currentCount > 1 ? 's' : ''} affichée
          {currentCount > 1 ? 's' : ''}
        </span>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto space-y-5">
          {/* Summary metrics strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-4 shadow-[var(--shadow-card)]">
              <div className="text-xs text-[var(--color-muted-foreground)]">
                Dépense mensuelle engagée
              </div>
              <div className="mt-1 text-xl font-semibold text-[var(--color-foreground)] tabular-nums">
                {totalSpend.toLocaleString('fr-FR')} €
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                sur {totalBudget.toLocaleString('fr-FR')} € alloués
              </div>
            </div>
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-4 shadow-[var(--shadow-card)]">
              <div className="text-xs text-[var(--color-muted-foreground)]">
                Taux de consommation
              </div>
              <div className="mt-1 text-xl font-semibold text-[var(--color-foreground)] tabular-nums">
                {Math.round((totalSpend / totalBudget) * 100)} %
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--color-gate-emerald)]">
                Trajectoire conforme au plafond mensuel
              </div>
            </div>
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-4 shadow-[var(--shadow-card)]">
              <div className="text-xs text-[var(--color-muted-foreground)]">
                Espaces d'équipe suivis
              </div>
              <div className="mt-1 text-xl font-semibold text-[var(--color-foreground)] tabular-nums">
                {teamSpaces.length}
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--color-muted-foreground)]">
                Hors espaces personnels isolés
              </div>
            </div>
          </div>

          {/* Explicit note excluding Personal Spaces */}
          <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-5 py-3 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[var(--color-primary-cobalt)] shrink-0 mt-0.5" />
            <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
              <strong>Périmètre budgétaire :</strong> les espaces personnels (tels que{' '}
              <em>Mon espace personnel</em>) sont strictement exclus des consolidations et refacturations d’équipe partagées.
            </p>
          </div>

          {activeTab === 'teams' && (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
              {filteredTeams.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                  Aucune équipe ne correspond à votre recherche.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        <th className="py-3 px-4">Équipe de facturation</th>
                        <th className="py-3 px-4 min-w-[220px]">Consommation</th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">Engagé</th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">Plafond</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Taux</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] text-xs">
                      {filteredTeams.map((team) => {
                        const pct = Math.min(
                          100,
                          Math.round(
                            (team.monthlySpendEur / team.monthlyBudgetEur) * 100
                          )
                        );
                        return (
                          <tr
                            key={team.id}
                            className="hover:bg-[var(--color-surface-hover)] transition-colors"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2 font-semibold text-[var(--color-foreground)]">
                                <Wallet className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] shrink-0" />
                                <span>{team.name}</span>
                              </div>
                              <div className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5 pl-5.5">
                                Responsable : {team.lead}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="h-2 w-full bg-[var(--color-surface-muted)] rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    pct >= 80
                                      ? 'bg-[var(--color-arbitration-amber)]'
                                      : 'bg-[var(--color-primary-cobalt)]'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums font-semibold text-[var(--color-foreground)]">
                              {team.monthlySpendEur.toLocaleString('fr-FR')} €
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                              {team.monthlyBudgetEur.toLocaleString('fr-FR')} €
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <StatusBadge
                                label={`${pct} %`}
                                tone={pct >= 80 ? 'amber' : 'cobalt'}
                                monospace
                              />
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

          {activeTab === 'spaces' && (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
              {filteredSpaces.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                  Aucun espace ne correspond à votre recherche.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        <th className="py-3 px-4">Espace</th>
                        <th className="py-3 px-4">Équipe de facturation</th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">Packs actifs</th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">Exécutions (30j)</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Coût estimé</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] text-xs">
                      {filteredSpaces.map((sp) => {
                        const data = spaceSpendMap[sp.id] ?? { eur: 0, runs: 0 };
                        return (
                          <tr
                            key={sp.id}
                            className="hover:bg-[var(--color-surface-hover)] transition-colors"
                          >
                            <td className="py-3 px-4 font-semibold text-[var(--color-foreground)]">
                              {sp.name}
                            </td>
                            <td className="py-3 px-4 text-[var(--color-muted-foreground)]">
                              {sp.billingTeam}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                              {sp.activePackIds.length}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                              {data.runs}
                            </td>
                            <td className="py-3 px-4 font-semibold text-[var(--color-foreground)] text-right whitespace-nowrap tabular-nums">
                              {data.eur.toLocaleString('fr-FR')} €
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
    </div>
  );
}

/* ======================== ADMINISTRATION ======================== */

interface AdminViewProps {
  settings: PlatformSettings;
  packs: Pack[];
  onUpdateSettings: (updates: Partial<PlatformSettings>) => void;
  onToggleGlobalPack: (packId: string) => void;
  onMarkMcpTested: () => void;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'warning') => void;
}

type AdminTab = 'accounts' | 'auth' | 'models' | 'mcp' | 'packs';

function getRoleBadgeTone(roleName: string): 'cobalt' | 'emerald' {
  if (
    roleName.includes('Administrateur') ||
    roleName.includes('Sécurité') ||
    roleName.includes('SecOps')
  ) {
    return 'cobalt';
  }
  return 'emerald';
}

export function AdminView({
  settings,
  packs,
  onUpdateSettings,
  onToggleGlobalPack,
  onMarkMcpTested,
  onNotify,
}: AdminViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('accounts');
  const [searchQuery, setSearchQuery] = useState('');
  const [accounts, setAccounts] = useState<PlatformAccount[]>(
    INITIAL_PLATFORM_ACCOUNTS
  );
  const [secOpsExpanded, setSecOpsExpanded] = useState(false);
  const [rolesMatrixOpen, setRolesMatrixOpen] = useState(false);

  // Account Create / Edit modal state
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [accName, setAccName] = useState('');
  const [accEmail, setAccEmail] = useState('');
  const [accStatus, setAccStatus] = useState<'Actif' | 'Suspendu'>('Actif');
  const [accRoles, setAccRoles] = useState<string[]>(['Contributeur']);
  const [accAttachment, setAccAttachment] = useState('');

  // Auth settings local state
  const [authSsoEnabled, setAuthSsoEnabled] = useState(true);
  const [authMfaRequired, setAuthMfaRequired] = useState(true);
  const [authTokenRotation, setAuthTokenRotation] = useState(true);
  const [authNominativeGit, setAuthNominativeGit] = useState(true);

  const [mcpResults, setMcpResults] = useState<
    Record<string, { status: 'ok' | 'testing'; latencyMs?: number }>
  >({});

  const connectors = useMemo(
    () => [
      {
        id: 'mcp-gitlab',
        name: 'Serveur MCP · GitLab Entreprise',
        endpoint: 'mcp://gitlab.interne/v1',
      },
      {
        id: 'mcp-jira',
        name: 'Serveur MCP · Jira Cloud',
        endpoint: 'mcp://jira.interne/v1',
      },
      {
        id: 'mcp-confluence',
        name: 'Serveur MCP · Confluence',
        endpoint: 'mcp://confluence.interne/v1',
      },
    ],
    []
  );

  const q = searchQuery.trim().toLowerCase();

  const filteredAccounts = useMemo(() => {
    if (!q) return accounts;
    return accounts.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.roles.some((r) => r.toLowerCase().includes(q)) ||
        (a.attachmentLabel ?? '').toLowerCase().includes(q)
    );
  }, [accounts, q]);

  const filteredConnectors = useMemo(() => {
    if (!q) return connectors;
    return connectors.filter(
      (c) =>
        c.name.toLowerCase().includes(q) || c.endpoint.toLowerCase().includes(q)
    );
  }, [connectors, q]);

  const filteredPacks = useMemo(() => {
    if (!q) return packs;
    return packs.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.version.toLowerCase().includes(q)
    );
  }, [packs, q]);

  const runTest = (id: string) => {
    setMcpResults((prev) => ({ ...prev, [id]: { status: 'testing' } }));
    window.setTimeout(() => {
      const latency = 38 + Math.floor(Math.random() * 55);
      setMcpResults((prev) => ({
        ...prev,
        [id]: { status: 'ok', latencyMs: latency },
      }));
      onMarkMcpTested();
    }, 450);
  };

  const openCreateAccountModal = () => {
    setEditingAccountId(null);
    setAccName('');
    setAccEmail('');
    setAccStatus('Actif');
    setAccRoles(['Contributeur']);
    setAccAttachment('Équipe : Équipe Produit Alpha');
    setAccountModalOpen(true);
  };

  const openEditAccountModal = (account: PlatformAccount) => {
    setEditingAccountId(account.id);
    setAccName(account.name);
    setAccEmail(account.email);
    setAccStatus(account.status);
    setAccRoles(account.roles);
    setAccAttachment(account.attachmentLabel ?? '');
    setAccountModalOpen(true);
  };

  const toggleRoleSelection = (roleName: string) => {
    setAccRoles((prev) =>
      prev.includes(roleName)
        ? prev.length > 1
          ? prev.filter((r) => r !== roleName)
          : prev
        : [...prev, roleName]
    );
  };

  const handleSaveAccount = () => {
    const cleanName = accName.trim();
    const cleanEmail = accEmail.trim();
    if (!cleanName || !cleanEmail) return;

    if (editingAccountId) {
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === editingAccountId
            ? {
                ...a,
                name: cleanName,
                email: cleanEmail,
                status: accStatus,
                roles: accRoles,
                attachmentLabel: accAttachment.trim() || undefined,
              }
            : a
        )
      );
      onNotify?.(`Compte « ${cleanName} » mis à jour.`, 'success');
    } else {
      const next: PlatformAccount = {
        id: `acc-${Date.now()}`,
        name: cleanName,
        email: cleanEmail,
        status: accStatus,
        roles: accRoles,
        attachmentLabel: accAttachment.trim() || undefined,
      };
      setAccounts((prev) => [next, ...prev]);
      onNotify?.(`Compte « ${cleanName} » créé.`, 'success');
    }
    setAccountModalOpen(false);
  };

  const handleResetPassword = (account: PlatformAccount) => {
    onNotify?.(
      `Lien de réinitialisation du mot de passe envoyé à ${account.email}.`,
      'info'
    );
  };

  const handleDeleteAccount = (account: PlatformAccount) => {
    setAccounts((prev) => prev.filter((a) => a.id !== account.id));
    onNotify?.(`Compte « ${account.name} » supprimé de l’annuaire.`, 'warning');
  };

  const showSearchToolbar =
    activeTab === 'accounts' || activeTab === 'mcp' || activeTab === 'packs';

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="shield"
        title="Administration"
        subtitle="Gérez les comptes et habilitations, l’authentification, les modèles IA, les connecteurs externes et les packs métiers."
        contextBadge={<StatusBadge label="Administrateur" tone="cobalt" />}
        tabs={
          <OrciaTabStrip<AdminTab>
            ariaLabel="Sections Administration"
            variant="underline"
            activeTabId={activeTab}
            onSelectTab={(tab) => {
              setActiveTab(tab);
              setSearchQuery('');
            }}
            tabs={[
              {
                key: 'accounts',
                label: 'Comptes & Habilitations',
                icon: 'settings.iam',
                count: accounts.length,
              },
              {
                key: 'auth',
                label: 'Authentification',
                icon: 'settings.auth',
              },
              {
                key: 'models',
                label: 'Modèles IA',
                icon: 'settings.models',
              },
              {
                key: 'mcp',
                label: 'Connecteurs',
                icon: 'settings.connectors',
                count: connectors.length,
              },
              {
                key: 'packs',
                label: 'Packs Métiers',
                icon: 'settings.packs',
                count: packs.length,
              },
            ]}
          />
        }
      />

      {showSearchToolbar && (
        <div className="px-6 py-3 bg-[var(--color-surface-base)] border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'accounts'
                  ? 'Rechercher un compte, un email, un rôle ou une équipe…'
                  : activeTab === 'mcp'
                    ? 'Rechercher un connecteur ou un endpoint MCP…'
                    : 'Rechercher un pack ou une catégorie…'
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

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums">
              {activeTab === 'accounts'
                ? `${filteredAccounts.length} compte${filteredAccounts.length > 1 ? 's' : ''}`
                : activeTab === 'mcp'
                  ? `${filteredConnectors.length} connecteur${filteredConnectors.length > 1 ? 's' : ''}`
                  : `${filteredPacks.length} pack${filteredPacks.length > 1 ? 's' : ''}`}
            </span>

            {activeTab === 'accounts' && (
              <>
                <OrciaButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setRolesMatrixOpen(true)}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Consulter la matrice des 7 rôles</span>
                </OrciaButton>
                <OrciaButton
                  variant="primary"
                  size="sm"
                  onClick={openCreateAccountModal}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Nouveau compte</span>
                </OrciaButton>
              </>
            )}
          </div>
        </div>
      )}

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto space-y-5">
          {activeTab === 'accounts' && (
            <>
              <section className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
                <div className="px-5 py-3.5 border-b border-[var(--color-border)] bg-[var(--color-surface-base)]">
                  <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
                    Annuaire des Comptes & Attribution des Rôles
                  </h2>
                  <p className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5">
                    Gérez les comptes utilisateurs humains et techniques, leurs rôles officiels et leur rattachement aux équipes.
                  </p>
                </div>

                {filteredAccounts.length === 0 ? (
                  <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                    Aucun compte ne correspond à votre recherche.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                          <th className="py-3 px-4">Compte</th>
                          <th className="py-3 px-3 whitespace-nowrap">Statut</th>
                          <th className="py-3 px-4">Rôles & Rattachement</th>
                          <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)] text-xs">
                        {filteredAccounts.map((account) => (
                          <tr
                            key={account.id}
                            className="hover:bg-[var(--color-surface-hover)] transition-colors"
                          >
                            <td className="py-3 px-4">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-[var(--color-foreground)]">
                                  {account.name}
                                </span>
                                <StatusBadge
                                  label={account.email}
                                  tone="neutral"
                                  monospace
                                />
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <StatusBadge
                                label={account.status}
                                tone={account.status === 'Actif' ? 'emerald' : 'neutral'}
                              />
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {account.roles.map((r) => (
                                  <StatusBadge
                                    key={r}
                                    label={r}
                                    tone={getRoleBadgeTone(r)}
                                  />
                                ))}
                                {account.attachmentLabel && (
                                  <span className="text-[11px] text-[var(--color-muted-foreground)] ml-1">
                                    · {account.attachmentLabel}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1">
                                <OrciaTooltip content="Réinitialiser le mot de passe">
                                  <button
                                    type="button"
                                    onClick={() => handleResetPassword(account)}
                                    aria-label={`Réinitialiser le mot de passe de ${account.name}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-primary-cobalt)] hover:border-[var(--color-primary-cobalt)]/40 transition-colors"
                                  >
                                    <KeyRound className="w-3.5 h-3.5" />
                                  </button>
                                </OrciaTooltip>
                                <OrciaTooltip content="Modifier le compte">
                                  <button
                                    type="button"
                                    onClick={() => openEditAccountModal(account)}
                                    aria-label={`Modifier ${account.name}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-foreground)] hover:border-[var(--color-border-focus)] transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                </OrciaTooltip>
                                <OrciaTooltip content="Supprimer le compte">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAccount(account)}
                                    aria-label={`Supprimer ${account.name}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-stale-crimson)] hover:border-[var(--color-stale-crimson)]/40 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </OrciaTooltip>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Collapsible SecOps Exceptions Panel */}
              <section className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
                <button
                  type="button"
                  onClick={() => setSecOpsExpanded((prev) => !prev)}
                  className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[var(--color-surface-hover)]/50 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {secOpsExpanded ? (
                        <ChevronDown className="w-4 h-4 text-[var(--color-muted-foreground)] shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[var(--color-muted-foreground)] shrink-0" />
                      )}
                      <span className="text-sm font-semibold text-[var(--color-foreground)]">
                        Exceptions & Isolation de Périmètre (Avancé — SecOps)
                      </span>
                      <StatusBadge label="Gouvernance SecOps" tone="amber" />
                      <StatusBadge
                        label={String(INITIAL_SECOPS_EXCEPTIONS.length)}
                        tone="cobalt"
                        monospace
                      />
                    </div>
                    <p className="text-xs text-[var(--color-muted-foreground)] pl-6">
                      Réservé aux cas particuliers : isoler un espace confidentiel, interdire une action précise ou accorder une dérogation ciblée.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[var(--color-primary-cobalt)] shrink-0">
                    {secOpsExpanded ? 'Replier le panneau' : 'Déplier le panneau'}
                  </span>
                </button>

                {secOpsExpanded && (
                  <div className="border-t border-[var(--color-border)] overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                          <th className="py-3 px-4 whitespace-nowrap">Périmètre</th>
                          <th className="py-3 px-3 whitespace-nowrap">Type de règle</th>
                          <th className="py-3 px-4">Règle appliquée</th>
                          <th className="py-3 px-3 whitespace-nowrap">Responsable</th>
                          <th className="py-3 px-4 text-right whitespace-nowrap">Échéance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)] text-xs">
                        {INITIAL_SECOPS_EXCEPTIONS.map((rule) => (
                          <tr
                            key={rule.id}
                            className="hover:bg-[var(--color-surface-hover)] transition-colors"
                          >
                            <td className="py-3 px-4 whitespace-nowrap font-semibold text-[var(--color-foreground)]">
                              <div className="flex items-center gap-2">
                                <ShieldAlert className="w-3.5 h-3.5 text-[var(--color-arbitration-amber)] shrink-0" />
                                <span>{rule.scopeName}</span>
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <StatusBadge
                                label={rule.ruleType}
                                tone={
                                  rule.ruleType === 'Isolation de périmètre'
                                    ? 'amber'
                                    : rule.ruleType === 'Restriction d’action'
                                      ? 'crimson'
                                      : 'cobalt'
                                }
                              />
                            </td>
                            <td className="py-3 px-4 text-[var(--color-muted-foreground)] leading-relaxed">
                              {rule.summary}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                              {rule.owner}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                              {rule.expiresAt}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {activeTab === 'auth' && (
            <section className="max-w-4xl bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[var(--color-primary-cobalt)]" />
                  <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
                    Politique d’Authentification & Sessions
                  </h2>
                </div>
                <StatusBadge label="OIDC / SAML 2.0" tone="emerald" monospace />
              </div>

              <div className="divide-y divide-[var(--color-border)]">
                <div className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[var(--color-foreground)]">
                      Authentification unique d’entreprise (SSO OIDC / SAML 2.0)
                    </div>
                    <p className="text-xs text-[var(--color-muted-foreground)]">
                      Fédère la connexion des collaborateurs via le fournisseur d’identité du groupe et synchronise automatiquement les groupes.
                    </p>
                  </div>
                  <OrciaSwitch
                    checked={authSsoEnabled}
                    onCheckedChange={(checked) => {
                      setAuthSsoEnabled(checked);
                      onNotify?.(
                        `SSO Entreprise ${checked ? 'activé' : 'désactivé'}.`,
                        'info'
                      );
                    }}
                    ariaLabel="SSO Entreprise"
                  />
                </div>

                <div className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[var(--color-foreground)]">
                      Double authentification (MFA) obligatoire
                    </div>
                    <p className="text-xs text-[var(--color-muted-foreground)]">
                      Exige un second facteur FIDO2 ou TOTP pour les administrateurs, responsables de BU et validations de jalons humains critiques.
                    </p>
                  </div>
                  <OrciaSwitch
                    checked={authMfaRequired}
                    onCheckedChange={(checked) => {
                      setAuthMfaRequired(checked);
                      onNotify?.(
                        `MFA obligatoire ${checked ? 'activé' : 'désactivé'}.`,
                        'info'
                      );
                    }}
                    ariaLabel="MFA obligatoire"
                  />
                </div>

                <div className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[var(--color-foreground)]">
                      Rotation automatique des jetons d’accès (90 jours)
                    </div>
                    <p className="text-xs text-[var(--color-muted-foreground)]">
                      Met automatiquement en pause les sondes de synchronisation lorsque le jeton d’un référent arrive à échéance.
                    </p>
                  </div>
                  <OrciaSwitch
                    checked={authTokenRotation}
                    onCheckedChange={(checked) => {
                      setAuthTokenRotation(checked);
                      onNotify?.(
                        `Rotation des jetons 90j ${checked ? 'activée' : 'désactivée'}.`,
                        'info'
                      );
                    }}
                    ariaLabel="Rotation automatique des jetons"
                  />
                </div>

                <div className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[var(--color-foreground)]">
                      Attribution nominative GitHub / GitLab
                    </div>
                    <p className="text-xs text-[var(--color-muted-foreground)]">
                      Applique les droits individuels du collaborateur connecté lors des lectures/écritures sur les dépôts rattachés dans Mes Sources.
                    </p>
                  </div>
                  <OrciaSwitch
                    checked={authNominativeGit}
                    onCheckedChange={(checked) => {
                      setAuthNominativeGit(checked);
                      onNotify?.(
                        `Attribution nominative GitHub / GitLab ${checked ? 'activée' : 'désactivée'}.`,
                        'info'
                      );
                    }}
                    ariaLabel="Attribution nominative GitHub / GitLab"
                  />
                </div>
              </div>
            </section>
          )}

          {activeTab === 'models' && (
            <section className="max-w-4xl bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[var(--color-primary-cobalt)]" />
                  <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
                    Paramètres des modèles IA
                  </h2>
                </div>
                <StatusBadge
                  label={`Modèle : ${settings.activeModelName}`}
                  tone="cyan"
                />
              </div>

              <div className="divide-y divide-[var(--color-border)]">
                <div className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[var(--color-foreground)]">
                      Prise en charge des outils (Tool Calling)
                    </div>
                    <p className="text-xs text-[var(--color-muted-foreground)]">
                      Autorise les agents à invoquer les outils MCP et connecteurs d’espace. Met à jour en direct l’indicateur de capacité dans Mon Assistant.
                    </p>
                  </div>
                  <OrciaSwitch
                    checked={settings.toolCallingEnabled}
                    onCheckedChange={(checked) =>
                      onUpdateSettings({ toolCallingEnabled: checked })
                    }
                    ariaLabel="Prise en charge des outils (Tool Calling)"
                    testId="admin-switch-tool-calling"
                  />
                </div>

                <div className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[var(--color-foreground)]">
                      Indexation documentaire (Embeddings)
                    </div>
                    <p className="text-xs text-[var(--color-muted-foreground)]">
                      Active la recherche sémantique sur les sources connectées et résout le prérequis inter-rôles affiché sur le Cockpit des équipes.
                    </p>
                  </div>
                  <OrciaSwitch
                    checked={settings.embeddingsConfigured}
                    onCheckedChange={(checked) =>
                      onUpdateSettings({ embeddingsConfigured: checked })
                    }
                    ariaLabel="Indexation documentaire (Embeddings)"
                    testId="admin-switch-embeddings"
                  />
                </div>
              </div>
            </section>
          )}

          {activeTab === 'mcp' && (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
              {filteredConnectors.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                  Aucun connecteur MCP ne correspond à votre recherche.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        <th className="py-3 px-4">Connecteur MCP</th>
                        <th className="py-3 px-4">Endpoint</th>
                        <th className="py-3 px-3 whitespace-nowrap">État</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] text-xs">
                      {filteredConnectors.map((conn) => {
                        const res = mcpResults[conn.id];
                        const isTesting = res?.status === 'testing';
                        return (
                          <tr
                            key={conn.id}
                            className="hover:bg-[var(--color-surface-hover)] transition-colors"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2 font-semibold text-[var(--color-foreground)]">
                                <Plug className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0" />
                                <span>{conn.name}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] text-[var(--color-muted-foreground)]">
                              {conn.endpoint}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              {res?.status === 'ok' ? (
                                <StatusBadge
                                  label={`Opérationnel · ${res.latencyMs} ms`}
                                  tone="emerald"
                                  monospace
                                />
                              ) : isTesting ? (
                                <StatusBadge label="Test en cours…" tone="cobalt" />
                              ) : (
                                <StatusBadge label="Non testé" tone="neutral" />
                              )}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <OrciaTooltip
                                content={
                                  isTesting
                                    ? 'Test de connexion en cours…'
                                    : 'Tester la connexion MCP'
                                }
                              >
                                <button
                                  type="button"
                                  disabled={isTesting}
                                  onClick={() => runTest(conn.id)}
                                  aria-label={`Tester ${conn.name}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-primary-cobalt)] hover:border-[var(--color-primary-cobalt)]/40 disabled:opacity-60 transition-colors"
                                >
                                  <RefreshCw
                                    className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`}
                                  />
                                </button>
                              </OrciaTooltip>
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

          {activeTab === 'packs' && (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
              {filteredPacks.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                  Aucun pack ne correspond à votre recherche.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        <th className="py-3 px-4">Pack</th>
                        <th className="py-3 px-3 whitespace-nowrap">Catégorie</th>
                        <th className="py-3 px-3 whitespace-nowrap">Contenu</th>
                        <th className="py-3 px-3 whitespace-nowrap">Catalogue</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] text-xs">
                      {filteredPacks.map((pack) => (
                        <tr
                          key={pack.id}
                          className="hover:bg-[var(--color-surface-hover)] transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <Package className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0" />
                              <span className="font-semibold text-[var(--color-foreground)]">
                                {pack.name}
                              </span>
                              <StatusBadge
                                label={`v${pack.version}`}
                                tone="cyan"
                                monospace
                              />
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                            {pack.category}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                            {pack.agentIds.length} agents · {pack.processIds.length} processus
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <StatusBadge
                              label={
                                pack.globallyEnabled
                                  ? 'Publié au catalogue'
                                  : 'Masqué'
                              }
                              tone={pack.globallyEnabled ? 'emerald' : 'neutral'}
                            />
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <OrciaTooltip
                              content={
                                pack.globallyEnabled
                                  ? 'Masquer du catalogue'
                                  : 'Publier au catalogue'
                              }
                            >
                              <button
                                type="button"
                                onClick={() => onToggleGlobalPack(pack.id)}
                                aria-label={
                                  pack.globallyEnabled
                                    ? `Masquer ${pack.name}`
                                    : `Publier ${pack.name}`
                                }
                                className={`w-8 h-8 inline-flex items-center justify-center rounded-lg border transition-colors ${
                                  pack.globallyEnabled
                                    ? 'bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border-[var(--color-border)] hover:text-[var(--color-foreground)] hover:border-[var(--color-border-focus)]'
                                    : 'text-white bg-[var(--color-primary-cobalt)] border-transparent hover:bg-[var(--color-action-primary-hover)]'
                                }`}
                              >
                                {pack.globallyEnabled ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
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
          )}
        </div>
      </div>

      {/* 7 Roles Matrix Dialog */}
      <OrciaDialog
        open={rolesMatrixOpen}
        onOpenChange={setRolesMatrixOpen}
        title="Matrice des 7 rôles officiels ORCIA"
        description="Référentiel des habilitations par rôle et périmètre d’application."
        contentClassName="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="border border-[var(--color-border)] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Rôle</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Périmètre</th>
                    <th className="py-2.5 px-3.5">Permissions clés</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {PLATFORM_ROLES_MATRIX.map((entry) => (
                    <tr key={entry.role}>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <StatusBadge
                          label={entry.role}
                          tone={getRoleBadgeTone(entry.role)}
                        />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                        {entry.scope}
                      </td>
                      <td className="py-2.5 px-3.5 text-[var(--color-foreground)] leading-relaxed">
                        {entry.permissions}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-[var(--color-border)]">
            <OrciaButton
              variant="primary"
              size="sm"
              onClick={() => setRolesMatrixOpen(false)}
            >
              Fermer
            </OrciaButton>
          </div>
        </div>
      </OrciaDialog>

      {/* Create / Edit Account Dialog */}
      <OrciaDialog
        open={accountModalOpen}
        onOpenChange={setAccountModalOpen}
        title={editingAccountId ? 'Modifier le compte' : 'Nouveau compte utilisateur'}
        description="Attribuez un ou plusieurs rôles officiels et précisez le rattachement organisationnel."
        contentClassName="max-w-lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--color-foreground)]">
                Nom complet
              </span>
              <input
                type="text"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="ex. Marc Delacroix"
                className="w-full px-3 py-2 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--color-foreground)]">
                Email
              </span>
              <input
                type="email"
                value={accEmail}
                onChange={(e) => setAccEmail(e.target.value)}
                placeholder="marc.delacroix@groupe-horizon.fr"
                className="w-full px-3 py-2 text-xs font-mono bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--color-foreground)]">
                Statut du compte
              </span>
              <select
                value={accStatus}
                onChange={(e) =>
                  setAccStatus(e.target.value as 'Actif' | 'Suspendu')
                }
                className="w-full px-3 py-2 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
              >
                <option value="Actif">Actif</option>
                <option value="Suspendu">Suspendu</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--color-foreground)]">
                Rattachement
              </span>
              <input
                type="text"
                value={accAttachment}
                onChange={(e) => setAccAttachment(e.target.value)}
                placeholder="ex. Équipe : Équipe Produit Alpha"
                className="w-full px-3 py-2 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--color-foreground)]">
              Rôles attribués
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PLATFORM_ROLES_MATRIX.map((r) => {
                const checked = accRoles.includes(r.role);
                return (
                  <label
                    key={r.role}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[var(--color-badge-cobalt-bg)] border-[var(--color-primary-cobalt)]/40 text-[var(--color-foreground)]'
                        : 'bg-[var(--color-surface-base)] border-[var(--color-border)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRoleSelection(r.role)}
                      className="rounded border-[var(--color-border)]"
                    />
                    <span className="truncate">{r.role}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
            <OrciaButton
              variant="secondary"
              size="sm"
              onClick={() => setAccountModalOpen(false)}
            >
              Annuler
            </OrciaButton>
            <OrciaButton
              variant="primary"
              size="sm"
              disabled={!accName.trim() || !accEmail.trim()}
              onClick={handleSaveAccount}
            >
              {editingAccountId ? 'Enregistrer' : 'Créer le compte'}
            </OrciaButton>
          </div>
        </div>
      </OrciaDialog>
    </div>
  );
}

/* ======================== AIDE (PLATFORM) ======================== */

interface HelpPlatformViewProps {
  onOpenCommandPalette: () => void;
  onToggleHelpDrawer: () => void;
}

export function HelpPlatformView({
  onOpenCommandPalette,
  onToggleHelpDrawer,
}: HelpPlatformViewProps) {
  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="help"
        title="Aide"
        subtitle="Repères d’utilisation de la navigation contextuelle, des rôles et des packs d’espace"
        secondaryActions={
          <OrciaButton
            variant="secondary"
            size="sm"
            onClick={onToggleHelpDrawer}
          >
            <span>Basculer le tiroir d'aide</span>
          </OrciaButton>
        }
        primaryAction={
          <OrciaButton
            variant="primary"
            size="sm"
            onClick={onOpenCommandPalette}
          >
            <span>Recherche rapide ⌘K</span>
          </OrciaButton>
        }
      />

      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-5 space-y-2.5 shadow-[var(--shadow-card)]">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-foreground)]">
                <HelpCircle className="w-4 h-4 text-[var(--color-primary-cobalt)]" />
                <span>Barre latérale contextuelle unique</span>
              </div>
              <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                La barre gauche de 240 px s’adapte au contexte : en mode <strong>Plateforme</strong>, elle affiche vos surfaces transverses et la liste de vos espaces. En entrant dans un <strong>Espace</strong>, elle bascule proprement vers ses outils (Mon Travail & Configuration) avec un sélecteur d’espace rapide en en-tête.
              </p>
            </div>

            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-5 space-y-2.5 shadow-[var(--shadow-card)]">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-foreground)]">
                <Keyboard className="w-4 h-4 text-[var(--color-primary-cobalt)]" />
                <span>Raccourcis clavier</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <tbody className="divide-y divide-[var(--color-border)]">
                    <tr>
                      <td className="py-2 text-[var(--color-muted-foreground)]">
                        Replier / déplier le menu latéral
                      </td>
                      <td className="py-2 text-right">
                        <kbd className="px-2 py-0.5 font-mono text-[11px] bg-[var(--color-surface-base)] border border-[var(--color-border)] rounded">
                          [
                        </kbd>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 text-[var(--color-muted-foreground)]">
                        Ouvrir la recherche rapide (espaces, agents, processus)
                      </td>
                      <td className="py-2 text-right">
                        <kbd className="px-2 py-0.5 font-mono text-[11px] bg-[var(--color-surface-base)] border border-[var(--color-border)] rounded">
                          ⌘K
                        </kbd>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
