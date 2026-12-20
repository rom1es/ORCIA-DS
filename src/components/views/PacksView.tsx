import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Copy,
  Database,
  Lock,
  Workflow,
} from 'lucide-react';
import {
  Agent,
  Pack,
  ProcessDef,
  Space,
  SpaceSection,
  UserRole,
} from '../../types';
import { canManageSpace, getMissingSourcesForPack } from '../../data/mockData';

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

  return (
    <div className="max-w-5xl mx-auto px-6 py-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--color-foreground)]">
            Packs · {space.name}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
            Activez des packs métiers pour débloquer instantanément leurs agents et processus dans cet espace.
          </p>
        </div>
        <span className="text-xs font-medium text-[var(--color-muted-foreground)] tabular-nums">
          {space.activePackIds.length} / {packs.length} pack(s) actif(s)
        </span>
      </div>

      {/* Read-only notice for Contributor in Team Space */}
      {!canManage && (
        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-[var(--color-muted-foreground)]">
            <Lock className="w-4 h-4 text-[var(--color-muted-foreground)] shrink-0" />
            <span>
              Mode consultation : l’activation ou la désactivation des packs sur un espace d’équipe est réservée au Responsable d’Équipe ou à l’Administrateur de plateforme.
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onCopyRequest(
                `Bonjour, pourriez-vous activer un pack supplémentaire sur l'espace « ${space.name} » dans ORCIA ? Merci.`,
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

      {/* Pack Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {packs.map((pack) => {
          const isActive = space.activePackIds.includes(pack.id);
          const missingSources = getMissingSourcesForPack(pack, space);
          const packAgents = agents.filter((a) => pack.agentIds.includes(a.id));
          const packProcesses = processes.filter((p) =>
            pack.processIds.includes(p.id)
          );

          return (
            <article
              key={pack.id}
              className={`bg-[var(--color-surface-card)] rounded-xl border p-5 flex flex-col justify-between gap-5 shadow-[var(--shadow-card)] transition-colors ${
                isActive ? 'border-[var(--color-badge-cobalt-border)]' : 'border-[var(--color-border)]'
              }`}
            >
              <div className="space-y-4">
                {/* Header */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-muted-foreground)]">
                    <span>{pack.category}</span>
                    {isActive && missingSources.length === 0 && (
                      <span className="inline-flex items-center gap-1 text-[var(--color-gate-emerald)] font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Actif</span>
                      </span>
                    )}
                    {isActive && missingSources.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onNavigateSpaceSection('sources')}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--color-arbitration-bg)] border border-[var(--color-arbitration-amber)]/35 text-[var(--color-arbitration-amber)] font-medium hover:bg-[var(--color-arbitration-bg)] transition-colors whitespace-nowrap"
                      >
                        <AlertTriangle className="w-3 h-3 text-[var(--color-arbitration-amber)]" />
                        <span>Sources à relier →</span>
                      </button>
                    )}
                  </div>
                  <h2 className="text-base font-semibold text-[var(--color-foreground)]">
                    {pack.name}
                  </h2>
                  <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                    {pack.description}
                  </p>
                </div>

                {/* Unlocked Agents & Processes */}
                <div className="space-y-3 pt-3 border-t border-[var(--color-border)] text-xs">
                  <div>
                    <div className="flex items-center gap-1.5 font-medium text-[var(--color-foreground)] mb-1.5">
                      <Bot className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                      <span>Agents débloqués ({packAgents.length})</span>
                    </div>
                    <ul className="space-y-1 text-[var(--color-muted-foreground)] pl-5 list-disc marker:text-slate-300">
                      {packAgents.map((a) => (
                        <li key={a.id}>
                          {a.name}{' '}
                          <span className="font-mono text-[11px] text-[var(--color-muted-foreground)]">
                            @{a.slug}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 font-medium text-[var(--color-foreground)] mb-1.5">
                      <Workflow className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                      <span>Processus ({packProcesses.length})</span>
                    </div>
                    <ul className="space-y-1 text-[var(--color-muted-foreground)] pl-5 list-disc marker:text-slate-300">
                      {packProcesses.map((p) => (
                        <li key={p.id}>{p.name}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 font-medium text-[var(--color-foreground)] mb-1">
                      <Database className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                      <span>Sources attendues</span>
                    </div>
                    <div className="text-[var(--color-muted-foreground)] flex flex-wrap items-center gap-x-1.5 gap-y-1 pl-5">
                      {pack.requiredSources.map((req, idx) => {
                        const isMissing = missingSources.includes(req);
                        return (
                          <span key={req} className="inline-flex items-center gap-1">
                            {idx > 0 && <span className="text-[var(--color-border-strong)]">·</span>}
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

              {/* Footer Action */}
              <div className="pt-4 border-t border-[var(--color-border)] flex items-center justify-between gap-2">
                {isActive && missingSources.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onNavigateSpaceSection('sources')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-arbitration-amber)] hover:text-[var(--color-help-example-title)] transition-colors"
                  >
                    <span>Relier {missingSources.join(', ')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                    v{pack.version}
                  </span>
                )}

                <button
                  type="button"
                  disabled={!canManage}
                  onClick={() => onTogglePack(space.id, pack.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    !canManage
                      ? 'bg-[var(--color-surface-muted)] text-[var(--color-muted-foreground)] cursor-not-allowed'
                      : isActive
                        ? 'bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-stale-crimson)] hover:border-[var(--color-stale-crimson)]/45'
                        : 'bg-[var(--color-primary-cobalt)] text-white hover:bg-[var(--color-action-primary-hover)]'
                  }`}
                >
                  {isActive ? 'Désactiver' : 'Activer'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
