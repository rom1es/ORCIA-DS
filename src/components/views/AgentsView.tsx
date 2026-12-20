import { ArrowRight, Bot, Copy, MessageSquare, Package } from 'lucide-react';
import { Agent, Pack, Space, SpaceSection, UserRole } from '../../types';
import { canManageSpace } from '../../data/mockData';

interface AgentsViewProps {
  space: Space;
  role: UserRole;
  packs: Pack[];
  agents: Agent[];
  onUseInAssistant: (agent: Agent) => void;
  onNavigateSpaceSection: (section: SpaceSection) => void;
  onCopyRequest: (text: string, toastMessage: string) => void;
}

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
  const activeAgents = agents.filter((a) =>
    space.activePackIds.includes(a.packId)
  );

  const getPackName = (packId: string) =>
    packs.find((p) => p.id === packId)?.name ?? 'Pack';

  return (
    <div className="max-w-5xl mx-auto px-6 py-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--color-foreground)]">
            Agents · {space.name}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
            Agents spécialisés mis à disposition par les packs actifs de cet espace.
          </p>
        </div>
        <span className="text-xs font-medium text-[var(--color-muted-foreground)] tabular-nums">
          {activeAgents.length} agent(s) actif(s)
        </span>
      </div>

      {activeAgents.length === 0 ? (
        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-6 py-12 text-center max-w-xl mx-auto space-y-4">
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
          <div className="pt-1">
            {canManage ? (
              <button
                type="button"
                onClick={() => onNavigateSpaceSection('packs')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] rounded-lg transition-colors"
              >
                <span>Activer des packs</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onCopyRequest(
                    `Bonjour, aucun pack n'est activé sur l'espace « ${space.name} » dans ORCIA. Pourriez-vous activer les packs nécessaires ? Merci.`,
                    'Demande copiée pour votre Responsable d’Équipe.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[var(--color-foreground)] bg-[var(--color-surface-card)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors"
              >
                <Copy className="w-4 h-4 text-[var(--color-muted-foreground)]" />
                <span>Copier la demande</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeAgents.map((agent) => (
            <article
              key={agent.id}
              className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-5 shadow-[var(--shadow-card)] flex flex-col justify-between gap-4"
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
                      <div className="text-xs text-[var(--color-muted-foreground)] flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[11px] text-[var(--color-muted-foreground)]">
                          @{agent.slug}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{getPackName(agent.packId)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                  {agent.description}
                </p>

                <div className="text-xs text-[var(--color-muted-foreground)] flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  {agent.capabilities.map((cap, idx) => (
                    <span key={cap} className="inline-flex items-center gap-1.5">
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
                <button
                  type="button"
                  onClick={() => onUseInAssistant(agent)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--color-primary-cobalt)] bg-[var(--color-badge-cobalt-bg)] hover:bg-[var(--color-badge-cobalt-bg)] rounded-lg transition-colors whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Utiliser dans Mon Assistant</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
