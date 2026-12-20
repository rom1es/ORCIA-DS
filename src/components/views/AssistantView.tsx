import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  History,
  PanelLeftClose,
  Plus,
  Send,
  Workflow,
  X,
} from 'lucide-react';
import {
  Agent,
  ChatCitation,
  ChatMessage,
  ChatThread,
  GlossaryTerm,
  PlatformSection,
  PlatformSettings,
  ProcessDef,
  Space,
  SpaceSection,
  UserRole,
} from '../../types';
import { canManageSpace } from '../../data/mockData';

interface AssistantViewProps {
  space: Space;
  role: UserRole;
  platformSettings: PlatformSettings;
  activeAgents: Agent[];
  activeProcesses: ProcessDef[];
  spaceGlossary: GlossaryTerm[];
  threads: ChatThread[];
  activeThreadId: string | null;
  draft: string;
  historyOpen: boolean;
  onToggleHistory: () => void;
  onSelectThread: (threadId: string) => void;
  onNewConversation: () => void;
  onDraftChange: (value: string) => void;
  onSendMessage: (
    content: string,
    citations: ChatCitation[],
    replyText: string,
    agentSlug?: string
  ) => void;
  onNavigateSpaceSection: (section: SpaceSection) => void;
  onNavigatePlatform: (section: PlatformSection) => void;
  onContinueInProcess: (processId: string, contextText: string) => void;
  onCopyRequest: (text: string, toastMessage: string) => void;
}

