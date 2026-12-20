import React, { useState } from 'react';
import {
  ArrowUpRight,
  BookMarked,
  Check,
  CheckCircle2,
  Copy,
  Database,
  FileText,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import {
  Deliverable,
  GlossaryTerm,
  Pack,
  ReviewGate,
  Space,
  SpaceSection,
  UserRole,
} from '../../types';
import {
  BILLING_TEAMS,
  canManageSpace,
  getMissingSourcesForPack,
} from '../../data/mockData';

/* ======================== SOURCES VIEW ======================== */

interface SourcesViewProps {
  space: Space;
  role: UserRole;
  packs: Pack[];
  onToggleSource: (spaceId: string, sourceId: string) => void;
  onNavigateSpaceSection: (section: SpaceSection) => void;
  onCopyRequest: (text: string, toastMessage: string) => void;
}

export function SourcesView({
  space,
  role,
  packs,
  onToggleSource,
  onNavigateSpaceSection,
  onCopyRequest,
}: SourcesViewProps) {
  const canManage = canManageSpace(role, space);

  const missingByActivePacks = new Set(
    packs
      .filter((p) => space.activePackIds.includes(p.id))
      .flatMap((p) => getMissingSourcesForPack(p, space))
  );

  return (
    <div className="max-w-5xl mx-auto px-6 py-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--color-foreground)]">
            Sources · {space.name}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
            Connectez les dépôts et espaces documentaires accessibles aux agents de cet espace.
          </p>
        </div>
        <span className="text-xs font-medium text-[var(--color-muted-foreground)] tabular-nums">
          {space.sources.filter((s) => s.connected).length} / {space.sources.length}{' '}
          connectée(s)
        </span>
      </div>

      {missingByActivePacks.size > 0 && (
        <div className="bg-[var(--color-arbitration-bg)] border border-[var(--color-arbitration-amber)]/35 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-[var(--color-muted-foreground)]">
            <Lock className="w-4 h-4 text-[var(--color-muted-foreground)] shrink-0" />
            <span>
              La connexion de nouvelles sources sur un espace d’équipe est gérée par un Responsable d’Équipe.
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onCopyRequest(
                `Bonjour, pourriez-vous connecter les sources requises sur l'espace « ${space.name} » dans ORCIA ? Merci.`,
                'Demande copiée pour votre Responsable d’Équipe.'
              )
            }
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--color-foreground)] bg-[var(--color-surface-base)] border border-[var(--color-border)] hover:bg-[var(--color-surface-muted)] rounded-lg transition-colors whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
            <span>Copier la demande</span>
          </button>
        </div>
      )}

      <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] divide-y divide-[var(--color-border)]">
        {space.sources.map((src) => {
          const isRequested = missingByActivePacks.has(src.type);
          return (
            <div
              key={src.id}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[var(--color-surface-hover)] transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    src.connected
                      ? 'bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)]'
                      : isRequested
                        ? 'bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)]'
                        : 'bg-[var(--color-surface-muted)] text-[var(--color-muted-foreground)]'
                  }`}
                >
                  <Database className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[var(--color-foreground)]">
                      {src.type}
                    </span>
                    <span className="text-xs text-[var(--color-muted-foreground)]">·</span>
                    <span className="text-xs text-[var(--color-muted-foreground)]">{src.label}</span>
                    {isRequested && !src.connected && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)] border border-[var(--color-arbitration-amber)]/35">
                        Requis par un pack actif
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[var(--color-muted-foreground)] mt-0.5 flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[11px] text-[var(--color-muted-foreground)]">
                      {src.target}
                    </span>
                    {src.connected && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[var(--color-gate-emerald)] font-medium">
                          <RefreshCw className="w-3 h-3" />
                          Synchronisé ({src.lastSync})
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {src.documentsCount} éléments
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={!canManage}
                onClick={() => onToggleSource(space.id, src.id)}
                className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap self-start sm:self-center ${
                  !canManage
                    ? 'bg-[var(--color-surface-muted)] text-[var(--color-muted-foreground)] cursor-not-allowed'
                    : src.connected
                      ? 'bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-stale-crimson)] hover:border-[var(--color-stale-crimson)]/45'
                      : 'bg-[var(--color-primary-cobalt)] text-white hover:bg-[var(--color-action-primary-hover)]'
                }`}
              >
                {src.connected ? 'Déconnecter' : 'Connecter'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ======================== REVUES VIEW ======================== */

interface ReviewsViewProps {
  space: Space;
  role: UserRole;
  reviews: ReviewGate[];
  onDecideReview: (
    reviewId: string,
    decision: 'Approuvée' | 'Corrections demandées'
  ) => void;
}

export function ReviewsView({
  space,
  role,
  reviews,
  onDecideReview,
}: ReviewsViewProps) {
  const spaceReviews = reviews.filter((r) => r.spaceId === space.id);
  const canApprove = canManageSpace(role, space);

  const badgeClass = (status: ReviewGate['status']) => {
    switch (status) {
      case 'En attente':
        return 'bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)] border-[var(--color-arbitration-amber)]/35';
      case 'Approuvée':
        return 'bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)] border-[var(--color-gate-emerald)]/35';
      case 'Corrections demandées':
        return 'bg-[var(--color-surface-muted)] text-[var(--color-foreground)] border-[var(--color-border)]';
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--color-foreground)]">
            Revues · {space.name}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
            Jalons de validation humaine déclenchés par les processus à impact de cet espace.
          </p>
        </div>
        <span className="text-xs font-medium text-[var(--color-muted-foreground)] tabular-nums">
          {spaceReviews.filter((r) => r.status === 'En attente').length} en
          attente
        </span>
      </div>

      {spaceReviews.length === 0 ? (
        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-6 py-12 text-center">
          <CheckCircle2 className="w-6 h-6 text-[var(--color-gate-emerald)] mx-auto mb-2" />
          <div className="text-sm font-medium text-[var(--color-foreground)]">
            Aucune revue sur cet espace
          </div>
          <p className="text-xs text-[var(--color-muted-foreground)] mt-1">
            Les jalons humains générés par vos processus apparaîtront ici.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {spaceReviews.map((rev) => (
            <article
              key={rev.id}
              className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-5 shadow-[var(--shadow-card)] space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[var(--color-muted-foreground)] flex-wrap">
                    <span>{rev.processName}</span>
                    <span aria-hidden="true">·</span>
                    <span>Demandé par {rev.requestedBy}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{rev.requestedAt}</span>
                  </div>
                  <h2 className="text-base font-semibold text-[var(--color-foreground)]">
                    {rev.title}
                  </h2>
                  <p className="text-xs text-[var(--color-muted-foreground)]">{rev.impactSummary}</p>
                </div>

                <span
                  className={`shrink-0 inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-md border self-start ${badgeClass(
                    rev.status
                  )}`}
                >
                  {rev.status}
                </span>
              </div>

              <div className="rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)] p-3.5 space-y-1">
                <div className="text-xs font-semibold text-[var(--color-foreground)]">
                  Synthèse · {rev.artifactTitle}
                </div>
                <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                  {rev.excerpt}
                </p>
              </div>

              {rev.status === 'En attente' ? (
                <div className="pt-2 border-t border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
                  {!canApprove ? (
                    <span className="text-xs text-[var(--color-muted-foreground)]">
                      En attente d’approbation par un Responsable d’Équipe.
                    </span>
                  ) : (
                    <>
                      <span className="text-xs text-[var(--color-muted-foreground)]">
                        Votre décision mettra immédiatement à jour le processus et le Cockpit.
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onDecideReview(rev.id, 'Corrections demandées')
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--color-foreground)] bg-[var(--color-surface-card)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                          <span>Demander des corrections</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDecideReview(rev.id, 'Approuvée')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approuver</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="pt-2 border-t border-[var(--color-border)] text-xs text-[var(--color-muted-foreground)]">
                  Décision enregistrée par {rev.decidedBy ?? 'Camille Laurent'}.
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/* ======================== LIVRABLES VIEW ======================== */

interface DeliverablesViewProps {
  space: Space;
  deliverables: Deliverable[];
}

export function DeliverablesView({
  space,
  deliverables,
}: DeliverablesViewProps) {
  const [selected, setSelected] = useState<Deliverable | null>(null);
  const spaceDeliverables = deliverables.filter((d) => d.spaceId === space.id);

  const statusTone = (status: Deliverable['status']) => {
    switch (status) {
      case 'Validé':
        return 'bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)] border-[var(--color-gate-emerald)]/35';
      case 'En revue':
        return 'bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)] border-[var(--color-arbitration-amber)]/35';
      case 'Brouillon':
        return 'bg-[var(--color-surface-muted)] text-[var(--color-foreground)] border-[var(--color-border)]';
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--color-foreground)]">
            Livrables · {space.name}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
            Documents structurés produits par les processus de cet espace.
          </p>
        </div>
        <span className="text-xs font-medium text-[var(--color-muted-foreground)] tabular-nums">
          {spaceDeliverables.length} livrable(s)
        </span>
      </div>

      {spaceDeliverables.length === 0 ? (
        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
          Aucun livrable généré dans cet espace pour le moment.
        </div>
      ) : (
        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                  <th className="py-2.5 px-5">Document</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Statut</th>
                  <th className="py-2.5 px-4">Auteur</th>
                  <th className="py-2.5 px-5 text-right">Mis à jour</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)] text-sm">
                {spaceDeliverables.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelected(item)}
                    className="hover:bg-[var(--color-surface-hover)] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-2 font-medium text-[var(--color-foreground)]">
                        <FileText className="w-4 h-4 text-[var(--color-primary-cobalt)] shrink-0" />
                        <span>{item.title}</span>
                      </div>
                      <div className="text-xs text-[var(--color-muted-foreground)] mt-0.5 pl-6">
                        {item.summary}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--color-muted-foreground)] whitespace-nowrap">
                      {item.type}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border ${statusTone(
                          item.status
                        )}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--color-muted-foreground)] whitespace-nowrap">
                      {item.author}
                    </td>
                    <td className="py-3 px-5 text-xs text-[var(--color-muted-foreground)] text-right whitespace-nowrap tabular-nums">
                      {item.updatedAt}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-modal-backdrop)] backdrop-blur-[1px] p-4"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-2xl bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-[var(--color-muted-foreground)]">
                  {selected.type} · {selected.sourceProcess}
                </div>
                <h3 className="text-base font-semibold text-[var(--color-foreground)] mt-0.5">
                  {selected.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1 text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] rounded-lg hover:bg-[var(--color-surface-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-sm text-[var(--color-foreground)] leading-relaxed whitespace-pre-line bg-[var(--color-surface-base)] border border-[var(--color-border)] rounded-lg p-4">
                {selected.contentPreview}
              </div>
              <div className="flex items-center justify-between text-xs text-[var(--color-muted-foreground)]">
                <span>
                  Auteur : {selected.author} · {selected.updatedAt}
                </span>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-3.5 py-1.5 font-medium text-[var(--color-foreground)] bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-lg hover:bg-[var(--color-surface-hover)]"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ======================== GLOSSAIRE VIEW ======================== */

interface GlossaryViewProps {
  space: Space;
  terms: GlossaryTerm[];
  onAddTerm: (spaceId: string, term: string, definition: string) => void;
  onPromoteTerm: (term: GlossaryTerm, space: Space) => void;
}

export function GlossaryView({
  space,
  terms,
  onAddTerm,
  onPromoteTerm,
}: GlossaryViewProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [termName, setTermName] = useState('');
  const [termDef, setTermDef] = useState('');

  // Inherit Organisation + Team (ONLY if not Personal Space and billingTeam matches) + Space local terms
  const visibleTerms = terms.filter((t) => {
    if (t.scope === 'Organisation') return true;
    if (t.scope === 'Équipe') {
      return !space.isPersonal && !!space.billingTeam && t.teamName === space.billingTeam;
    }
    return t.spaceId === space.id;
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!termName.trim() || !termDef.trim()) return;
    onAddTerm(space.id, termName.trim(), termDef.trim());
    setTermName('');
    setTermDef('');
    setShowAddForm(false);
  };

  const scopeBadge = (t: GlossaryTerm) => {
    if (t.scope === 'Organisation') {
      return {
        label: `Organisation · ${t.level}`,
        cls: 'bg-[var(--color-surface-muted)] text-[var(--color-foreground)] border-[var(--color-border)]',
      };
    }
    if (t.scope === 'Équipe' && t.teamName) {
      return {
        label: `Équipe · ${t.teamName}`,
        cls: 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)] border-[var(--color-badge-cobalt-border)]',
      };
    }
    return {
      label: space.isPersonal ? 'Espace personnel' : 'Espace',
      cls: 'bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)] border-[var(--color-gate-emerald)]/35',
    };
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--color-foreground)]">
            Glossaire · {space.name}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
            {space.isPersonal
              ? 'Définitions héritées de l’Organisation et termes privés de votre espace personnel.'
              : `Définitions héritées (Organisation et ${space.billingTeam}) enrichies par le vocabulaire de cet espace.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Ajouter un terme</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="bg-[var(--color-surface-card)] border border-[var(--color-badge-cobalt-border)] rounded-xl p-5 space-y-4 shadow-[var(--shadow-card)]"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1">
                Terme métier
              </label>
              <input
                type="text"
                value={termName}
                onChange={(e) => setTermName(e.target.value)}
                placeholder="ex. Jeton d'idempotence"
                className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-2 text-sm focus:border-[var(--color-border-focus)] focus:outline-none"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1">
                Définition applicable dans l’espace
              </label>
              <input
                type="text"
                value={termDef}
                onChange={(e) => setTermDef(e.target.value)}
                placeholder="Précisez la définition utilisée par les agents et livrables…"
                className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-2 text-sm focus:border-[var(--color-border-focus)] focus:outline-none"
                required
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 text-xs font-medium text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] rounded-lg"
            >
              Enregistrer (niveau Espace)
            </button>
          </div>
        </form>
      )}

      <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] divide-y divide-[var(--color-border)]">
        {visibleTerms.map((term) => {
          const badge = scopeBadge(term);
          return (
            <div
              key={term.id}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <BookMarked className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0" />
                  <span className="text-sm font-semibold text-[var(--color-foreground)]">
                    {term.term}
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md border ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed pl-6">
                  {term.definition}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0 pl-6 sm:pl-0">
                {term.scope === 'Espace' && !space.isPersonal && (
                  <button
                    type="button"
                    onClick={() => onPromoteTerm(term, space)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary-cobalt)] hover:text-[var(--color-badge-cobalt-fg)] whitespace-nowrap"
                  >
                    <span>Proposer L4 → L3</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <span className="text-[11px] text-[var(--color-muted-foreground)] tabular-nums whitespace-nowrap">
                  {term.updatedAt}
                </span>
              </div>
            </div>
          );
        })}
      </div>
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

export function SettingsView({
  space,
  role,
  onUpdateSpace,
}: SettingsViewProps) {
  const canManage = canManageSpace(role, space);
  const [name, setName] = useState(space.name);
  const [billingTeam, setBillingTeam] = useState(
    space.billingTeam ?? BILLING_TEAMS[0]
  );

  // Sync local state when space changes
  React.useEffect(() => {
    setName(space.name);
    setBillingTeam(space.billingTeam ?? BILLING_TEAMS[0]);
  }, [space.id, space.name, space.billingTeam]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !name.trim()) return;
    onUpdateSpace(space.id, {
      name: space.isPersonal ? space.name : name.trim(),
      billingTeam: space.isPersonal ? null : billingTeam,
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-7 space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--color-foreground)]">
          Paramètres · {space.name}
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
          Identité, rattachement budgétaire et membres habilités sur cet espace.
        </p>
      </div>

      {/* General Settings Card */}
      <form
        onSubmit={handleSave}
        className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden"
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
                className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] disabled:bg-[var(--color-surface-base)] disabled:text-[var(--color-muted-foreground)] px-3.5 py-2 text-sm text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--color-foreground)] mb-1.5">
                Équipe de facturation
              </label>
              {space.isPersonal ? (
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-base)] px-3.5 py-2 text-sm text-[var(--color-muted-foreground)]">
                  Espace personnel (exclu des budgets d'équipe)
                </div>
              ) : (
                <select
                  value={billingTeam}
                  disabled={!canManage}
                  onChange={(e) => setBillingTeam(e.target.value)}
                  className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] disabled:bg-[var(--color-surface-base)] disabled:text-[var(--color-muted-foreground)] px-3.5 py-2 text-sm text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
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
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] rounded-lg transition-colors"
              >
                Enregistrer les modifications
              </button>
            </div>
          )}
        </div>
      </form>

      {/* Members List */}
      <section className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[var(--color-muted-foreground)]" />
            <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
              Membres de l'espace
            </h2>
          </div>
          <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums">
            {space.members.length} membre(s)
          </span>
        </div>

        <div className="divide-y divide-[var(--color-border)]">
          {space.members.map((member) => (
            <div
              key={member.id}
              className="px-6 py-3.5 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-full bg-[var(--color-surface-muted)] text-[var(--color-foreground)] text-xs font-semibold flex items-center justify-center shrink-0">
                  {member.initials}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--color-foreground)] truncate">
                    {member.name}
                  </div>
                  <div className="text-xs text-[var(--color-muted-foreground)] truncate">
                    {member.email}
                  </div>
                </div>
              </div>
              <span className="text-xs font-medium text-[var(--color-muted-foreground)] whitespace-nowrap">
                {member.role}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
