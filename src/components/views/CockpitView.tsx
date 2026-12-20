import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  FolderKanban,
  Info,
  Search,
  X,
} from 'lucide-react';
import {
  PlatformSection,
  PlatformSettings,
  ProcessRun,
  ReviewGate,
  Space,
  SpaceSection,
  UserRole,
} from '../../types';
import { CURRENT_USER } from '../../data/mockData';
import {
  OrciaButton,
  OrciaTabStrip,
  OrciaTooltip,
  StatusBadge,
  type StatusBadgeTone,
} from '../../design-system';
import { OrciaIntegratedPageHeader } from '../../proposals/primitives/OrciaIntegratedPageHeader';

interface CockpitViewProps {
  role: UserRole;
  spaces: Space[];
  reviews: ReviewGate[];
  runs: ProcessRun[];
  platformSettings: PlatformSettings;
  dismissedOnboardingByRole: Record<UserRole, boolean>;
  completedStepsByRole: Record<UserRole, string[]>;
  onDismissOnboarding: (role: UserRole) => void;
  onToggleStep: (role: UserRole, stepId: string) => void;
  onNavigateSpace: (spaceId: string, section: SpaceSection) => void;
  onNavigatePlatform: (section: PlatformSection) => void;
  onCopyRequest: (text: string, toastMessage: string) => void;
}

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  done: boolean;
  actionLabel?: string;
  onAction?: () => void;
}

type CockpitTab = 'overview' | 'reviews' | 'activity';

function runStatusTone(status: ProcessRun['status']): StatusBadgeTone {
  switch (status) {
    case 'Terminé':
      return 'emerald';
    case 'En attente de revue':
      return 'amber';
    case 'En cours':
      return 'cobalt';
    case 'Erreur':
      return 'crimson';
  }
}