export function AssistantView({
  space,
  role,
  platformSettings,
  activeAgents,
  activeProcesses,
  spaceGlossary,
  threads,
  activeThreadId,
  draft,
  historyOpen,
  onToggleHistory,
  onSelectThread,
  onNewConversation,
  onDraftChange,
  onSendMessage,
  onNavigateSpaceSection,
  onNavigatePlatform,
  onContinueInProcess,
  onCopyRequest,
}: AssistantViewProps) {
  const [capabilityPopoverOpen, setCapabilityPopoverOpen] = useState(false);
  const [expandedCitations, setExpandedCitations] = useState<Record<string, boolean>>({});
  const [processPickerMessage, setProcessPickerMessage] = useState<ChatMessage | null>(null);
  const [streamingDraft, setStreamingDraft] = useState<{
    userText: string;
    partialReply: string;
    agentSlug?: string;
  } | null>(null);

  const composerRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const capabilityRef = useRef<HTMLDivElement>(null);
  const streamTimerRef = useRef<number | null>(null);

  const activeThread =
    threads.find((t) => t.id === activeThreadId) ?? null;

  // Clear local transient UI state whenever the space changes
  useEffect(() => {
    setCapabilityPopoverOpen(false);
    setProcessPickerMessage(null);
    setExpandedCitations({});
    if (streamTimerRef.current) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    setStreamingDraft(null);
  }, [space.id]);

  // Focus composer when prefilled via "Utiliser dans Mon Assistant"
  useEffect(() => {
    if (draft.startsWith('@') && composerRef.current) {
      composerRef.current.focus();
      composerRef.current.setSelectionRange(draft.length, draft.length);
    }
  }, [draft, activeThreadId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, streamingDraft?.partialReply]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        capabilityRef.current &&
        !capabilityRef.current.contains(e.target as Node)
      ) {
        setCapabilityPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (streamTimerRef.current) {
        window.clearInterval(streamTimerRef.current);
      }
    };
  }, []);

  const connectedSources = space.sources.filter((s) => s.connected);
  const isManager = canManageSpace(role, space);

  // Build single calm AI capability pill state
  const getCapabilityStatus = () => {
    const model = platformSettings.activeModelName;
    if (!platformSettings.embeddingsConfigured) {
      const toolSuffix = platformSettings.toolCallingEnabled
        ? 'Indexation inactive — dialogue direct actif'
        : 'Outils désactivés · Indexation inactive';
      return {
        tone: 'amber' as const,
        label: `${model} · ${toolSuffix}`,
      };
    }
    if (!platformSettings.toolCallingEnabled) {
      return {
        tone: 'amber' as const,
        label: `${model} · Outils désactivés · Recherche documentaire prête`,
      };
    }
    return {
      tone: 'nominal' as const,
      label: `${model} · Outils actifs · Recherche documentaire prête`,
    };
  };

  const capability = getCapabilityStatus();

  const generateSimulatedResponse = (
    promptText: string
  ): { replyText: string; citations: ChatCitation[]; agentSlug?: string } => {
    const mentionMatch = promptText.match(/^@([a-z0-9-]+)\b/i);
    const mentionedSlug = mentionMatch?.[1];
    const matchedAgent = activeAgents.find((a) => a.slug === mentionedSlug);

    const citations: ChatCitation[] = [];
    if (platformSettings.embeddingsConfigured && connectedSources.length > 0) {
      connectedSources.slice(0, 2).forEach((src) => {
        citations.push({
          type: 'source',
          label: `${src.label} · ${src.target}`,
          detail: `Index synchronisé (${src.documentsCount ?? 0} éléments) sur ${space.name}.`,
        });
      });
    }
    const firstTerm = spaceGlossary[0];
    if (firstTerm) {
      citations.push({
        type: 'glossary',
        label: `${firstTerm.term} (${firstTerm.scope})`,
        detail: firstTerm.definition,
      });
    }

    const agentPrefix = matchedAgent
      ? `Analyse effectuée par **${matchedAgent.name}** dans le contexte de **${space.name}**.\n\n`
      : `Voici les éléments de réponse contextualisés pour **${space.name}** :\n\n`;

    const modeNote = platformSettings.embeddingsConfigured
      ? connectedSources.length > 0
        ? `J’ai croisé votre demande avec ${connectedSources
            .map((s) => s.type)
            .join(' et ')} ainsi que les définitions applicables de l’espace.`
        : `Aucune source n’est encore reliée à cet espace : la réponse repose sur le contexte direct et le glossaire.`
      : `L’indexation documentaire n’étant pas encore activée au niveau plateforme, cette analyse est réalisée en mode dialogue direct avec le glossaire de l’espace.`;

    const replyText = `${agentPrefix}${modeNote}\n\nRecommandations structurées :\n1. **Clarifier le périmètre** : verrouiller les critères d’acceptation et les impacts sur les équipes consommatrices.\n2. **Formaliser les preuves** : rattacher les décisions clés à un livrable versionné.\n3. **Valider en jalon humain** : si cette évolution modifie un contrat ou une habilitation, poursuivez directement dans un processus dédié.`;

    return {
      replyText,
      citations,
      agentSlug: matchedAgent?.slug,
    };
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || streamingDraft) return;

    const { replyText, citations, agentSlug } = generateSimulatedResponse(trimmed);
    onDraftChange('');

    const words = replyText.split(' ');
    let cursor = 0;

    setStreamingDraft({
      userText: trimmed,
      partialReply: '',
      agentSlug,
    });

    streamTimerRef.current = window.setInterval(() => {
      cursor += 5;
      if (cursor >= words.length) {
        if (streamTimerRef.current) {
          window.clearInterval(streamTimerRef.current);
          streamTimerRef.current = null;
        }
        setStreamingDraft(null);
        onSendMessage(trimmed, citations, replyText, agentSlug);
      } else {
        setStreamingDraft({
          userText: trimmed,
          partialReply: words.slice(0, cursor).join(' '),
          agentSlug,
        });
      }
    }, 55);
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const formatCitationsLabel = (citations: ChatCitation[]) => {
    const srcCount = citations.filter((c) => c.type === 'source').length;
    const glCount = citations.filter((c) => c.type === 'glossary').length;
    const parts: string[] = [];
    if (srcCount > 0) {
      parts.push(
        srcCount === 1 ? '1 source consultée' : `${srcCount} sources consultées`
      );
    }
    if (glCount > 0) {
      parts.push(
        glCount === 1
          ? '1 terme du Glossaire'
          : `${glCount} termes du Glossaire`
      );
    }
    return parts.join(' · ');
  };

  const renderMessageText = (text: string) => {
    return text.split('\n').map((line, i) => {
      if (!line.trim()) return <div key={i} className="h-2" />;
      // Simple inline bold & inline code formatting safely via React nodes
      const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
      return (
        <p key={i} className="leading-relaxed">
          {tokens.map((tok, j) => {
            if (tok.startsWith('**') && tok.endsWith('**')) {
              return (
                <strong key={j} className="font-semibold text-[var(--color-foreground)]">
                  {tok.slice(2, -2)}
                </strong>
              );
            }
            if (tok.startsWith('`') && tok.endsWith('`')) {
              return (
                <code
                  key={j}
                  className="px-1.5 py-0.5 rounded bg-[var(--color-surface-muted)] text-[var(--color-foreground)] font-mono text-[12px]"
                >
                  {tok.slice(1, -1)}
                </code>
              );
            }
            return <React.Fragment key={j}>{tok}</React.Fragment>;
          })}
        </p>
      );
    });
  };

  const messagesToDisplay: ChatMessage[] = activeThread?.messages ?? [];

  return (
    <div className="flex h-full overflow-hidden bg-[var(--color-surface-bg)]">
      {/* Collapsible Left Historique Drawer (240px) — NO tabs, NO folders */}
      {historyOpen && (
        <aside
          aria-label="Historique des conversations"
          className="w-[240px] shrink-0 bg-[var(--color-surface-card)] border-r border-[var(--color-border)] flex flex-col h-full"
        >
          <div className="px-3.5 py-3 border-b border-[var(--color-border)] flex items-center justify-between gap-2 shrink-0">
            <span className="text-xs font-semibold text-[var(--color-foreground)]">
              Historique
            </span>
            <button
              type="button"
              onClick={onToggleHistory}
              className="p-1 text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] rounded-md transition-colors"
              aria-label="Fermer l'historique"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-2 border-b border-[var(--color-border)] shrink-0">
            <button
              type="button"
              onClick={onNewConversation}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--color-primary-cobalt)] bg-[var(--color-badge-cobalt-bg)] hover:bg-[var(--color-badge-cobalt-bg)] rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nouvelle conversation</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {threads.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-[var(--color-muted-foreground)]">
                Aucune conversation enregistrée dans cet espace.
              </div>
            ) : (
              threads.map((th) => {
                const selected = th.id === activeThreadId;
                return (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => onSelectThread(th.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors ${
                      selected
                        ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)]'
                        : 'text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)]'
                    }`}
                  >
                    <div className="text-xs font-medium truncate">
                      {th.title}
                    </div>
                    <div className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5 tabular-nums">
                      {th.updatedAt}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>
      )}

      {/* Main Full-Height Assistant Canvas */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Assistant Top Toolbar */}
        <div className="h-12 shrink-0 bg-[var(--color-surface-card)] border-b border-[var(--color-border)] px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onToggleHistory}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                historyOpen
                  ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)] border-[var(--color-badge-cobalt-border)]'
                  : 'bg-[var(--color-surface-card)] text-[var(--color-foreground)] border-[var(--color-border)] hover:bg-[var(--color-surface-hover)]'
              }`}
              aria-pressed={historyOpen}
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              <span>Historique</span>
              <span className="text-[11px] opacity-75 tabular-nums">
                ({threads.length})
              </span>
            </button>

            {activeThread && (
              <span className="text-xs text-[var(--color-muted-foreground)] truncate hidden sm:inline">
                {activeThread.title}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onNewConversation}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Nouvelle conversation</span>
          </button>
        </div>

        {/* Conversation Feed */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          <div className="max-w-3xl mx-auto space-y-5">
            {messagesToDisplay.length === 0 && !streamingDraft ? (
              <div className="py-10 space-y-6">
                <div className="space-y-1.5">
                  <h2 className="text-lg font-semibold text-[var(--color-foreground)]">
                    Assistant · {space.name}
                  </h2>
                  <p className="text-sm text-[var(--color-muted-foreground)] max-w-xl">
                    Posez une question directement ou mentionnez un agent actif de cet espace pour démarrer une analyse traçable.
                  </p>
                </div>

                {/* Empty space (0 packs) contextual onboarding banner */}
                {space.activePackIds.length === 0 ? (
                  <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-[var(--color-foreground)]">
                        Aucun pack activé sur cet espace
                      </div>
                      <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                        {isManager
                          ? 'Activez un pack (SDLC, Documentation, Conformité) pour débloquer des agents spécialisés et des processus métiers.'
                          : "Le dialogue direct reste disponible. L'activation des packs spécialisés dépend d'un Responsable d'Équipe."}
                      </p>
                    </div>
                    {isManager ? (
                      <button
                        type="button"
                        onClick={() => onNavigateSpaceSection('packs')}
                        className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] rounded-lg transition-colors whitespace-nowrap"
                      >
                        <span>Activer des packs</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onCopyRequest(
                            `Bonjour, pourriez-vous activer les packs nécessaires sur l'espace « ${space.name} » dans ORCIA ? Merci.`,
                            'Demande d’activation copiée pour votre Responsable d’Équipe.'
                          )
                        }
                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--color-foreground)] bg-[var(--color-surface-card)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Copy className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                        <span>Copier la demande</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeAgents.slice(0, 4).map((ag) => (
                      <button
                        key={ag.id}
                        type="button"
                        onClick={() =>
                          onDraftChange(`@${ag.slug} ${ag.suggestedPrompt}`)
                        }
                        className="text-left bg-[var(--color-surface-card)] border border-[var(--color-border)] hover:border-[var(--color-badge-cobalt-border)] rounded-xl p-4 transition-colors group"
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-foreground)] group-hover:text-[var(--color-primary-cobalt)]">
                          <Bot className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)]" />
                          <span>@{ag.slug}</span>
                        </div>
                        <p className="mt-1.5 text-xs text-[var(--color-muted-foreground)] line-clamp-2 leading-relaxed">
                          {ag.suggestedPrompt}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
                {messagesToDisplay.map((msg) => {
                  const isUser = msg.sender === 'user';
                  const hasCitations =
                    !isUser && msg.citations && msg.citations.length > 0;
                  const citationsOpen = !!expandedCitations[msg.id];

                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-xl px-4 py-3.5 text-sm ${
                          isUser
                            ? 'bg-[var(--color-primary-cobalt)] text-white'
                            : 'bg-[var(--color-surface-card)] border border-[var(--color-border)] text-[var(--color-foreground)] shadow-[var(--shadow-card)]'
                        }`}
                      >
                        {!isUser && msg.agentSlug && (
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-primary-cobalt)] mb-2">
                            <Bot className="w-3.5 h-3.5" />
                            <span>@{msg.agentSlug}</span>
                          </div>
                        )}

                        <div className="space-y-1.5">
                          {isUser ? (
                            <p className="leading-relaxed whitespace-pre-wrap">
                              {msg.content}
                            </p>
                          ) : (
                            renderMessageText(msg.content)
                          )}
                        </div>

                        {/* Collapsible Citations Pill strictly inside assistant bubble when non-empty */}
                        {hasCitations && msg.citations && (
                          <div className="mt-3 pt-2.5 border-t border-[var(--color-border)]">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCitations((prev) => ({
                                  ...prev,
                                  [msg.id]: !prev[msg.id],
                                }))
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--color-surface-base)] hover:bg-[var(--color-surface-muted)] border border-[var(--color-border)] text-[11px] font-medium text-[var(--color-muted-foreground)] transition-colors"
                              aria-expanded={citationsOpen}
                            >
                              <span>{formatCitationsLabel(msg.citations)}</span>
                              {citationsOpen ? (
                                <ChevronUp className="w-3 h-3 text-[var(--color-muted-foreground)]" />
                              ) : (
                                <ChevronDown className="w-3 h-3 text-[var(--color-muted-foreground)]" />
                              )}
                            </button>

                            {citationsOpen && (
                              <div className="mt-2.5 space-y-2">
                                {msg.citations.map((cit, idx) => (
                                  <div
                                    key={idx}
                                    className="flex items-start gap-2 text-xs text-[var(--color-muted-foreground)] bg-[var(--color-surface-base)] rounded-lg px-3 py-2 border border-[var(--color-border)]"
                                  >
                                    {cit.type === 'source' ? (
                                      <Database className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] shrink-0 mt-0.5" />
                                    ) : (
                                      <BookMarked className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0 mt-0.5" />
                                    )}
                                    <div className="min-w-0">
                                      <div className="font-medium text-[var(--color-foreground)]">
                                        {cit.label}
                                      </div>
                                      <div className="text-[var(--color-muted-foreground)] mt-0.5">
                                        {cit.detail}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Opt-in footer action toolbar on assistant messages */}
                        {!isUser && (
                          <div className="mt-3 pt-2 border-t border-[var(--color-border)] flex items-center justify-between gap-3 text-[11px]">
                            <span className="text-[var(--color-muted-foreground)] tabular-nums">
                              {msg.timestamp}
                            </span>
                            <button
                              type="button"
                              onClick={() => setProcessPickerMessage(msg)}
                              className="inline-flex items-center gap-1 font-medium text-[var(--color-muted-foreground)] hover:text-[var(--color-primary-cobalt)] transition-colors whitespace-nowrap"
                            >
                              <Workflow className="w-3 h-3" />
                              <span>Poursuivre dans un Processus →</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Simulated Streaming Bubbles */}
                {streamingDraft && (
                  <>
                    <div className="flex justify-end">
                      <div className="max-w-[85%] rounded-xl px-4 py-3.5 text-sm bg-[var(--color-primary-cobalt)] text-white">
                        <p className="leading-relaxed whitespace-pre-wrap">
                          {streamingDraft.userText}
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-start">
                      <div className="max-w-[85%] rounded-xl px-4 py-3.5 text-sm bg-[var(--color-surface-card)] border border-[var(--color-border)] text-[var(--color-foreground)]">
                        {streamingDraft.agentSlug && (
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-primary-cobalt)] mb-2">
                            <Bot className="w-3.5 h-3.5" />
                            <span>@{streamingDraft.agentSlug}</span>
                          </div>
                        )}
                        <div className="space-y-1.5">
                          {streamingDraft.partialReply ? (
                            renderMessageText(streamingDraft.partialReply)
                          ) : (
                            <span className="text-xs text-[var(--color-muted-foreground)]">
                              Rédaction en cours…
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Composer Dock with Single Calm AI Capability Pill */}
        <div className="shrink-0 bg-[var(--color-surface-card)] border-t border-[var(--color-border)] px-4 sm:px-6 py-3.5">
          <div className="max-w-3xl mx-auto space-y-2.5">
            {/* Single Calm AI Capability Pill */}
            <div className="relative flex items-center" ref={capabilityRef}>
              <button
                type="button"
                onClick={() => setCapabilityPopoverOpen((prev) => !prev)}
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  capability.tone === 'nominal'
                    ? 'bg-[var(--color-surface-base)] text-[var(--color-foreground)] border-[var(--color-border)] hover:bg-[var(--color-surface-muted)]'
                    : 'bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)] border-[var(--color-arbitration-amber)]/35 hover:bg-[var(--color-arbitration-bg)]'
                }`}
                aria-expanded={capabilityPopoverOpen}
              >
                {capability.tone === 'nominal' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-gate-emerald)] shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-[var(--color-arbitration-amber)] shrink-0" />
                )}
                <span className="truncate">{capability.label}</span>
              </button>

              {capabilityPopoverOpen && (
                <div className="absolute bottom-full left-0 mb-2 w-80 sm:w-96 bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-xl p-4 z-30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--color-foreground)]">
                      Capacités IA actives sur cet espace
                    </span>
                    <button
                      type="button"
                      onClick={() => setCapabilityPopoverOpen(false)}
                      className="p-0.5 text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] rounded"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between py-1 border-b border-[var(--color-border)]">
                      <span className="text-[var(--color-muted-foreground)]">Modèle actif</span>
                      <span className="font-medium text-[var(--color-foreground)]">
                        {platformSettings.activeModelName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-[var(--color-border)]">
                      <span className="text-[var(--color-muted-foreground)]">
                        Prise en charge des outils (Tool Calling)
                      </span>
                      <span
                        className={`font-medium ${
                          platformSettings.toolCallingEnabled
                            ? 'text-[var(--color-gate-emerald)]'
                            : 'text-[var(--color-arbitration-amber)]'
                        }`}
                      >
                        {platformSettings.toolCallingEnabled
                          ? 'Activé'
                          : 'Désactivé'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1">
                      <span className="text-[var(--color-muted-foreground)]">
                        Indexation documentaire
                      </span>
                      <span
                        className={`font-medium ${
                          platformSettings.embeddingsConfigured
                            ? 'text-[var(--color-gate-emerald)]'
                            : 'text-[var(--color-arbitration-amber)]'
                        }`}
                      >
                        {platformSettings.embeddingsConfigured
                          ? `Prête (${connectedSources.length} source(s))`
                          : 'Non configurée'}
                      </span>
                    </div>
                  </div>

                  {(!platformSettings.embeddingsConfigured ||
                    !platformSettings.toolCallingEnabled) && (
                    <div className="pt-2 border-t border-[var(--color-border)]">
                      {role === 'Administrateur de plateforme' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCapabilityPopoverOpen(false);
                            onNavigatePlatform('admin');
                          }}
                          className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-[var(--color-primary-cobalt)] bg-[var(--color-badge-cobalt-bg)] hover:bg-[var(--color-badge-cobalt-bg)] rounded-lg transition-colors"
                        >
                          <span>Configurer dans Administration</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-[11px] text-[var(--color-muted-foreground)] leading-relaxed">
                            Ces réglages globaux relèvent d’un Administrateur de plateforme. Le dialogue direct reste disponible sans interruption.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setCapabilityPopoverOpen(false);
                              onCopyRequest(
                                "Bonjour, pourriez-vous vérifier l'activation de l'indexation documentaire et du Tool Calling dans Administration > Modèles IA sur ORCIA ? Merci.",
                                'Demande copiée pour un Administrateur de plateforme.'
                              );
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[var(--color-foreground)] bg-[var(--color-surface-base)] border border-[var(--color-border)] hover:bg-[var(--color-surface-muted)] rounded-lg transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                            <span>Copier la demande</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Composer Input */}
            <form
              onSubmit={handleSubmit}
              className="flex items-end gap-2 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] px-3 py-2 focus-within:border-[var(--color-border-focus)] focus-within:ring-2 focus-within:ring-[var(--color-primary-cobalt)]/15 transition-all"
            >
              <textarea
                ref={composerRef}
                rows={1}
                value={draft}
                onChange={(e) => onDraftChange(e.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder={`Écrire à l'Assistant de ${space.name} (tapez @ pour mentionner un agent)…`}
                className="flex-1 resize-none bg-transparent text-sm text-[var(--color-foreground)] placeholder:text-[var(--color-muted-foreground)] focus:outline-none py-1 max-h-36"
              />
              <button
                type="submit"
                disabled={!draft.trim() || !!streamingDraft}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 whitespace-nowrap"
              >
                <span>Envoyer</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Opt-in Modal: Poursuivre dans un Processus */}
      {processPickerMessage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-modal-backdrop)] backdrop-blur-[1px] p-4"
          onClick={() => setProcessPickerMessage(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="continue-process-title"
        >
          <div
            className="w-full max-w-md bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[var(--color-border)] flex items-center justify-between">
              <h3
                id="continue-process-title"
                className="text-sm font-semibold text-[var(--color-foreground)]"
              >
                Poursuivre dans un Processus
              </h3>
              <button
                type="button"
                onClick={() => setProcessPickerMessage(null)}
                className="p-1 text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] rounded-lg hover:bg-[var(--color-surface-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                Sélectionnez un processus actif de <strong>{space.name}</strong> à exécuter en reprenant le contexte de cette réponse.
              </p>

              {activeProcesses.length === 0 ? (
                <div className="rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)] p-4 text-xs text-[var(--color-muted-foreground)] space-y-2.5">
                  <p>
                    Aucun processus n’est disponible car aucun pack n’est activé sur cet espace.
                  </p>
                  {isManager && (
                    <button
                      type="button"
                      onClick={() => {
                        setProcessPickerMessage(null);
                        onNavigateSpaceSection('packs');
                      }}
                      className="inline-flex items-center gap-1 font-medium text-[var(--color-primary-cobalt)] hover:underline"
                    >
                      <span>Activer des packs →</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {activeProcesses.map((proc) => (
                    <button
                      key={proc.id}
                      type="button"
                      onClick={() => {
                        onContinueInProcess(
                          proc.id,
                          processPickerMessage.content.slice(0, 140)
                        );
                        setProcessPickerMessage(null);
                      }}
                      className="w-full text-left p-3 rounded-lg border border-[var(--color-border)] hover:border-[var(--color-badge-cobalt-border)] hover:bg-[var(--color-badge-cobalt-bg)] transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--color-foreground)]">
                          {proc.name}
                        </div>
                        <div className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5">
                          {proc.outputType} · {proc.estimatedDuration}
                          {proc.requiresHumanGate ? ' · Jalon humain' : ''}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[var(--color-primary-cobalt)] shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
