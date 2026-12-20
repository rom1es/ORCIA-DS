import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Code2,
  Repeat,
  XCircle,
} from 'lucide-react';
import { WorkflowHistoryRun } from '../../types/workflowStudio';

interface WorkflowHistoryViewProps {
  runs: WorkflowHistoryRun[];
}

export function WorkflowHistoryView({ runs }: WorkflowHistoryViewProps) {
  const [selectedRunId, setSelectedRunId] = useState<string>(runs[0]?.id ?? '');
  const [showReplayData, setShowReplayData] = useState(false);

  const selectedRun =
    runs.find((r) => r.id === selectedRunId) ?? runs[0] ?? null;

  if (!selectedRun) {
    return (
      <div className="h-full flex items-center justify-center p-8 text-center">
        <div className="max-w-md space-y-2">
          <div className="text-sm font-semibold text-[var(--color-foreground)]">
            Aucune simulation archivée pour le moment
          </div>
          <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
            Construisez votre processus ou chargez un modèle, puis cliquez sur <strong>Simuler le flux</strong> pour consulter ici l’historique lisible des décisions et justifications.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-[var(--color-surface-bg)]">
      <div className="max-w-6xl mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-6">
        {/* Left: Archived Runs */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
              Exécutions simulées
            </h2>
            <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums">
              {runs.length}
            </span>
          </div>

          <div className="space-y-2">
            {runs.map((run) => {
              const active = run.id === selectedRun.id;
              const isSuccess = run.finalStatus === 'Terminé avec succès';
              const isErr = run.finalStatus === 'Arrêt sur erreur';
              return (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => setSelectedRunId(run.id)}
                  className={`w-full text-left rounded-xl border p-3.5 transition-colors ${
                    active
                      ? 'bg-[var(--color-surface-card)] border-[var(--color-primary-cobalt)] ring-1 ring-[var(--color-primary-cobalt)]/20 shadow-xs'
                      : 'bg-[var(--color-surface-card)] border-[var(--color-border)] hover:border-[var(--color-border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                    <span className="truncate font-medium text-[var(--color-foreground)]">
                      {run.workflowTitle}
                    </span>
                    <span className="shrink-0">{run.startedAt}</span>
                  </div>
                  <div className="text-xs font-semibold text-[var(--color-foreground)] mt-1">
                    {run.scenarioLabel}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        isSuccess
                          ? 'text-[var(--color-gate-emerald)]'
                          : isErr
                            ? 'text-[var(--color-stale-crimson)]'
                            : 'text-[var(--color-arbitration-amber)]'
                      }`}
                    >
                      {isSuccess ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : isErr ? (
                        <XCircle className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      <span>{run.finalStatus}</span>
                    </span>
                    <span className="text-[var(--color-muted-foreground)] tabular-nums shrink-0">
                      {run.stepsExecuted} étape(s)
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Readable Business Timeline */}
        <section className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs text-[var(--color-muted-foreground)] flex-wrap">
                <span>{selectedRun.workflowTitle}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{selectedRun.startedAt}</span>
                {selectedRun.attemptsSummary && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[var(--color-primary-dark)]">
                      {selectedRun.attemptsSummary}
                    </span>
                  </>
                )}
              </div>
              <h3 className="text-base font-semibold text-[var(--color-foreground)] mt-0.5">
                {selectedRun.scenarioLabel}
              </h3>
            </div>

            <button
              type="button"
              onClick={() => setShowReplayData((prev) => !prev)}
              aria-pressed={showReplayData}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap self-start sm:self-center ${
                showReplayData
                  ? 'bg-[var(--color-foreground)] text-[var(--color-surface-card)] border-[var(--color-foreground)]'
                  : 'bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border-[var(--color-border)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-foreground)]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Voir les données techniques (Replay)</span>
            </button>
          </div>

          <div className="p-6">
            <ol className="relative border-l border-[var(--color-border)] ml-2.5 space-y-5">
              {selectedRun.events.map((ev) => {
                const dotColor =
                  ev.outcome === 'passed'
                    ? 'bg-[var(--color-gate-emerald)]'
                    : ev.outcome === 'failed'
                      ? 'bg-[var(--color-stale-crimson)]'
                      : ev.outcome === 'escalated'
                        ? 'bg-[var(--color-arbitration-amber)]'
                        : 'bg-[var(--color-primary-cobalt)]';

                return (
                  <li key={ev.id} className="pl-6 relative">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${dotColor} absolute -left-[5.5px] top-1.5 ring-4 ring-[var(--color-surface-card)]`}
                    />

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-[var(--color-foreground)]">
                            {ev.nodeTitle}
                          </span>
                          <span className="text-xs text-[var(--color-muted-foreground)]">
                            {ev.nodeKind}
                          </span>
                          {ev.attempt !== undefined && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--color-primary-dark)] bg-[var(--color-human-led-bg)] px-2 py-0.5 rounded tabular-nums">
                              <Repeat className="w-3 h-3" />
                              Essai {ev.attempt}/{ev.maxAttempts}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs">
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              ev.outcome === 'passed'
                                ? 'text-[var(--color-gate-emerald)]'
                                : ev.outcome === 'failed'
                                  ? 'text-[var(--color-stale-crimson)]'
                                  : ev.outcome === 'escalated'
                                    ? 'text-[var(--color-arbitration-amber)]'
                                    : 'text-[var(--color-primary-cobalt)]'
                            }`}
                          >
                            {ev.outcome === 'passed' && (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            {ev.outcome === 'failed' && (
                              <XCircle className="w-3.5 h-3.5" />
                            )}
                            {ev.outcome === 'escalated' && (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            )}
                            <span>{ev.decisionLabel}</span>
                          </span>
                          <span className="text-[var(--color-muted-foreground)] tabular-nums inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {ev.timestamp}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                        {ev.justification}
                      </p>

                      {showReplayData && (
                        <div className="mt-2 rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)] px-3.5 py-2.5 text-[11px] font-mono text-[var(--color-foreground)] space-y-1 tabular-nums">
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[var(--color-muted-foreground)]">
                            <span>exec_id: {ev.technicalMetadata.executionId}</span>
                            <span>latence: {ev.technicalMetadata.durationMs} ms</span>
                            {ev.technicalMetadata.modelVersion && (
                              <span>modèle: {ev.technicalMetadata.modelVersion}</span>
                            )}
                          </div>
                          {ev.technicalMetadata.rulesEvaluated && (
                            <div>
                              règles_vérifiées: [
                              {ev.technicalMetadata.rulesEvaluated.join(', ')}]
                            </div>
                          )}
                          <div className="text-[var(--color-muted-foreground)] break-words">
                            contexte_archive:{' '}
                            {JSON.stringify(ev.technicalMetadata.inputContext)}
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      </div>
    </div>
  );
}