export function CockpitView({
  role,
  spaces,
  reviews,
  runs,
  platformSettings,
  dismissedOnboardingByRole,
  completedStepsByRole,
  onDismissOnboarding,
  onToggleStep,
  onNavigateSpace,
  onNavigatePlatform,
  onCopyRequest,
}: CockpitViewProps) {
  const [activeTab, setActiveTab] = useState<CockpitTab>('overview');
  const [timeframe, setTimeframe] = useState<'24h' | '7j'>('24h');
  const [searchQuery, setSearchQuery] = useState('');

  const pendingReviews = useMemo(
    () => reviews.filter((r) => r.status === 'En attente'),
    [reviews]
  );

  const q = searchQuery.trim().toLowerCase();

  const filteredPendingReviews = useMemo(() => {
    if (!q) return pendingReviews;
    return pendingReviews.filter(
      (rev) =>
        rev.title.toLowerCase().includes(q) ||
        rev.spaceName.toLowerCase().includes(q) ||
        rev.processName.toLowerCase().includes(q) ||
        rev.impactSummary.toLowerCase().includes(q) ||
        rev.requestedBy.toLowerCase().includes(q)
    );
  }, [pendingReviews, q]);

  const filteredRuns = useMemo(() => {
    const base =
      timeframe === '24h' ? runs.filter((r) => r.timeframe === '24h') : runs;
    if (!q) return base;
    return base.filter(
      (run) =>
        run.processName.toLowerCase().includes(q) ||
        run.spaceName.toLowerCase().includes(q) ||
        run.summary.toLowerCase().includes(q) ||
        run.status.toLowerCase().includes(q)
    );
  }, [runs, timeframe, q]);

  const firstTeamSpace = spaces.find((s) => !s.isPersonal) ?? spaces[0];
  const personalSpace = spaces.find((s) => s.isPersonal) ?? spaces[0];
  const manualCompleted = completedStepsByRole[role] ?? [];

  // Role-strict onboarding steps (no Admin internals leaked to Team Lead or Contributor)
  const buildOnboarding = (): {
    title: string;
    subtitle: string;
    steps: OnboardingStep[];
    showCrossRolePrereq: boolean;
  } => {
    if (role === 'Administrateur de plateforme') {
      const steps: OnboardingStep[] = [
        {
          id: 'admin-model',
          title: 'Vérifier le modèle IA actif et la prise en charge des outils',
          description:
            'Contrôlez le fournisseur principal (Gemini 2.5 Pro) et l’activation du Tool Calling.',
          done:
            platformSettings.toolCallingEnabled ||
            manualCompleted.includes('admin-model'),
          actionLabel: 'Ouvrir Administration',
          onAction: () => onNavigatePlatform('admin'),
        },
        {
          id: 'admin-embeddings',
          title: 'Activer l’indexation documentaire (Embeddings)',
          description:
            'Débloque la recherche sémantique sur les sources connectées dans tous les espaces.',
          done: platformSettings.embeddingsConfigured,
          actionLabel: 'Configurer',
          onAction: () => onNavigatePlatform('admin'),
        },
        {
          id: 'admin-mcp',
          title: 'Valider les connecteurs d’entreprise sur le banc de test MCP',
          description:
            'Assurez-vous que GitLab, Jira et Confluence répondent avant ouverture aux équipes.',
          done: manualCompleted.includes('admin-mcp'),
          actionLabel: 'Tester MCP',
          onAction: () => onNavigatePlatform('admin'),
        },
      ];
      return {
        title: 'Mise en service plateforme',
        subtitle:
          'Étapes de gouvernance réservées aux Administrateurs de plateforme.',
        steps,
        showCrossRolePrereq: false,
      };
    }

    if (role === "Responsable d'Équipe") {
      const hasFullyLinkedTeamPack = spaces
        .filter((s) => !s.isPersonal)
        .some((s) => s.sources.filter((src) => src.connected).length >= 3);

      const steps: OnboardingStep[] = [
        {
          id: 'lead-packs',
          title: 'Vérifier les packs activés sur vos espaces d’équipe',
          description:
            'Sélectionnez les packs SDLC, Documentation ou Conformité adaptés à chaque périmètre.',
          done:
            manualCompleted.includes('lead-packs') ||
            (firstTeamSpace ? firstTeamSpace.activePackIds.length > 0 : false),
          actionLabel: 'Voir les Packs',
          onAction: () =>
            firstTeamSpace && onNavigateSpace(firstTeamSpace.id, 'packs'),
        },
        {
          id: 'lead-sources',
          title: 'Relier les sources requises sur Portail Client',
          description:
            'Connectez Jira pour finaliser les prérequis du Pack SDLC sur Portail Client.',
          done:
            hasFullyLinkedTeamPack || manualCompleted.includes('lead-sources'),
          actionLabel: 'Relier les Sources',
          onAction: () =>
            firstTeamSpace && onNavigateSpace(firstTeamSpace.id, 'sources'),
        },
        {
          id: 'lead-glossary',
          title: 'Arbitrer les propositions de promotion du glossaire (L4 → L3)',
          description:
            'Partagez les définitions locales validées avec l’ensemble de votre équipe.',
          done: manualCompleted.includes('lead-glossary'),
          actionLabel: 'Mon Glossaire',
          onAction: () => onNavigatePlatform('glossary'),
        },
      ];
      return {
        title: 'Démarrage Responsable d’Équipe',
        subtitle:
          'Préparez vos espaces, vos packs métiers et le référentiel partagé de vos équipes.',
        steps,
        showCrossRolePrereq: !platformSettings.embeddingsConfigured,
      };
    }

    // Contributeur
    const steps: OnboardingStep[] = [
      {
        id: 'contrib-assistant',
        title: 'Lancer une première analyse dans Mon Assistant d’un espace',
        description:
          'Mentionnez un agent actif (@architecte-api, @redacteur-spec) pour contextualiser votre demande.',
        done: manualCompleted.includes('contrib-assistant'),
        actionLabel: 'Ouvrir Mon Assistant',
        onAction: () =>
          firstTeamSpace && onNavigateSpace(firstTeamSpace.id, 'assistant'),
      },
      {
        id: 'contrib-personal',
        title: 'Explorer Mon espace personnel pour vos brouillons privés',
        description:
          'Un espace individuel déjà provisionné pour préparer vos documents avant partage.',
        done: manualCompleted.includes('contrib-personal'),
        actionLabel: 'Ouvrir mon espace',
        onAction: () =>
          personalSpace && onNavigateSpace(personalSpace.id, 'assistant'),
      },
    ];
    return {
      title: 'Bienvenue dans ORCIA',
      subtitle:
        'Prenez en main vos espaces de travail et vos agents métiers en quelques minutes.',
      steps,
      showCrossRolePrereq: !platformSettings.embeddingsConfigured,
    };
  };

  const onboarding = buildOnboarding();
  const completedCount = onboarding.steps.filter((s) => s.done).length;
  const totalSteps = onboarding.steps.length;
  const allStepsDone = completedCount === totalSteps;
  const showOnboardingCard =
    activeTab === 'overview' &&
    !dismissedOnboardingByRole[role] &&
    (!allStepsDone || onboarding.showCrossRolePrereq);

  const firstName = CURRENT_USER.name.split(' ')[0];

  const renderPendingReviewsTable = () => (
    <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
      {filteredPendingReviews.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <CheckCircle2 className="w-6 h-6 text-[var(--color-gate-emerald)] mx-auto mb-2" />
          <div className="text-sm font-medium text-[var(--color-foreground)]">
            Aucune revue en attente
          </div>
          <p className="text-xs text-[var(--color-muted-foreground)] mt-1">
            {q
              ? 'Aucune revue ne correspond à votre recherche.'
              : 'Tous les jalons humains de vos espaces ont été arbitrés.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                <th className="py-3 px-4">Revue & Impact</th>
                <th className="py-3 px-3 whitespace-nowrap">Espace</th>
                <th className="py-3 px-3 whitespace-nowrap">Processus</th>
                <th className="py-3 px-3 whitespace-nowrap">Demandé par</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)] text-xs">
              {filteredPendingReviews.map((rev) => (
                <tr
                  key={rev.id}
                  onClick={() => onNavigateSpace(rev.spaceId, 'reviews')}
                  className="hover:bg-[var(--color-surface-hover)] cursor-pointer transition-colors group"
                >
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[var(--color-foreground)] group-hover:text-[var(--color-primary-cobalt)] transition-colors">
                      {rev.title}
                    </div>
                    <div className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5 line-clamp-1">
                      {rev.impactSummary}
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-foreground)]">
                      <FolderKanban className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0" />
                      <span>{rev.spaceName}</span>
                    </span>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                    {rev.processName}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                    <div>{rev.requestedBy}</div>
                    <div className="text-[10px] tabular-nums mt-0.5">
                      {rev.requestedAt}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <OrciaTooltip content={`Examiner dans ${rev.spaceName}`}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigateSpace(rev.spaceId, 'reviews');
                        }}
                        aria-label={`Examiner ${rev.title}`}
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
  );

  const renderActivityTable = () => (
    <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
      {filteredRuns.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-[var(--color-muted-foreground)]">
          Aucune exécution ne correspond à vos filtres.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                <th className="py-3 px-4">Processus</th>
                <th className="py-3 px-3 whitespace-nowrap">Espace</th>
                <th className="py-3 px-3 whitespace-nowrap">Statut</th>
                <th className="py-3 px-3 whitespace-nowrap">Horodatage</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Durée</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)] text-xs">
              {filteredRuns.map((run) => (
                <tr
                  key={run.id}
                  onClick={() => onNavigateSpace(run.spaceId, 'processes')}
                  className="hover:bg-[var(--color-surface-hover)] cursor-pointer transition-colors group"
                >
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[var(--color-foreground)] group-hover:text-[var(--color-primary-cobalt)] transition-colors">
                      {run.processName}
                    </div>
                    <div className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5 line-clamp-1">
                      {run.summary}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-medium text-[var(--color-foreground)] whitespace-nowrap">
                    {run.spaceName}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <StatusBadge
                      label={run.status}
                      tone={runStatusTone(run.status)}
                    />
                  </td>
                  <td className="py-3 px-3 text-[var(--color-muted-foreground)] whitespace-nowrap tabular-nums">
                    {run.startedAt}
                  </td>
                  <td className="py-3 px-4 text-[var(--color-muted-foreground)] text-right whitespace-nowrap tabular-nums">
                    <span className="inline-flex items-center gap-1 justify-end">
                      <Clock className="w-3 h-3" />
                      {run.duration}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="cockpit"
        title="Cockpit"
        subtitle={`Bonjour ${firstName} — Vue consolidée de vos décisions en attente et de l’activité récente`}
        contextBadge={<StatusBadge label={role} tone="cobalt" />}
        tabs={
          <OrciaTabStrip<CockpitTab>
            ariaLabel="Sections du Cockpit"
            variant="underline"
            activeTabId={activeTab}
            onSelectTab={setActiveTab}
            tabs={[
              {
                key: 'overview',
                label: 'Vue d’ensemble',
                icon: 'cockpit',
              },
              {
                key: 'reviews',
                label: 'Décisions & Revues',
                icon: 'scale',
                count: pendingReviews.length,
              },
              {
                key: 'activity',
                label: 'Activité récente',
                icon: 'activity',
                count: runs.length,
              },
            ]}
          />
        }
      />

      {/* Filter & Search Toolbar */}
      <div className="px-6 py-3 bg-[var(--color-surface-base)] border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 flex-wrap flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher une revue, un processus, un espace…"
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

          {(activeTab === 'overview' || activeTab === 'activity') && (
            <div
              className="inline-flex items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-card)] p-0.5 text-xs"
              role="group"
              aria-label="Fenêtre temporelle"
            >
              {(['24h', '7j'] as const).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                    timeframe === tf
                      ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)]'
                      : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          )}
        </div>

        <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums shrink-0">
          {activeTab === 'reviews'
            ? `${filteredPendingReviews.length} revue${filteredPendingReviews.length > 1 ? 's' : ''} en attente`
            : `${filteredRuns.length} exécution${filteredRuns.length > 1 ? 's' : ''} (${timeframe})`}
        </span>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Role-scoped Onboarding Card */}
          {showOnboardingCard && (
            <section
              aria-label="Parcours de prise en main"
              className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-[var(--color-border)] flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
                      {onboarding.title}
                    </h2>
                    <StatusBadge
                      label={`${completedCount} / ${totalSteps}`}
                      tone="cobalt"
                      monospace
                    />
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">
                    {onboarding.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDismissOnboarding(role)}
                  className="p-1 text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] rounded-lg transition-colors shrink-0"
                  aria-label="Masquer cette carte de démarrage"
                  title="Masquer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="h-1 w-full bg-[var(--color-surface-muted)]">
                <div
                  className="h-full bg-[var(--color-primary-cobalt)] transition-all duration-300"
                  style={{
                    width: `${totalSteps === 0 ? 100 : (completedCount / totalSteps) * 100}%`,
                  }}
                />
              </div>

              <div className="divide-y divide-[var(--color-border)]">
                {onboarding.steps.map((step, index) => (
                  <div
                    key={step.id}
                    className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-[var(--color-surface-hover)] transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleStep(role, step.id)}
                        className={`mt-0.5 w-6 h-6 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums transition-colors ${
                          step.done
                            ? 'bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)]'
                            : 'bg-[var(--color-surface-muted)] text-[var(--color-muted-foreground)] hover:bg-[var(--color-badge-cobalt-bg)] hover:text-[var(--color-badge-cobalt-fg)]'
                        }`}
                        title={
                          step.done
                            ? 'Marquer comme non terminée'
                            : 'Marquer comme terminée'
                        }
                      >
                        {step.done ? <Check className="w-3.5 h-3.5" /> : index + 1}
                      </button>
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-semibold ${
                            step.done
                              ? 'text-[var(--color-muted-foreground)] line-through'
                              : 'text-[var(--color-foreground)]'
                          }`}
                        >
                          {step.title}
                        </div>
                        <p className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5">
                          {step.description}
                        </p>
                      </div>
                    </div>

                    {step.actionLabel && step.onAction && !step.done && (
                      <OrciaButton
                        variant="ghost"
                        size="sm"
                        onClick={step.onAction}
                      >
                        <span>{step.actionLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </OrciaButton>
                    )}
                  </div>
                ))}

                {onboarding.showCrossRolePrereq && (
                  <div className="px-5 py-3 bg-[var(--color-surface-base)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Info className="w-4 h-4 text-[var(--color-muted-foreground)] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--color-foreground)]">
                          En attente d'un Administrateur de plateforme : indexation documentaire
                        </div>
                        <p className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5">
                          Le dialogue direct reste actif ; la recherche documentaire s’activera automatiquement dès configuration.
                        </p>
                      </div>
                    </div>
                    <OrciaButton
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        onCopyRequest(
                          "Bonjour, pourriez-vous activer l'indexation documentaire (embeddings) dans Administration > Modèles IA sur ORCIA afin d'activer la recherche sur nos sources d'espaces ? Merci.",
                          'Demande copiée dans le presse-papiers pour un Administrateur de plateforme.'
                        )
                      }
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copier la demande</span>
                    </OrciaButton>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Décisions & Revues en attente */}
          {(activeTab === 'overview' || activeTab === 'reviews') && (
            <section aria-label="Décisions et revues en attente" className="space-y-2.5">
              {activeTab === 'overview' && (
                <div className="flex items-baseline justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
                      Décisions & Revues en attente
                    </h2>
                    <p className="text-xs text-[var(--color-muted-foreground)] mt-0.5">
                      Jalons humains nécessitant votre arbitrage dans vos espaces
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[var(--color-muted-foreground)] tabular-nums">
                    {filteredPendingReviews.length} en attente
                  </span>
                </div>
              )}
              {renderPendingReviewsTable()}
            </section>
          )}

          {/* Activité récente & Exécutions */}
          {(activeTab === 'overview' || activeTab === 'activity') && (
            <section aria-label="Activité récente et exécutions" className="space-y-2.5">
              {activeTab === 'overview' && (
                <div className="flex items-baseline justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
                      Activité récente & Exécutions
                    </h2>
                    <p className="text-xs text-[var(--color-muted-foreground)] mt-0.5">
                      Suivi des processus exécutés sur l’ensemble de vos espaces accessibles
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[var(--color-muted-foreground)] tabular-nums">
                    {filteredRuns.length} exécution{filteredRuns.length > 1 ? 's' : ''}
                  </span>
                </div>
              )}
              {renderActivityTable()}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
