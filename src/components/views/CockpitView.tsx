import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FolderKanban,
  Info,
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
  const [timeframe, setTimeframe] = useState<'24h' | '7j'>('24h');

  const pendingReviews = reviews.filter((r) => r.status === 'En attente');
  const filteredRuns =
    timeframe === '24h'
      ? runs.filter((r) => r.timeframe === '24h')
      : runs;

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
          actionLabel: 'Mon Organisation',
          onAction: () => onNavigatePlatform('organization'),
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
        title: 'Lancer une première analyse dans l’Assistant d’un espace',
        description:
          'Mentionnez un agent actif (@architecte-api, @redacteur-spec) pour contextualiser votre demande.',
        done: manualCompleted.includes('contrib-assistant'),
        actionLabel: 'Ouvrir Assistant',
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
    !dismissedOnboardingByRole[role] &&
    (!allStepsDone || onboarding.showCrossRolePrereq);

  const statusTextTone = (status: ProcessRun['status']) => {
    switch (status) {
      case 'Terminé':
        return 'text-[var(--color-gate-emerald)] bg-[var(--color-gate-emerald-bg)] border-[var(--color-gate-emerald)]/35';
      case 'En attente de revue':
        return 'text-[var(--color-arbitration-amber)] bg-[var(--color-arbitration-bg)] border-[var(--color-arbitration-amber)]/35';
      case 'En cours':
        return 'text-[var(--color-badge-cobalt-fg)] bg-[var(--color-badge-cobalt-bg)] border-[var(--color-badge-cobalt-border)]';
      case 'Erreur':
        return 'text-[var(--color-stale-crimson)] bg-[var(--color-stale-bg)] border-[var(--color-stale-crimson)]/35';
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-7 space-y-7">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
            Bonjour, {CURRENT_USER.name.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
            Vue consolidée de vos décisions en attente et de l’activité récente sur vos espaces · {role}
          </p>
        </div>
      </div>

      {/* Role-scoped Onboarding Card */}
      {showOnboardingCard && (
        <section
          aria-label="Parcours de prise en main"
          className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-base font-semibold text-[var(--color-foreground)]">
                  {onboarding.title}
                </h2>
                <span className="text-xs font-medium text-[var(--color-muted-foreground)] tabular-nums">
                  {completedCount} / {totalSteps}
                </span>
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

          {/* Progress bar */}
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
                className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--color-surface-hover)] transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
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
                      className={`text-sm font-medium ${
                        step.done
                          ? 'text-[var(--color-muted-foreground)] line-through'
                          : 'text-[var(--color-foreground)]'
                      }`}
                    >
                      {step.title}
                    </div>
                    <p className="text-xs text-[var(--color-muted-foreground)] mt-0.5">
                      {step.description}
                    </p>
                  </div>
                </div>

                {step.actionLabel && step.onAction && !step.done && (
                  <button
                    type="button"
                    onClick={step.onAction}
                    className="shrink-0 flex items-center gap-1 text-xs font-medium text-[var(--color-primary-cobalt)] hover:text-[var(--color-badge-cobalt-fg)] px-3 py-1.5 rounded-lg hover:bg-[var(--color-badge-cobalt-bg)] transition-colors whitespace-nowrap"
                  >
                    <span>{step.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}

            {/* Cross-Role Prerequisite row for non-admins when embeddings are unconfigured */}
            {onboarding.showCrossRolePrereq && (
              <div className="px-6 py-3.5 bg-[var(--color-surface-base)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <Info className="w-4 h-4 text-[var(--color-muted-foreground)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--color-foreground)]">
                      En attente d'un Administrateur de plateforme : indexation documentaire
                    </div>
                    <p className="text-xs text-[var(--color-muted-foreground)] mt-0.5">
                      Le dialogue direct reste actif ; la recherche documentaire s’activera automatiquement dès configuration.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onCopyRequest(
                      "Bonjour, pourriez-vous activer l'indexation documentaire (embeddings) dans Administration > Modèles IA sur ORCIA afin d'activer la recherche sur nos sources d'espaces ? Merci.",
                      'Demande copiée dans le presse-papiers pour un Administrateur de plateforme.'
                    )
                  }
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--color-foreground)] bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-lg hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-foreground)] transition-colors whitespace-nowrap self-start sm:self-center"
                >
                  <Copy className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                  <span>Copier la demande</span>
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Décisions & Revues en attente */}
      <section aria-label="Décisions et revues en attente" className="space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-foreground)]">
              Décisions & Revues en attente
            </h2>
            <p className="text-xs text-[var(--color-muted-foreground)] mt-0.5">
              Jalons humains nécessitant votre arbitrage dans vos espaces
            </p>
          </div>
          <span className="text-xs font-medium text-[var(--color-muted-foreground)] tabular-nums">
            {pendingReviews.length} en attente
          </span>
        </div>

        {pendingReviews.length === 0 ? (
          <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-6 py-8 text-center">
            <CheckCircle2 className="w-6 h-6 text-[var(--color-gate-emerald)] mx-auto mb-2" />
            <div className="text-sm font-medium text-[var(--color-foreground)]">
              Aucune revue en attente
            </div>
            <p className="text-xs text-[var(--color-muted-foreground)] mt-1">
              Tous les jalons humains de vos espaces ont été arbitrés.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingReviews.map((rev) => (
              <button
                key={rev.id}
                type="button"
                onClick={() => onNavigateSpace(rev.spaceId, 'reviews')}
                className="group text-left bg-[var(--color-surface-card)] border border-[var(--color-border)] hover:border-[var(--color-badge-cobalt-border)] rounded-xl p-5 shadow-[var(--shadow-card)] hover:shadow-sm transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-muted-foreground)]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-foreground)]">
                      <FolderKanban className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)]" />
                      <span>{rev.spaceName}</span>
                    </span>
                    <span className="tabular-nums">{rev.requestedAt}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--color-foreground)] group-hover:text-[var(--color-primary-cobalt)] transition-colors leading-snug">
                    {rev.title}
                  </h3>
                  <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                    {rev.impactSummary}
                  </p>
                </div>

                <div className="pt-3 border-t border-[var(--color-border)] flex items-center justify-between text-xs">
                  <span className="text-[var(--color-muted-foreground)] truncate">
                    {rev.processName} · {rev.requestedBy}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--color-primary-cobalt)] shrink-0 whitespace-nowrap">
                    <span>Examiner</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Activité récente & Exécutions */}
      <section aria-label="Activité récente et exécutions" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-foreground)]">
              Activité récente & Exécutions
            </h2>
            <p className="text-xs text-[var(--color-muted-foreground)] mt-0.5">
              Suivi des processus exécutés sur l’ensemble de vos espaces accessibles
            </p>
          </div>

          {/* 24h / 7j Segmented Toggle */}
          <div
            className="inline-flex items-center p-1 bg-[var(--color-surface-muted)] rounded-lg border border-[var(--color-border)]"
            role="group"
            aria-label="Fenêtre temporelle"
          >
            <button
              type="button"
              onClick={() => setTimeframe('24h')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                timeframe === '24h'
                  ? 'bg-[var(--color-surface-card)] text-[var(--color-foreground)] shadow-xs'
                  : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
              }`}
            >
              24h
            </button>
            <button
              type="button"
              onClick={() => setTimeframe('7j')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                timeframe === '7j'
                  ? 'bg-[var(--color-surface-card)] text-[var(--color-foreground)] shadow-xs'
                  : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
              }`}
            >
              7j
            </button>
          </div>
        </div>

        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                  <th className="py-2.5 px-5">Processus</th>
                  <th className="py-2.5 px-4">Espace</th>
                  <th className="py-2.5 px-4">Statut</th>
                  <th className="py-2.5 px-4">Horodatage</th>
                  <th className="py-2.5 px-5 text-right">Durée</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)] text-sm">
                {filteredRuns.map((run) => (
                  <tr
                    key={run.id}
                    onClick={() => onNavigateSpace(run.spaceId, 'processes')}
                    className="hover:bg-[var(--color-surface-hover)] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-5">
                      <div className="font-medium text-[var(--color-foreground)]">
                        {run.processName}
                      </div>
                      <div className="text-xs text-[var(--color-muted-foreground)] mt-0.5">
                        {run.summary}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-[var(--color-foreground)] whitespace-nowrap">
                      {run.spaceName}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border ${statusTextTone(
                          run.status
                        )}`}
                      >
                        {run.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--color-muted-foreground)] whitespace-nowrap tabular-nums">
                      {run.startedAt}
                    </td>
                    <td className="py-3 px-5 text-xs text-[var(--color-muted-foreground)] text-right whitespace-nowrap tabular-nums">
                      <span className="inline-flex items-center gap-1 justify-end">
                        <Clock className="w-3 h-3 text-[var(--color-muted-foreground)]" />
                        {run.duration}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
