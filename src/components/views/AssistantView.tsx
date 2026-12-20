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
  FileText,
  History,
  Info,
  PanelLeftClose,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ThumbsDown,
  ThumbsUp,
  Trash2,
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
import {
  OrciaButton,
  OrciaDialog,
  OrciaSwitch,
  OrciaTooltip,
  StatusBadge,
} from '../../design-system';
import { OrciaIntegratedPageHeader } from '../../proposals/primitives/OrciaIntegratedPageHeader';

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
  onDeleteThread?: (threadId: string) => void;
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
  onNotify?: (message: string, tone?: 'info' | 'success' | 'warning') => void;
}

type ReasoningMode = 'Rapide' | 'Standard' | 'Approfondi';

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
  onDeleteThread,
  onNewConversation,
  onDraftChange,
  onSendMessage,
  onNavigateSpaceSection,
  onNavigatePlatform,
  onContinueInProcess,
  onCopyRequest,
  onNotify,
}: AssistantViewProps) {
  const [capabilityPopoverOpen, setCapabilityPopoverOpen] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reasoningMode, setReasoningMode] = useState<ReasoningMode>('Standard');
  const [autoCitations, setAutoCitations] = useState(true);
  const [showThinkingTime, setShowThinkingTime] = useState(true);
  const [feedbackByMsg, setFeedbackByMsg] = useState<
    Record<string, 'up' | 'down' | null>
  >({});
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
  const plusMenuRef = useRef<HTMLDivElement>(null);
  const streamTimerRef = useRef<number | null>(null);

  const activeThread =
    threads.find((t) => t.id === activeThreadId) ?? null;

  // Clear local transient UI state whenever the space changes
  useEffect(() => {
    setCapabilityPopoverOpen(false);
    setPlusMenuOpen(false);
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
    if ((draft.startsWith('@') || draft.startsWith('/')) && composerRef.current) {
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
      if (
        plusMenuRef.current &&
        !plusMenuRef.current.contains(e.target as Node)
      ) {
        setPlusMenuOpen(false);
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

  // Build single calm AI capability pill state (aligned with ORCIA screenshot)
  const getCapabilityStatus = () => {
    const model = platformSettings.activeModelName;
    if (!platformSettings.embeddingsConfigured) {
      const toolSuffix = platformSettings.toolCallingEnabled
        ? 'Outils actifs · Dialogue direct'
        : 'Outils désactivés · Indexation inactive';
      return {
        tone: 'amber' as const,
        model,
        suffix: toolSuffix,
      };
    }
    if (!platformSettings.toolCallingEnabled) {
      return {
        tone: 'amber' as const,
        model,
        suffix: 'Outils désactivés · Recherche prête',
      };
    }
    return {
      tone: 'nominal' as const,
      model,
      suffix: 'Outils actifs · Recherche prête',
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
    if (
      autoCitations &&
      platformSettings.embeddingsConfigured &&
      connectedSources.length > 0
    ) {
      connectedSources.slice(0, 2).forEach((src) => {
        citations.push({
          type: 'source',
          label: `${src.label} · ${src.target}`,
          detail: `Index synchronisé (${src.documentsCount ?? 0} éléments) sur ${space.name}.`,
        });
      });
    }
    const firstTerm = spaceGlossary[0];
    if (autoCitations && firstTerm) {
      citations.push({
        type: 'glossary',
        label: `${firstTerm.term} (${firstTerm.scope})`,
        detail: firstTerm.definition,
      });
    }

    const agentPrefix = matchedAgent
      ? `Analyse effectuée par **${matchedAgent.name}** (${reasoningMode}) dans le contexte de **${space.name}**.\n\n`
      : `Voici les éléments de réponse contextualisés (${reasoningMode}) :\n\n`;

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

  const launchPrompt = (text: string) => {
    const trimmed = text.trim();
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

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    launchPrompt(draft);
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
      {/* Collapsible Left Historique Drawer (240px) */}
      {historyOpen && (
        <aside
          aria-label="Historique des conversations"
          className="w-[240px] shrink-0 bg-[var(--color-surface-card)] border-r border-[var(--color-border)] flex flex-col h-full"
        >
          <div className="px-3.5 py-3 border-b border-[var(--color-border)] flex items-center justify-between gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-foreground)]">
              <History className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
              <span>Historique</span>
            </div>
            <button
              type="button"
              onClick={onToggleHistory}
              className="p-1 text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] rounded-md transition-colors"
              aria-label="Fermer l'historique"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {threads.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-[var(--color-muted-foreground)]">
                Aucune conversation enregistrée dans cet espace.
              </div>
            ) : (
              threads.map((th) => {
                const selected = th.id === activeThreadId;
                const exchangesCount = Math.max(
                  1,
                  Math.ceil(th.messages.length / 2)
                );
                return (
                  <div
                    key={th.id}
                    className={`group rounded-lg border transition-colors flex items-center justify-between gap-1.5 px-2.5 py-2 ${
                      selected
                        ? 'bg-[var(--color-badge-cobalt-bg)] border-[var(--color-badge-cobalt-border)] text-[var(--color-badge-cobalt-fg)]'
                        : 'border-transparent text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectThread(th.id)}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="text-xs font-medium truncate">
                        {th.title}
                      </div>
                      <div className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5 tabular-nums truncate">
                        {exchangesCount} échange{exchangesCount > 1 ? 's' : ''} · {th.updatedAt}
                      </div>
                    </button>
                    {onDeleteThread && (
                      <OrciaTooltip content="Supprimer cette conversation">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteThread(th.id);
                          }}
                          aria-label={`Supprimer ${th.title}`}
                          className="w-6 h-6 inline-flex items-center justify-center rounded-md text-[var(--color-muted-foreground)] opacity-60 group-hover:opacity-100 hover:text-[var(--color-stale-crimson)] hover:bg-[var(--color-stale-bg)] transition-colors shrink-0"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </OrciaTooltip>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}

      {/* Main Full-Height Assistant Canvas */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full">
        {/* Compact Integrated Page Header */}
        <OrciaIntegratedPageHeader
          compact
          icon="assistant"
          title="Mon Assistant"
          subtitle="Votre assistant conversationnel appuyé sur vos sources"
          secondaryActions={
            <>
              <OrciaButton
                variant={historyOpen ? 'secondary' : 'ghost'}
                size="sm"
                onClick={onToggleHistory}
                aria-pressed={historyOpen}
              >
                <History className="w-3.5 h-3.5 shrink-0" />
                <span>Historique</span>
                <span className="text-[11px] opacity-75 tabular-nums">
                  ({threads.length})
                </span>
              </OrciaButton>
              <OrciaButton
                variant="secondary"
                size="sm"
                onClick={() => setSettingsOpen(true)}
              >
                <Settings className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Réglages de Mon Assistant</span>
              </OrciaButton>
            </>
          }
          primaryAction={
            <OrciaButton
              variant="primary"
              size="sm"
              onClick={onNewConversation}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Nouvelle conversation</span>
            </OrciaButton>
          }
        />

        {/* Conversation Feed */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-6">
          <div className="max-w-3xl mx-auto space-y-5">
            {messagesToDisplay.length === 0 && !streamingDraft ? (
              <div className="py-8 space-y-6">
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-[var(--color-foreground)]">
                    Démarrer une conversation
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
                      <OrciaButton
                        variant="primary"
                        size="sm"
                        onClick={() => onNavigateSpaceSection('packs')}
                      >
                        <span>Activer des packs</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </OrciaButton>
                    ) : (
                      <OrciaButton
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          onCopyRequest(
                            `Bonjour, pourriez-vous activer les packs nécessaires sur l'espace « ${space.name} » dans ORCIA ? Merci.`,
                            'Demande d’activation copiée pour votre Responsable d’Équipe.'
                          )
                        }
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copier la demande</span>
                      </OrciaButton>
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
                  const feedback = feedbackByMsg[msg.id] ?? null;

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isUser ? 'items-end' : 'items-start'
                      }`}
                    >
                      {!isUser && showThinkingTime && (
                        <div className="text-[11px] text-[var(--color-muted-foreground)] mb-1 tabular-nums">
                          Réflexion pendant {msg.thinkingSeconds ?? 1}s
                        </div>
                      )}

                      <div
                        className={`max-w-[88%] rounded-xl px-4 py-3.5 text-sm ${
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
                      </div>

                      {/* Rich Action Toolbar directly beneath assistant bubble (ORCIA pattern) */}
                      {!isUser && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                          <OrciaTooltip content="Bonne réponse">
                            <button
                              type="button"
                              onClick={() =>
                                setFeedbackByMsg((prev) => ({
                                  ...prev,
                                  [msg.id]: prev[msg.id] === 'up' ? null : 'up',
                                }))
                              }
                              aria-label="Bonne réponse"
                              className={`w-7 h-7 inline-flex items-center justify-center rounded-lg transition-colors ${
                                feedback === 'up'
                                  ? 'bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)]'
                                  : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)]'
                              }`}
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                            </button>
                          </OrciaTooltip>
                          <OrciaTooltip content="Réponse à améliorer">
                            <button
                              type="button"
                              onClick={() =>
                                setFeedbackByMsg((prev) => ({
                                  ...prev,
                                  [msg.id]:
                                    prev[msg.id] === 'down' ? null : 'down',
                                }))
                              }
                              aria-label="Réponse à améliorer"
                              className={`w-7 h-7 inline-flex items-center justify-center rounded-lg transition-colors ${
                                feedback === 'down'
                                  ? 'bg-[var(--color-stale-bg)] text-[var(--color-stale-crimson)]'
                                  : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)]'
                              }`}
                            >
                              <ThumbsDown className="w-3.5 h-3.5" />
                            </button>
                          </OrciaTooltip>
                          <OrciaTooltip content="Copier la réponse">
                            <button
                              type="button"
                              onClick={() =>
                                onCopyRequest(
                                  msg.content,
                                  'Réponse copiée dans le presse-papiers.'
                                )
                              }
                              aria-label="Copier la réponse"
                              className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] transition-colors"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </OrciaTooltip>
                          <OrciaTooltip content="Régénérer la réponse">
                            <button
                              type="button"
                              onClick={() =>
                                launchPrompt(
                                  'Régénère une version plus synthétique et opérationnelle de la dernière analyse.'
                                )
                              }
                              aria-label="Régénérer la réponse"
                              className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] transition-colors"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          </OrciaTooltip>
                          <OrciaTooltip content="Enregistrer en brouillon de livrable">
                            <button
                              type="button"
                              onClick={() =>
                                onNotify?.(
                                  'Synthèse enregistrée comme brouillon dans Mes Livrables.',
                                  'success'
                                )
                              }
                              aria-label="Enregistrer en livrable"
                              className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] transition-colors"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                          </OrciaTooltip>

                          <button
                            type="button"
                            onClick={() => setProcessPickerMessage(msg)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--color-badge-cobalt-border)] bg-[var(--color-badge-cobalt-bg)] text-[var(--color-primary-cobalt)] font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
                          >
                            <Workflow className="w-3 h-3" />
                            <span>Poursuivre dans un Processus →</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onDraftChange(
                                'Approfondis les risques techniques, dépendances et critères d’acceptation de cette analyse.'
                              );
                              composerRef.current?.focus();
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-card)] text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)] font-medium transition-colors whitespace-nowrap"
                          >
                            <Search className="w-3 h-3 text-[var(--color-muted-foreground)]" />
                            <span>Approfondir</span>
                          </button>
                        </div>
                      )}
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
                    <div className="flex flex-col items-start">
                      <div className="text-[11px] text-[var(--color-muted-foreground)] mb-1">
                        Réflexion en cours…
                      </div>
                      <div className="max-w-[88%] rounded-xl px-4 py-3.5 text-sm bg-[var(--color-surface-card)] border border-[var(--color-border)] text-[var(--color-foreground)]">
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

        {/* Composer Dock with Capability Pill + Plus Menu + Mode Selector */}
        <div className="shrink-0 bg-[var(--color-surface-card)] border-t border-[var(--color-border)] px-4 sm:px-6 py-3">
          <div className="max-w-3xl mx-auto space-y-2">
            {/* Single Calm AI Capability Pill */}
            <div className="relative flex items-center" ref={capabilityRef}>
              <button
                type="button"
                onClick={() => setCapabilityPopoverOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border transition-colors ${
                  capability.tone === 'nominal'
                    ? 'bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border-[var(--color-border)] hover:bg-[var(--color-surface-muted)]'
                    : 'bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)] border-[var(--color-arbitration-amber)]/35'
                }`}
                aria-expanded={capabilityPopoverOpen}
              >
                {capability.tone === 'nominal' ? (
                  <Info className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-[var(--color-arbitration-amber)] shrink-0" />
                )}
                <span className="font-semibold text-[var(--color-foreground)]">
                  {capability.model}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{capability.suffix}</span>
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
                          className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-[var(--color-primary-cobalt)] bg-[var(--color-badge-cobalt-bg)] rounded-lg transition-colors"
                        >
                          <span>Configurer dans Administration</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-[11px] text-[var(--color-muted-foreground)] leading-relaxed">
                            Ces réglages globaux relèvent d’un Administrateur de plateforme. Le dialogue direct reste disponible sans interruption.
                          </p>
                          <OrciaButton
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setCapabilityPopoverOpen(false);
                              onCopyRequest(
                                "Bonjour, pourriez-vous vérifier l'activation de l'indexation documentaire et du Tool Calling dans Administration > Modèles IA sur ORCIA ? Merci.",
                                'Demande copiée pour un Administrateur de plateforme.'
                              );
                            }}
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copier la demande</span>
                          </OrciaButton>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Composer Input Bar */}
            <form
              onSubmit={handleSubmit}
              className="relative flex items-center gap-2 rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] pl-2.5 pr-2 py-1.5 focus-within:border-[var(--color-border-focus)] focus-within:ring-2 focus-within:ring-[var(--color-primary-cobalt)]/15 transition-all"
            >
              {/* Plus Quick Insert Menu */}
              <div className="relative" ref={plusMenuRef}>
                <OrciaTooltip content="Mentionner un agent (@) ou une compétence (/)">
                  <button
                    type="button"
                    onClick={() => setPlusMenuOpen((prev) => !prev)}
                    aria-label="Insérer un agent ou une compétence"
                    className="w-8 h-8 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-base)] hover:bg-[var(--color-surface-muted)] text-[var(--color-foreground)] inline-flex items-center justify-center transition-colors shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </OrciaTooltip>

                {plusMenuOpen && (
                  <div className="absolute bottom-full left-0 mb-2 w-64 bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-xl p-2 z-30 space-y-1">
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      Agents de l’espace
                    </div>
                    {activeAgents.length === 0 ? (
                      <div className="px-2 py-1.5 text-xs text-[var(--color-muted-foreground)]">
                        Aucun agent actif
                      </div>
                    ) : (
                      activeAgents.map((ag) => (
                        <button
                          key={ag.id}
                          type="button"
                          onClick={() => {
                            onDraftChange(`@${ag.slug} ${draft}`);
                            setPlusMenuOpen(false);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-[var(--color-surface-hover)] flex items-center gap-2"
                        >
                          <Bot className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0" />
                          <span className="truncate font-medium text-[var(--color-foreground)]">
                            @{ag.slug}
                          </span>
                        </button>
                      ))
                    )}
                    <div className="pt-1 border-t border-[var(--color-border)] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      Compétences rapides
                    </div>
                    {[
                      { cmd: '/mermaid ', label: 'Diagramme Mermaid' },
                      { cmd: '/prd ', label: 'Structurer un PRD' },
                      { cmd: '/risques ', label: 'Analyse des risques' },
                    ].map((skill) => (
                      <button
                        key={skill.cmd}
                        type="button"
                        onClick={() => {
                          onDraftChange(`${skill.cmd}${draft}`);
                          setPlusMenuOpen(false);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-[var(--color-surface-hover)] flex items-center justify-between gap-2"
                      >
                        <span className="font-mono text-[11px] text-[var(--color-primary-cobalt)]">
                          {skill.cmd.trim()}
                        </span>
                        <span className="text-[var(--color-muted-foreground)] truncate">
                          {skill.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <textarea
                ref={composerRef}
                rows={1}
                value={draft}
                onChange={(e) => onDraftChange(e.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder="Tapez @ pour les agents, / pour les compétences ou posez votre question…"
                className="flex-1 resize-none bg-transparent text-xs sm:text-sm text-[var(--color-foreground)] placeholder:text-[var(--color-muted-foreground)] focus:outline-none py-1 max-h-32"
              />

              {/* Reasoning Level Selector */}
              <select
                value={reasoningMode}
                onChange={(e) => setReasoningMode(e.target.value as ReasoningMode)}
                aria-label="Niveau de réflexion"
                className="text-xs font-medium text-[var(--color-foreground)] bg-[var(--color-surface-base)] border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[var(--color-border-focus)] shrink-0"
              >
                <option value="Rapide">Rapide</option>
                <option value="Standard">Standard</option>
                <option value="Approfondi">Approfondi</option>
              </select>

              <OrciaTooltip content="Envoyer le message">
                <button
                  type="submit"
                  disabled={!draft.trim() || !!streamingDraft}
                  aria-label="Envoyer"
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </OrciaTooltip>
            </form>
          </div>
        </div>
      </div>

      {/* Réglages de Mon Assistant Dialog */}
      <OrciaDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        title="Réglages de Mon Assistant"
        description="Personnalisez le comportement conversationnel et l’affichage des citations sur cet espace."
        closeLabel="Fermer"
        contentClassName="max-w-lg"
      >
        <div className="space-y-4 pt-2 text-xs">
          <div className="flex items-center justify-between py-2 border-b border-[var(--color-border)]">
            <div>
              <div className="font-medium text-[var(--color-foreground)]">
                Modèle conversationnel actif
              </div>
              <div className="text-[11px] text-[var(--color-muted-foreground)]">
                Défini au niveau de l’administration plateforme
              </div>
            </div>
            <StatusBadge label={platformSettings.activeModelName} tone="cyan" />
          </div>

          <div className="flex items-center justify-between py-2 border-b border-[var(--color-border)]">
            <div>
              <div className="font-medium text-[var(--color-foreground)]">
                Citations automatiques (Sources & Glossaire)
              </div>
              <div className="text-[11px] text-[var(--color-muted-foreground)]">
                Rattache les sources et définitions consultées sous chaque réponse
              </div>
            </div>
            <OrciaSwitch
              checked={autoCitations}
              onCheckedChange={setAutoCitations}
              ariaLabel="Citations automatiques"
            />
          </div>

          <div className="flex items-center justify-between py-2">
            <div>
              <div className="font-medium text-[var(--color-foreground)]">
                Afficher le temps de réflexion
              </div>
              <div className="text-[11px] text-[var(--color-muted-foreground)]">
                Indique la durée de raisonnement au-dessus des réponses
              </div>
            </div>
            <OrciaSwitch
              checked={showThinkingTime}
              onCheckedChange={setShowThinkingTime}
              ariaLabel="Afficher le temps de réflexion"
            />
          </div>
        </div>
      </OrciaDialog>

      {/* Opt-in Modal: Poursuivre dans un Processus */}
      <OrciaDialog
        open={Boolean(processPickerMessage)}
        onOpenChange={(open) => {
          if (!open) setProcessPickerMessage(null);
        }}
        title="Poursuivre dans un Processus"
        description="Sélectionnez un processus actif à exécuter en reprenant le contexte de cette réponse."
        closeLabel="Fermer"
        contentClassName="max-w-md"
      >
        {processPickerMessage && (
          <div className="pt-2 space-y-3">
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
        )}
      </OrciaDialog>
    </div>
  );
}
