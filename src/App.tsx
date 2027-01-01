/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Agent,
  AppRoute,
  ChatCitation,
  ChatMessage,
  ChatThread,
  Deliverable,
  GlossaryLevel,
  GlossaryPromotionRequest,
  GlossaryScope,
  GlossaryTerm,
  Pack,
  PlatformSection,
  PlatformSettings,
  ProcessDef,
  ProcessRun,
  ReviewGate,
  Space,
  SpaceSection,
  SpaceSource,
  ToastItem,
  UserRole,
} from './types';
import {
  canEditGlossaryLevel,
  createDefaultSources,
  CURRENT_USER,
  getDirectionForTeam,
  getGlossaryPromotionTarget,
  INITIAL_AGENTS,
  INITIAL_DELIVERABLES,
  INITIAL_GLOSSARY,
  INITIAL_ORG_TEAMS,
  INITIAL_PACKS,
  INITIAL_PLATFORM_SETTINGS,
  INITIAL_PROCESSES,
  INITIAL_PROMOTION_QUEUE,
  INITIAL_REVIEWS,
  INITIAL_RUNS,
  INITIAL_SPACES,
  INITIAL_THREADS,
  isPromotionPendingForTarget,
  isTermPresentAtTarget,
} from './data/mockData';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { HelpDrawer } from './components/HelpDrawer';
import { CommandPalette } from './components/CommandPalette';
import { NewSpaceModal } from './components/NewSpaceModal';
import { OrciaToastContainer } from './design-system';
import { CockpitView } from './components/views/CockpitView';
import { AssistantView } from './components/views/AssistantView';
import { PacksView } from './components/views/PacksView';
import { AgentsView } from './components/views/AgentsView';
import {
  ProcessesView,
  ProcessesViewTab,
} from './components/views/ProcessesView';
import {
  StudioViewMode,
  WorkflowStudioView,
} from './components/views/WorkflowStudioView';
import {
  DeliverablesView,
  GlossaryView,
  ReviewsView,
  SettingsView,
  SourcesView,
} from './components/views/SpaceSecondaryViews';
import {
  AdminView,
  FinOpsView,
  HelpPlatformView,
  OrganizationView,
} from './components/views/PlatformViews';
import {
  PlatformGlossaryAddPayload,
  PlatformGlossaryView,
} from './components/views/PlatformGlossaryView';
import {
  ProcessExecutionInstance,
  ProcessLaunchPayload,
  StudioProcessDefinition,
  WorkflowEdge,
  WorkflowNode,
} from './types/workflowStudio';
import {
  createExecutionFromPublishedProcess,
  formatNowDateTime,
  INITIAL_PROCESS_EXECUTIONS,
  INITIAL_STUDIO_PROCESS_DEFINITIONS,
} from './data/processCatalogData';

export function App() {
  // Core Navigation & Role State
  const [route, setRoute] = useState<AppRoute>({
    mode: 'platform',
    section: 'cockpit',
  });
  const [role, setRole] = useState<UserRole>('Administrateur de plateforme');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (
      typeof document !== 'undefined' &&
      document.documentElement.dataset.theme === 'dark'
    ) {
      return 'dark';
    }
    return 'light';
  });

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      try {
        window.localStorage.setItem('orcia_theme', next);
      } catch {
        // Ignore storage errors in sandboxed iframes
      }
      return next;
    });
  }, []);

  // Layout Panels State
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpDrawerOpen, setHelpDrawerOpen] = useState(false);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);

  // Modals & Toasts
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [newSpaceModalOpen, setNewSpaceModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Domain Data State
  const [spaces, setSpaces] = useState<Space[]>(INITIAL_SPACES);
  const [packs, setPacks] = useState<Pack[]>(INITIAL_PACKS);
  const [reviews, setReviews] = useState<ReviewGate[]>(INITIAL_REVIEWS);
  const [runs, setRuns] = useState<ProcessRun[]>(INITIAL_RUNS);
  const [deliverables, setDeliverables] = useState<Deliverable[]>(
    INITIAL_DELIVERABLES
  );
  const [glossary, setGlossary] = useState<GlossaryTerm[]>(INITIAL_GLOSSARY);
  const [promotionQueue, setPromotionQueue] = useState<
    GlossaryPromotionRequest[]
  >(INITIAL_PROMOTION_QUEUE);
  const [threads, setThreads] = useState<ChatThread[]>(INITIAL_THREADS);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(
    INITIAL_PLATFORM_SETTINGS
  );

  // Transient Assistant State
  const [activeThreadId, setActiveThreadId] = useState<string | null>(
    'th-pc-1'
  );
  const [assistantDraft, setAssistantDraft] = useState('');
  const [processesInitialTab, setProcessesInitialTab] =
    useState<ProcessesViewTab>('active');
  const [processDefinitions, setProcessDefinitions] = useState<
    StudioProcessDefinition[]
  >(INITIAL_STUDIO_PROCESS_DEFINITIONS);
  const [processExecutions, setProcessExecutions] = useState<
    ProcessExecutionInstance[]
  >(INITIAL_PROCESS_EXECUTIONS);
  const [studioSelectedProcessId, setStudioSelectedProcessId] = useState<
    string | null
  >(INITIAL_STUDIO_PROCESS_DEFINITIONS[0]?.id ?? null);
  const [studioViewMode, setStudioViewMode] = useState<StudioViewMode>('list');
  const [hasUnreadProcessStateChange, setHasUnreadProcessStateChange] =
    useState<boolean>(true);

  // Role-scoped Onboarding State
  const [dismissedOnboardingByRole, setDismissedOnboardingByRole] = useState<
    Record<UserRole, boolean>
  >({
    'Administrateur de plateforme': false,
    "Responsable d'Équipe": false,
    Contributeur: false,
  });
  const [completedStepsByRole, setCompletedStepsByRole] = useState<
    Record<UserRole, string[]>
  >({
    'Administrateur de plateforme': [],
    "Responsable d'Équipe": [],
    Contributeur: [],
  });

  const pushToast = useCallback(
    (message: string, tone: ToastItem['tone'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleCopyRequest = useCallback(
    (text: string, toastMessage: string) => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => {
          // Clipboard fallback ignored silently in restricted frames
        });
      }
      pushToast(toastMessage, 'success');
    },
    [pushToast]
  );

  // Global keyboard shortcuts: `[` for sidebar collapse, `⌘K` / `Ctrl+K` for command palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (!isTyping && !e.metaKey && !e.ctrlKey && !e.altKey && e.key === '[') {
        e.preventDefault();
        setSidebarCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Derived selectors
  const activeSpace = useMemo(() => {
    if (route.mode !== 'space') return null;
    return spaces.find((s) => s.id === route.spaceId) ?? null;
  }, [route, spaces]);

  const pendingReviewsBySpace = useMemo(() => {
    const counts: Record<string, number> = {};
    reviews.forEach((r) => {
      if (r.status === 'En attente') {
        counts[r.spaceId] = (counts[r.spaceId] ?? 0) + 1;
      }
    });
    return counts;
  }, [reviews]);

  const pendingProcessesCount = useMemo(
    () => processExecutions.filter((ex) => ex.status === 'En attente').length,
    [processExecutions]
  );

  // Clear the blue unread dot once the user visits Travail -> Processus
  useEffect(() => {
    if (route.mode === 'space' && route.section === 'processes') {
      setHasUnreadProcessStateChange(false);
    }
  }, [route]);

  // Navigation Handlers
  const handleNavigatePlatform = useCallback((section: PlatformSection) => {
    setRoute({ mode: 'platform', section });
  }, []);

  const handleEnterSpace = useCallback(
    (spaceId: string, section: SpaceSection = 'assistant') => {
      setAssistantDraft('');
      const spaceThreads = threads.filter((t) => t.spaceId === spaceId);
      setActiveThreadId(spaceThreads[0]?.id ?? null);
      setProcessesInitialTab('active');
      if (section === 'process-studio') {
        setStudioViewMode('list');
      }
      setRoute({ mode: 'space', spaceId, section });
    },
    [threads]
  );

  // Switching Spaces clears transient Space/Assistant state and preserves equivalent section
  const handleSwitchSpace = useCallback(
    (targetSpaceId: string) => {
      const currentSection: SpaceSection =
        route.mode === 'space' ? route.section : 'assistant';
      setAssistantDraft('');
      const targetThreads = threads.filter((t) => t.spaceId === targetSpaceId);
      setActiveThreadId(targetThreads[0]?.id ?? null);
      setProcessesInitialTab('active');
      if (currentSection === 'process-studio') {
        setStudioViewMode('list');
      }
      setRoute({ mode: 'space', spaceId: targetSpaceId, section: currentSection });
    },
    [route, threads]
  );

  const handleNavigateSpaceSection = useCallback(
    (section: SpaceSection) => {
      if (route.mode !== 'space') return;
      if (section === 'processes') {
        setProcessesInitialTab('active');
      }
      if (section === 'process-studio') {
        setStudioViewMode('list');
      }
      setRoute({ mode: 'space', spaceId: route.spaceId, section });
    },
    [route]
  );

  const handleChangeRole = useCallback(
    (nextRole: UserRole) => {
      setRole(nextRole);
      if (
        nextRole !== 'Administrateur de plateforme' &&
        route.mode === 'platform' &&
        route.section === 'admin'
      ) {
        setRoute({ mode: 'platform', section: 'cockpit' });
      }
      pushToast(`Aperçu basculé en rôle : ${nextRole}`, 'info');
    },
    [route, pushToast]
  );

  // Space Creation (Minimalist 2-field modal -> 0 packs -> navigates directly into new Space)
  const handleCreateSpace = useCallback(
    (name: string, billingTeam: string) => {
      const slug = name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'espace';

      const newSpace: Space = {
        id: `space-${Date.now()}`,
        name,
        isPersonal: false,
        billingTeam,
        description: `Espace d’équipe rattaché à ${billingTeam}.`,
        activePackIds: [],
        sources: createDefaultSources([], slug),
        members: [
          {
            id: 'm-cl',
            name: CURRENT_USER.name,
            initials: CURRENT_USER.initials,
            role: "Responsable d'Équipe",
            email: CURRENT_USER.email,
          },
        ],
      };

      setSpaces((prev) => [...prev, newSpace]);
      setAssistantDraft('');
      setActiveThreadId(null);
      setRoute({ mode: 'space', spaceId: newSpace.id, section: 'assistant' });
      pushToast(`Espace « ${name} » créé (0 pack actif).`, 'success');
    },
    [pushToast]
  );

  // Pack Activation / Deactivation (Soft Activation)
  const handleTogglePack = useCallback(
    (spaceId: string, packId: string) => {
      const pack = packs.find((p) => p.id === packId);
      if (!pack) return;

      setSpaces((prev) =>
        prev.map((sp) => {
          if (sp.id !== spaceId) return sp;
          const alreadyActive = sp.activePackIds.includes(packId);
          const nextPackIds = alreadyActive
            ? sp.activePackIds.filter((id) => id !== packId)
            : [...sp.activePackIds, packId];
          return { ...sp, activePackIds: nextPackIds };
        })
      );

      const currentSpace = spaces.find((s) => s.id === spaceId);
      const wasActive = currentSpace?.activePackIds.includes(packId);

      if (wasActive) {
        pushToast(`${pack.name} désactivé sur cet espace.`, 'info');
      } else {
        const connectedTypes = new Set(
          currentSpace?.sources.filter((s) => s.connected).map((s) => s.type) ?? []
        );
        const missing = pack.requiredSources.filter(
          (req) => !connectedTypes.has(req)
        );
        if (missing.length > 0) {
          pushToast(
            `${pack.name} activé. Sources à relier : ${missing.join(', ')}.`,
            'warning'
          );
        } else {
          pushToast(`${pack.name} activé et prêt à l’emploi.`, 'success');
        }
      }
    },
    [packs, spaces, pushToast]
  );

  // Source Connection / Disconnection
  const handleToggleSource = useCallback(
    (spaceId: string, sourceId: string) => {
      let toggledLabel = '';
      let nowConnected = false;

      setSpaces((prev) =>
        prev.map((sp) => {
          if (sp.id !== spaceId) return sp;
          return {
            ...sp,
            sources: sp.sources.map((src) => {
              if (src.id !== sourceId) return src;
              toggledLabel = src.type;
              nowConnected = !src.connected;
              return {
                ...src,
                connected: nowConnected,
                freshnessStatus: nowConnected ? 'À jour' : 'Non connecté',
                freshnessDetail: nowConnected ? 'Empreinte vérifiée' : undefined,
                referentStatus: 'ok',
                gitNexusStatus:
                  src.type === 'Dépôt Git'
                    ? nowConnected
                      ? 'Indexé'
                      : 'N/A'
                    : src.gitNexusStatus,
                gitNexusDetail:
                  src.type === 'Dépôt Git' && nowConnected
                    ? 'AST & Graphe synchronisés · Compte de service'
                    : src.gitNexusDetail,
                lastSync: nowConnected ? 'À l’instant' : undefined,
                documentsCount: nowConnected
                  ? src.documentsCount || 128
                  : 0,
              };
            }),
          };
        })
      );

      pushToast(
        nowConnected
          ? `Source ${toggledLabel} connectée et synchronisée.`
          : `Source ${toggledLabel} déconnectée.`,
        nowConnected ? 'success' : 'info'
      );
    },
    [pushToast]
  );

  const handleSyncSource = useCallback(
    (spaceId: string, sourceId: string) => {
      let label = '';
      setSpaces((prev) =>
        prev.map((sp) => {
          if (sp.id !== spaceId) return sp;
          return {
            ...sp,
            sources: sp.sources.map((src) => {
              if (src.id !== sourceId) return src;
              label = src.type;
              return {
                ...src,
                connected: true,
                freshnessStatus: 'À jour',
                freshnessDetail: 'Empreinte vérifiée',
                referentStatus: 'ok',
                gitNexusStatus:
                  src.type === 'Dépôt Git' ? 'Indexé' : src.gitNexusStatus,
                gitNexusDetail:
                  src.type === 'Dépôt Git'
                    ? 'AST & Graphe synchronisés · Compte de service'
                    : src.gitNexusDetail,
                lastSync: 'À l’instant',
                documentsCount: src.documentsCount || 128,
              };
            }),
          };
        })
      );
      pushToast(`Synchronisation terminée pour « ${label} ».`, 'success');
    },
    [pushToast]
  );

  const handleRenewSourceReferent = useCallback(
    (spaceId: string, sourceId: string) => {
      let label = '';
      setSpaces((prev) =>
        prev.map((sp) => {
          if (sp.id !== spaceId) return sp;
          return {
            ...sp,
            sources: sp.sources.map((src) => {
              if (src.id !== sourceId) return src;
              label = src.type;
              return {
                ...src,
                referentStatus: 'ok',
                freshnessStatus: 'À jour',
                freshnessDetail: 'Empreinte vérifiée',
                gitNexusStatus:
                  src.type === 'Dépôt Git' ? 'Indexé' : src.gitNexusStatus,
                gitNexusDetail:
                  src.type === 'Dépôt Git'
                    ? 'AST & Graphe synchronisés · Compte de service'
                    : src.gitNexusDetail,
                lastSync: 'À l’instant',
              };
            }),
          };
        })
      );
      pushToast(
        `Référent et jeton renouvelés pour « ${label} » — synchronisation reprise.`,
        'success'
      );
    },
    [pushToast]
  );

  const handleAttachSource = useCallback(
    (spaceId: string, source: Omit<SpaceSource, 'id'>) => {
      const created: SpaceSource = {
        ...source,
        id: `src-custom-${Date.now()}`,
      };
      setSpaces((prev) =>
        prev.map((sp) =>
          sp.id === spaceId
            ? { ...sp, sources: [created, ...sp.sources] }
            : sp
        )
      );
      pushToast(`Source « ${source.label} » rattachée à l’espace.`, 'success');
    },
    [pushToast]
  );

  const handleUpdateSource = useCallback(
    (
      spaceId: string,
      sourceId: string,
      updates: Pick<SpaceSource, 'label' | 'target' | 'targetRef' | 'syncMode'>
    ) => {
      setSpaces((prev) =>
        prev.map((sp) =>
          sp.id === spaceId
            ? {
                ...sp,
                sources: sp.sources.map((s) =>
                  s.id === sourceId ? { ...s, ...updates } : s
                ),
              }
            : sp
        )
      );
      pushToast('Paramètres de la source enregistrés.', 'success');
    },
    [pushToast]
  );

  // Use Agent in Assistant -> navigates to Space Assistant, starts NEW thread, prefills `@slug `
  const handleUseAgentInAssistant = useCallback(
    (spaceId: string, agent: Agent) => {
      setActiveThreadId(null);
      setAssistantDraft(`@${agent.slug} `);
      setRoute({ mode: 'space', spaceId, section: 'assistant' });
    },
    []
  );

  // Assistant: New Conversation (truly clears chat & draft immediately)
  const handleNewConversation = useCallback(() => {
    setActiveThreadId(null);
    setAssistantDraft('');
  }, []);

  const handleDeleteThread = useCallback(
    (threadId: string) => {
      setThreads((prev) => prev.filter((t) => t.id !== threadId));
      setActiveThreadId((curr) => (curr === threadId ? null : curr));
      pushToast('Conversation supprimée de l’historique.', 'info');
    },
    [pushToast]
  );

  // Assistant: Send Message (appends to active thread or creates a new thread)
  const handleSendMessage = useCallback(
    (
      content: string,
      citations: ChatCitation[],
      replyText: string,
      agentSlug?: string
    ) => {
      if (route.mode !== 'space') return;
      const spaceId = route.spaceId;
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;

      const userMsg: ChatMessage = {
        id: `msg-u-${Date.now()}`,
        sender: 'user',
        content,
        timestamp: timeStr,
        agentSlug,
      };
      const assistantMsg: ChatMessage = {
        id: `msg-a-${Date.now() + 1}`,
        sender: 'assistant',
        content: replyText,
        timestamp: timeStr,
        agentSlug,
        citations: citations.length > 0 ? citations : undefined,
      };

      if (activeThreadId) {
        setThreads((prev) =>
          prev.map((th) =>
            th.id === activeThreadId
              ? {
                  ...th,
                  updatedAt: `Aujourd’hui · ${timeStr}`,
                  messages: [...th.messages, userMsg, assistantMsg],
                }
              : th
          )
        );
      } else {
        const cleanTitle =
          content.replace(/^@[a-z0-9-]+\s*/i, '').slice(0, 48) ||
          'Nouvelle discussion';
        const newThread: ChatThread = {
          id: `th-${Date.now()}`,
          spaceId,
          title: cleanTitle.length >= 48 ? `${cleanTitle}…` : cleanTitle,
          updatedAt: `Aujourd’hui · ${timeStr}`,
          messages: [userMsg, assistantMsg],
        };
        setThreads((prev) => [newThread, ...prev]);
        setActiveThreadId(newThread.id);
      }

      // Mark contributor onboarding step if applicable
      setCompletedStepsByRole((prev) => ({
        ...prev,
        Contributeur: Array.from(
          new Set([...prev.Contributeur, 'contrib-assistant'])
        ),
      }));
    },
    [route, activeThreadId]
  );

  // Launch Process (from ProcessesView or from Assistant "Poursuivre dans un Processus →")
  const handleLaunchProcess = useCallback(
    (space: Space, proc: ProcessDef, contextExcerpt?: string) => {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const runId = `run-${Date.now()}`;

      const newRun: ProcessRun = {
        id: runId,
        processId: proc.id,
        processName: proc.name,
        spaceId: space.id,
        spaceName: space.name,
        initiatedBy: CURRENT_USER.name,
        startedAt: `Aujourd’hui · ${timeStr}`,
        timeframe: '24h',
        duration: proc.estimatedDuration,
        status: proc.requiresHumanGate ? 'En attente de revue' : 'Terminé',
        summary: proc.requiresHumanGate
          ? `Livrable « ${proc.outputType} » produit — jalon humain ouvert dans Revues.`
          : `Livrable « ${proc.outputType} » généré et ajouté aux Livrables.`,
      };

      setRuns((prev) => [newRun, ...prev]);

      const newDeliverable: Deliverable = {
        id: `del-${Date.now()}`,
        spaceId: space.id,
        title: `${proc.outputType} — ${proc.name}`,
        type: proc.outputType,
        sourceProcess: proc.name,
        updatedAt: `Aujourd’hui · ${timeStr}`,
        author: CURRENT_USER.name,
        status: proc.requiresHumanGate ? 'En revue' : 'Validé',
        summary:
          contextExcerpt
            ? `Issu de l’Assistant : ${contextExcerpt}…`
            : `Exécution lancée manuellement sur ${space.name}.`,
        contentPreview: `Document généré par le processus « ${proc.name} » sur l’espace ${space.name}.\n\n${
          contextExcerpt
            ? `Contexte repris depuis l’Assistant :\n${contextExcerpt}\n\n`
            : ''
        }Statut : ${
          proc.requiresHumanGate
            ? 'En attente de validation humaine dans la vue Revues.'
            : 'Validé automatiquement (aucun jalon bloquant requis).'
        }`,
      };
      setDeliverables((prev) => [newDeliverable, ...prev]);

      if (proc.requiresHumanGate) {
        const newReview: ReviewGate = {
          id: `rev-${Date.now()}`,
          spaceId: space.id,
          spaceName: space.name,
          title: `Validation : ${proc.name}`,
          processName: proc.name,
          requestedBy: CURRENT_USER.name,
          requestedAt: 'À l’instant',
          status: 'En attente',
          impactSummary: `Livrable « ${proc.outputType} » prêt pour arbitrage avant publication.`,
          artifactTitle: newDeliverable.title,
          excerpt:
            contextExcerpt ||
            `Le processus ${proc.name} s’est exécuté avec succès sur ${space.name} et attend votre approbation.`,
        };
        setReviews((prev) => [newReview, ...prev]);
      }

      pushToast(
        proc.requiresHumanGate
          ? `Processus « ${proc.name} » exécuté : une revue est en attente.`
          : `Processus « ${proc.name} » terminé avec succès.`,
        'success'
      );
    },
    [pushToast]
  );

  // Review Gate Decision
  const handleDecideReview = useCallback(
    (reviewId: string, decision: 'Approuvée' | 'Corrections demandées') => {
      const target = reviews.find((r) => r.id === reviewId);
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? { ...r, status: decision, decidedBy: CURRENT_USER.name }
            : r
        )
      );
      if (target) {
        setRuns((prev) =>
          prev.map((run) =>
            run.spaceId === target.spaceId &&
            run.processName === target.processName &&
            run.status === 'En attente de revue'
              ? {
                  ...run,
                  status: decision === 'Approuvée' ? 'Terminé' : 'En cours',
                  summary:
                    decision === 'Approuvée'
                      ? `Approuvé par ${CURRENT_USER.name}.`
                      : `Corrections demandées par ${CURRENT_USER.name}.`,
                }
              : run
          )
        );
        if (route.mode !== 'space' || route.section !== 'processes') {
          setHasUnreadProcessStateChange(true);
        }
      }
      pushToast(
        decision === 'Approuvée'
          ? 'Revue approuvée et enregistrée.'
          : 'Demande de corrections transmise.',
        decision === 'Approuvée' ? 'success' : 'info'
      );
    },
    [reviews, route, pushToast]
  );

  // Glossary Handlers
  const handleAddGlossaryTerm = useCallback(
    (
      spaceId: string,
      term: string,
      definition: string,
      level: GlossaryLevel = 'L4'
    ) => {
      const sp = spaces.find((s) => s.id === spaceId);
      const isPersonal = sp?.isPersonal ?? false;
      if (!canEditGlossaryLevel(role, level, isPersonal)) {
        pushToast(
          `Vous n’avez pas l’habilitation requise pour créer un terme au niveau ${level}.`,
          'warning'
        );
        return;
      }

      const directionName = getDirectionForTeam(sp?.billingTeam);
      const scope: GlossaryScope =
        level === 'L1'
          ? 'Organisation'
          : level === 'L2'
            ? 'Direction'
            : level === 'L3'
              ? 'Équipe'
              : 'Espace';

      const normalized = term.trim().toLowerCase();
      const duplicate = glossary.some((t) => {
        if (t.term.trim().toLowerCase() !== normalized || t.level !== level) {
          return false;
        }
        if (level === 'L4') return t.spaceId === spaceId;
        if (level === 'L3') return t.teamName === sp?.billingTeam;
        if (level === 'L2') return t.directionName === directionName;
        return true;
      });
      if (duplicate) {
        pushToast(
          `Le terme « ${term} » existe déjà au niveau ${level}.`,
          'info'
        );
        return;
      }

      const newTerm: GlossaryTerm = {
        id: `gl-${Date.now()}`,
        term,
        definition,
        scope,
        spaceId: level === 'L4' ? spaceId : undefined,
        teamName:
          level === 'L4' || level === 'L3'
            ? (sp?.billingTeam ?? undefined)
            : undefined,
        directionName:
          level === 'L4' || level === 'L3' || level === 'L2'
            ? (directionName ?? 'Direction Produit & Ingénierie')
            : undefined,
        level,
        updatedAt: 'À l’instant',
      };
      setGlossary((prev) => [newTerm, ...prev]);
      const levelLabel =
        level === 'L1'
          ? 'Entreprise (L1)'
          : level === 'L2'
            ? `Direction (${newTerm.directionName})`
            : level === 'L3'
              ? `Équipe (${newTerm.teamName})`
              : 'cet espace (L4)';
      pushToast(`Terme « ${term} » ajouté au niveau ${levelLabel}.`, 'success');
    },
    [spaces, role, glossary, pushToast]
  );

  const handleAddPlatformGlossaryTerm = useCallback(
    (payload: PlatformGlossaryAddPayload) => {
      const sp = payload.spaceId
        ? spaces.find((s) => s.id === payload.spaceId)
        : undefined;
      const isPersonal = sp?.isPersonal ?? false;
      if (!canEditGlossaryLevel(role, payload.level, isPersonal)) {
        pushToast(
          `Vous n’avez pas l’habilitation requise pour créer un terme au niveau ${payload.level}.`,
          'warning'
        );
        return;
      }

      const resolvedTeam =
        payload.level === 'L4'
          ? (sp?.billingTeam ?? undefined)
          : payload.level === 'L3'
            ? payload.teamName
            : undefined;
      const resolvedDirection =
        payload.level === 'L2'
          ? payload.directionName
          : payload.level === 'L3' || payload.level === 'L4'
            ? (payload.directionName ?? getDirectionForTeam(resolvedTeam))
            : undefined;
      const scope: GlossaryScope =
        payload.level === 'L1'
          ? 'Organisation'
          : payload.level === 'L2'
            ? 'Direction'
            : payload.level === 'L3'
              ? 'Équipe'
              : 'Espace';

      const normalized = payload.term.trim().toLowerCase();
      const duplicate = glossary.some((t) => {
        if (
          t.term.trim().toLowerCase() !== normalized ||
          t.level !== payload.level
        ) {
          return false;
        }
        if (payload.level === 'L4') return t.spaceId === payload.spaceId;
        if (payload.level === 'L3') return t.teamName === resolvedTeam;
        if (payload.level === 'L2') return t.directionName === resolvedDirection;
        return true;
      });
      if (duplicate) {
        pushToast(
          `Le terme « ${payload.term} » existe déjà sur cette entité.`,
          'info'
        );
        return;
      }

      const newTerm: GlossaryTerm = {
        id: `gl-${Date.now()}`,
        term: payload.term.trim(),
        definition: payload.definition.trim(),
        scope,
        spaceId: payload.level === 'L4' ? payload.spaceId : undefined,
        teamName: resolvedTeam,
        directionName: resolvedDirection,
        level: payload.level,
        updatedAt: 'À l’instant',
      };
      setGlossary((prev) => [newTerm, ...prev]);

      const entityLabel =
        payload.level === 'L1'
          ? 'Entreprise (L1)'
          : payload.level === 'L2'
            ? `Direction · ${resolvedDirection}`
            : payload.level === 'L3'
              ? `Équipe · ${resolvedTeam}`
              : `Espace · ${sp?.name ?? 'Espace'}`;
      pushToast(`Terme « ${newTerm.term} » ajouté (${entityLabel}).`, 'success');
    },
    [spaces, role, glossary, pushToast]
  );

  const handleUpdateGlossaryTerm = useCallback(
    (termId: string, updates: { term: string; definition: string }) => {
      const existing = glossary.find((t) => t.id === termId);
      if (!existing) return;
      const termSpace = existing.spaceId
        ? spaces.find((s) => s.id === existing.spaceId)
        : undefined;
      if (!canEditGlossaryLevel(role, existing.level, termSpace?.isPersonal ?? false)) {
        pushToast(
          `Vous n’avez pas l’habilitation pour modifier un terme de niveau ${existing.level}.`,
          'warning'
        );
        return;
      }
      setGlossary((prev) =>
        prev.map((t) =>
          t.id === termId
            ? {
                ...t,
                term: updates.term.trim(),
                definition: updates.definition.trim(),
                updatedAt: 'À l’instant',
              }
            : t
        )
      );
      pushToast(`Terme « ${updates.term.trim()} » mis à jour.`, 'success');
    },
    [glossary, spaces, role, pushToast]
  );

  const handlePromoteGlossaryTerm = useCallback(
    (term: GlossaryTerm, space?: Space) => {
      const target = getGlossaryPromotionTarget(term, space);
      if (!target) return;

      if (isTermPresentAtTarget(term.term, target, glossary)) {
        pushToast(
          `« ${term.term} » est déjà présent au niveau supérieur (${target.targetLevel}).`,
          'info'
        );
        return;
      }

      const canPromoteDirectly = canEditGlossaryLevel(role, target.targetLevel);

      if (canPromoteDirectly) {
        const promotedTerm: GlossaryTerm = {
          id: `gl-${target.targetLevel.toLowerCase()}-${Date.now()}`,
          term: term.term,
          definition: term.definition,
          scope: target.targetScope,
          teamName: target.targetTeamName,
          directionName: target.targetDirectionName,
          level: target.targetLevel,
          updatedAt: 'À l’instant',
        };
        setGlossary((prev) => [promotedTerm, ...prev]);

        // Also resolve any pending promotion request for the same term & target
        setPromotionQueue((prev) =>
          prev.map((req) =>
            req.status === 'En attente' &&
            req.term.trim().toLowerCase() === term.term.trim().toLowerCase() &&
            req.targetLevel === target.targetLevel &&
            req.targetScopeLabel === target.targetLabel
              ? { ...req, status: 'Promu' }
              : req
          )
        );

        if (target.targetLevel === 'L3') {
          setCompletedStepsByRole((prev) => ({
            ...prev,
            "Responsable d'Équipe": Array.from(
              new Set([...prev["Responsable d'Équipe"], 'lead-glossary'])
            ),
          }));
        }

        pushToast(
          `« ${term.term} » promu directement vers ${target.targetLevel} (${target.targetLabel}).`,
          'success'
        );
        return;
      }

      // User does not have write permission on target level -> create promotion request
      if (isPromotionPendingForTarget(term.term, target, promotionQueue)) {
        pushToast(
          `Une demande de promotion vers ${target.targetLevel} est déjà en attente pour ce terme.`,
          'info'
        );
        return;
      }

      const sourceScopeLabel =
        term.level === 'L4'
          ? (space?.name ?? 'Espace')
          : term.level === 'L3'
            ? (term.teamName ?? 'Équipe')
            : (term.directionName ?? 'Direction');

      const req: GlossaryPromotionRequest = {
        id: `promo-${Date.now()}`,
        term: term.term,
        definition: term.definition,
        sourceLevel: term.level,
        targetLevel: target.targetLevel,
        sourceScopeLabel,
        targetScopeLabel: target.targetLabel,
        sourceSpaceName: sourceScopeLabel,
        sourceTeamName: target.targetLabel,
        targetTeamName: target.targetTeamName,
        targetDirectionName: target.targetDirectionName,
        proposedBy: CURRENT_USER.name,
        proposedAt: 'À l’instant',
        status: 'En attente',
      };
      setPromotionQueue((prev) => [req, ...prev]);
      pushToast(
        `Demande de promotion de « ${term.term} » vers ${target.targetLevel} (${target.targetLabel}) transmise.`,
        'success'
      );
    },
    [glossary, promotionQueue, role, pushToast]
  );

  const handleDecidePromotion = useCallback(
    (requestId: string, decision: 'Promu' | 'Refusé') => {
      const req = promotionQueue.find((r) => r.id === requestId);
      if (!req) return;
      if (!canEditGlossaryLevel(role, req.targetLevel)) {
        pushToast(
          `Arbitrage réservé aux profils habilités sur le niveau ${req.targetLevel}.`,
          'warning'
        );
        return;
      }

      setPromotionQueue((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: decision } : r))
      );

      if (decision === 'Promu') {
        const targetScope: GlossaryScope =
          req.targetLevel === 'L1'
            ? 'Organisation'
            : req.targetLevel === 'L2'
              ? 'Direction'
              : 'Équipe';
        const targetObj = {
          targetLevel: req.targetLevel,
          targetScope,
          targetLabel: req.targetScopeLabel,
          targetTeamName: req.targetTeamName ?? (req.targetLevel === 'L3' ? req.sourceTeamName : undefined),
          targetDirectionName: req.targetDirectionName ?? (req.targetLevel === 'L2' ? req.targetScopeLabel : undefined),
        };
        if (!isTermPresentAtTarget(req.term, targetObj, glossary)) {
          setGlossary((prev) => [
            {
              id: `gl-${req.targetLevel.toLowerCase()}-${Date.now()}`,
              term: req.term,
              definition: req.definition,
              scope: targetScope,
              teamName: targetObj.targetTeamName,
              directionName: targetObj.targetDirectionName,
              level: req.targetLevel,
              updatedAt: 'À l’instant',
            },
            ...prev,
          ]);
        }
        if (req.targetLevel === 'L3') {
          setCompletedStepsByRole((prev) => ({
            ...prev,
            "Responsable d'Équipe": Array.from(
              new Set([...prev["Responsable d'Équipe"], 'lead-glossary'])
            ),
          }));
        }
      }

      pushToast(
        decision === 'Promu'
          ? `Terme « ${req.term} » promu au niveau ${req.targetLevel} (${req.targetScopeLabel}).`
          : `Demande de promotion refusée pour « ${req.term} ».`,
        decision === 'Promu' ? 'success' : 'info'
      );
    },
    [promotionQueue, glossary, role, pushToast]
  );

  // Space Settings Update
  const handleUpdateSpace = useCallback(
    (spaceId: string, updates: { name: string; billingTeam: string | null }) => {
      setSpaces((prev) =>
        prev.map((sp) =>
          sp.id === spaceId
            ? { ...sp, name: updates.name, billingTeam: updates.billingTeam }
            : sp
        )
      );
      pushToast('Paramètres de l’espace enregistrés.', 'success');
    },
    [pushToast]
  );

  // Admin Settings Update (Live updates Assistant capability pill & Cockpit prerequisite)
  const handleUpdatePlatformSettings = useCallback(
    (updates: Partial<PlatformSettings>) => {
      setPlatformSettings((prev) => ({ ...prev, ...updates }));
      if (updates.toolCallingEnabled !== undefined) {
        pushToast(
          updates.toolCallingEnabled
            ? 'Tool Calling activé — indicateur Assistant mis à jour.'
            : 'Tool Calling désactivé — indicateur Assistant mis à jour.',
          'info'
        );
      }
      if (updates.embeddingsConfigured !== undefined) {
        pushToast(
          updates.embeddingsConfigured
            ? 'Indexation documentaire activée sur tous les espaces.'
            : 'Indexation documentaire désactivée (mode dialogue direct).',
          updates.embeddingsConfigured ? 'success' : 'warning'
        );
      }
    },
    [pushToast]
  );

  const handleToggleGlobalPack = useCallback(
    (packId: string) => {
      setPacks((prev) =>
        prev.map((p) =>
          p.id === packId ? { ...p, globallyEnabled: !p.globallyEnabled } : p
        )
      );
      pushToast('Registre global des packs mis à jour.', 'info');
    },
    [pushToast]
  );

  const handleCreatePack = useCallback((pack: Pack) => {
    setPacks((prev) => [pack, ...prev]);
  }, []);

  // Process Catalog & Versioned Studio Handlers
  const activeRunsCountByProcess = useMemo(() => {
    const counts: Record<string, number> = {};
    processExecutions.forEach((ex) => {
      if (ex.status === 'En cours' || ex.status === 'En attente') {
        counts[ex.processId] = (counts[ex.processId] ?? 0) + 1;
      }
    });
    return counts;
  }, [processExecutions]);

  const handleCreateNewProcessDefinition = useCallback((): StudioProcessDefinition => {
    const now = formatNowDateTime();
    const draftCount = processDefinitions.filter(
      (d) => d.publishedVersion === null
    ).length;
    const created: StudioProcessDefinition = {
      id: `proc-draft-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `Nouveau processus ${draftCount + 1}`,
      category: 'Opérations',
      description: 'Processus en cours de conception (brouillon).',
      updatedAt: now,
      updatedBy: CURRENT_USER.name,
      publishedVersion: null,
      publishedSnapshot: null,
      draftNodes: [],
      draftEdges: [],
      hasUnpublishedChanges: true,
    };
    setProcessDefinitions((prev) => [created, ...prev]);
    setStudioSelectedProcessId(created.id);
    return created;
  }, [processDefinitions]);

  const handleSaveProcessDraft = useCallback(
    (
      processId: string,
      payload: {
        name: string;
        description: string;
        nodes: WorkflowNode[];
        edges: WorkflowEdge[];
      }
    ) => {
      const now = formatNowDateTime();
      setProcessDefinitions((prev) =>
        prev.map((def) =>
          def.id === processId
            ? {
                ...def,
                name: payload.name,
                description: payload.description,
                draftNodes: structuredClone(payload.nodes),
                draftEdges: structuredClone(payload.edges),
                updatedAt: now,
                updatedBy: CURRENT_USER.name,
                hasUnpublishedChanges: true,
              }
            : def
        )
      );
    },
    []
  );

  const handlePublishStudioProcess = useCallback(
    (
      processId: string,
      payload: {
        name: string;
        description: string;
        nodes: WorkflowNode[];
        edges: WorkflowEdge[];
      }
    ): number => {
      const now = formatNowDateTime();
      const target = processDefinitions.find((d) => d.id === processId);
      const nextVersion = (target?.publishedVersion ?? 0) + 1;

      // Update definition snapshot ONLY — existing running/completed executions remain frozen on their original version
      setProcessDefinitions((prev) =>
        prev.map((def) =>
          def.id === processId
            ? {
                ...def,
                name: payload.name,
                description: payload.description,
                publishedVersion: nextVersion,
                publishedSnapshot: {
                  version: nextVersion,
                  publishedAt: now,
                  publishedBy: CURRENT_USER.name,
                  nodes: structuredClone(payload.nodes),
                  edges: structuredClone(payload.edges),
                },
                draftNodes: structuredClone(payload.nodes),
                draftEdges: structuredClone(payload.edges),
                updatedAt: now,
                updatedBy: CURRENT_USER.name,
                hasUnpublishedChanges: false,
              }
            : def
        )
      );
      if (route.mode !== 'space' || route.section !== 'processes') {
        setHasUnreadProcessStateChange(true);
      }
      return nextVersion;
    },
    [processDefinitions, route]
  );

  const handleToggleDisableProcess = useCallback(
    (processId: string, disabled: boolean) => {
      const target = processDefinitions.find((d) => d.id === processId);
      if (!target) return;
      const now = formatNowDateTime();

      setProcessDefinitions((prev) =>
        prev.map((def) =>
          def.id === processId
            ? {
                ...def,
                disabled,
                disabledAt: disabled ? now : undefined,
                disabledBy: disabled ? CURRENT_USER.name : undefined,
                updatedAt: now,
                updatedBy: CURRENT_USER.name,
              }
            : def
        )
      );

      if (route.mode !== 'space' || route.section !== 'processes') {
        setHasUnreadProcessStateChange(true);
      }

      pushToast(
        disabled
          ? `Processus « ${target.name} » désactivé. Les exécutions déjà en cours restent actives.`
          : `Processus « ${target.name} » réactivé.`,
        disabled ? 'warning' : 'success'
      );
    },
    [processDefinitions, route, pushToast]
  );

  const handleLaunchCatalogProcess = useCallback(
    (
      processId: string,
      launchPayload?: ProcessLaunchPayload
    ): ProcessExecutionInstance | null => {
      if (!activeSpace) return null;
      const def = processDefinitions.find((d) => d.id === processId);
      if (!def || def.publishedVersion === null) {
        pushToast(
          'Impossible de lancer un brouillon : publiez d’abord ce processus dans le Studio.',
          'warning'
        );
        return null;
      }
      if (def.disabled) {
        pushToast(
          'Ce processus est désactivé. Réactivez-le dans le Studio de Processus pour le relancer.',
          'warning'
        );
        return null;
      }
      const created = createExecutionFromPublishedProcess(
        def,
        activeSpace.id,
        CURRENT_USER.name,
        launchPayload
      );
      setProcessExecutions((prev) => [created, ...prev]);
      pushToast(
        `Processus « ${def.name} » (v${created.version}) démarré.`,
        'success'
      );
      return created;
    },
    [activeSpace, processDefinitions, pushToast]
  );

  const handleApproveWaitingStep = useCallback(
    (executionId: string, nodeId: string) => {
      const now = formatNowDateTime();
      const timeLabel = now.split(' ')[1] ?? '09:30';
      setProcessExecutions((prev) =>
        prev.map((ex) => {
          if (ex.id !== executionId) return ex;
          const step = ex.stepDetails[nodeId];
          if (!step || step.status !== 'waiting') return ex;

          const mainNodes = ex.snapshotNodes.filter((n) => !n.id.includes('err'));
          const idx = mainNodes.findIndex((n) => n.id === nodeId);
          const nextNode = idx >= 0 ? mainNodes[idx + 1] : undefined;

          const nextDetails = {
            ...ex.stepDetails,
            [nodeId]: {
              ...step,
              status: 'completed' as const,
              endedAt: now,
              duration: 'Validé',
              outputSummary: `Validation approuvée par ${CURRENT_USER.name}.`,
              logs: [
                ...step.logs,
                {
                  time: timeLabel,
                  level: 'success' as const,
                  message: `Validation humaine confirmée par ${CURRENT_USER.name}.`,
                },
              ],
            },
          };

          if (nextNode) {
            const nextPrev = nextDetails[nextNode.id];
            nextDetails[nextNode.id] = {
              ...(nextPrev ?? {
                actor: nextNode.kind,
                summary: nextNode.summary,
                logs: [],
              }),
              status: 'running',
              startedAt: now,
              duration: 'En cours…',
              summary: `Exécution démarrée suite à la validation de l’étape précédente.`,
              logs: [
                ...(nextPrev?.logs ?? []),
                {
                  time: timeLabel,
                  level: 'info',
                  message: `Démarrage automatique de « ${nextNode.title} ».`,
                },
              ],
            };
          }

          const newCompletedCount = Object.values(nextDetails).filter(
            (d) => d.status === 'completed'
          ).length;

          return {
            ...ex,
            status: nextNode ? 'En cours' : 'Terminé',
            endedAt: nextNode ? null : now,
            currentStepId: nextNode ? nextNode.id : nodeId,
            currentStepLabel: nextNode
              ? `Étape ${idx + 2}/${mainNodes.length} · ${nextNode.title}`
              : `Terminé · ${mainNodes.length}/${mainNodes.length} étapes`,
            completedStepsCount: Math.min(ex.totalStepsCount, newCompletedCount),
            stepDetails: nextDetails,
          };
        })
      );
      pushToast('Étape validée — le processus poursuit son exécution.', 'success');
    },
    [pushToast]
  );

  const handleRetryFailedStep = useCallback(
    (executionId: string, nodeId: string) => {
      const now = formatNowDateTime();
      const timeLabel = now.split(' ')[1] ?? '09:30';
      setProcessExecutions((prev) =>
        prev.map((ex) => {
          if (ex.id !== executionId) return ex;
          const step = ex.stepDetails[nodeId];
          if (!step || step.status !== 'error') return ex;

          const node = ex.snapshotNodes.find((n) => n.id === nodeId);
          return {
            ...ex,
            status: 'En cours',
            endedAt: null,
            currentStepId: nodeId,
            currentStepLabel: node
              ? `Reprise en cours · ${node.title}`
              : ex.currentStepLabel,
            stepDetails: {
              ...ex.stepDetails,
              [nodeId]: {
                ...step,
                status: 'running',
                startedAt: now,
                endedAt: undefined,
                duration: 'En cours…',
                errorMessage: undefined,
                summary: `Nouvelle tentative en cours déclenchée par ${CURRENT_USER.name}.`,
                logs: [
                  ...step.logs,
                  {
                    time: timeLabel,
                    level: 'info',
                    message: `Relance manuelle de l’étape par ${CURRENT_USER.name}.`,
                  },
                ],
              },
            },
          };
        })
      );
      pushToast('Étape relancée — le processus repasse dans « En cours ».', 'info');
    },
    [pushToast]
  );

  const handleCancelProcess = useCallback(
    (executionId: string) => {
      const now = formatNowDateTime();
      const timeLabel = now.split(' ')[1] ?? '09:30';
      const target = processExecutions.find((ex) => ex.id === executionId);
      if (!target) return;

      setProcessExecutions((prev) =>
        prev.map((ex) => {
          if (ex.id !== executionId) return ex;
          const nextDetails = { ...ex.stepDetails };
          let cancelledStepTitle = 'Exécution interrompue';

          Object.keys(nextDetails).forEach((nodeId) => {
            const detail = nextDetails[nodeId];
            if (!detail) return;
            if (detail.status === 'running' || detail.status === 'waiting') {
              const matchedNode = ex.snapshotNodes.find((n) => n.id === nodeId);
              if (matchedNode) {
                cancelledStepTitle = matchedNode.title;
              }
              nextDetails[nodeId] = {
                ...detail,
                status: 'cancelled',
                endedAt: now,
                duration: 'Annulée',
                summary: `Étape interrompue suite à l’annulation manuelle par ${CURRENT_USER.name}.`,
                logs: [
                  ...detail.logs,
                  {
                    time: timeLabel,
                    level: 'warning',
                    message: `Processus annulé manuellement par ${CURRENT_USER.name} (confirmation ANNULER).`,
                  },
                ],
              };
            }
          });

          return {
            ...ex,
            status: 'Annulé',
            endedAt: now,
            currentStepLabel: `Annulé · ${cancelledStepTitle}`,
            stepDetails: nextDetails,
          };
        })
      );

      if (route.mode !== 'space' || route.section !== 'processes') {
        setHasUnreadProcessStateChange(true);
      }

      pushToast(
        `Processus « ${target.instanceTitle || target.processName} » annulé et déplacé dans Terminés → Annulés.`,
        'warning'
      );
    },
    [processExecutions, route, pushToast]
  );

  const handleUpdateExecutionMetadata = useCallback(
    (executionId: string, payload: ProcessLaunchPayload) => {
      const target = processExecutions.find((ex) => ex.id === executionId);
      if (!target) return;
      if (target.status === 'Terminé' || target.status === 'Annulé') {
        pushToast(
          'Impossible de modifier les informations d’une instance terminée ou annulée.',
          'warning'
        );
        return;
      }

      setProcessExecutions((prev) =>
        prev.map((ex) => {
          if (ex.id !== executionId) return ex;
          return {
            ...ex,
            instanceTitle: payload.instanceTitle?.trim() || undefined,
            contextLabel: payload.context.trim() || undefined,
            ticketUrl: payload.ticketUrl?.trim() || undefined,
            documentationUrl: payload.documentationUrl?.trim() || undefined,
            targetEndDate: payload.targetEndDate.trim() || undefined,
            stepMilestones:
              payload.stepMilestones.length > 0
                ? payload.stepMilestones
                : undefined,
          };
        })
      );

      pushToast(
        'Informations de l’instance mises à jour avec succès.',
        'success'
      );
    },
    [processExecutions, pushToast]
  );

  const handleEditProcessInStudio = useCallback(
    (processId: string) => {
      if (route.mode !== 'space') return;
      setStudioSelectedProcessId(processId);
      setStudioViewMode('editor');
      setRoute({
        mode: 'space',
        spaceId: route.spaceId,
        section: 'process-studio',
      });
    },
    [route]
  );

  // Compute scoped data for active Space
  const activeSpaceAgents = useMemo(() => {
    if (!activeSpace) return [];
    return INITIAL_AGENTS.filter((a) =>
      activeSpace.activePackIds.includes(a.packId)
    );
  }, [activeSpace]);

  const activeSpaceProcesses = useMemo(() => {
    if (!activeSpace) return [];
    return INITIAL_PROCESSES.filter((p) =>
      activeSpace.activePackIds.includes(p.packId)
    );
  }, [activeSpace]);

  const activeSpaceThreads = useMemo(() => {
    if (!activeSpace) return [];
    return threads.filter((t) => t.spaceId === activeSpace.id);
  }, [activeSpace, threads]);

  const activeSpaceGlossary = useMemo(() => {
    if (!activeSpace) return [];
    const spaceDir = getDirectionForTeam(activeSpace.billingTeam);
    return glossary.filter((t) => {
      if (t.scope === 'Organisation') return true;
      if (t.scope === 'Direction') {
        return !activeSpace.isPersonal && (!t.directionName || t.directionName === spaceDir);
      }
      if (t.scope === 'Équipe') {
        return (
          !activeSpace.isPersonal &&
          !!activeSpace.billingTeam &&
          t.teamName === activeSpace.billingTeam
        );
      }
      return t.spaceId === activeSpace.id;
    });
  }, [activeSpace, glossary]);

  const renderMainContent = () => {
    if (route.mode === 'platform') {
      switch (route.section) {
        case 'cockpit':
          return (
            <CockpitView
              role={role}
              spaces={spaces}
              reviews={reviews}
              runs={runs}
              platformSettings={platformSettings}
              dismissedOnboardingByRole={dismissedOnboardingByRole}
              completedStepsByRole={completedStepsByRole}
              onDismissOnboarding={(r) =>
                setDismissedOnboardingByRole((prev) => ({ ...prev, [r]: true }))
              }
              onToggleStep={(r, stepId) =>
                setCompletedStepsByRole((prev) => {
                  const list = prev[r] ?? [];
                  return {
                    ...prev,
                    [r]: list.includes(stepId)
                      ? list.filter((id) => id !== stepId)
                      : [...list, stepId],
                  };
                })
              }
              onNavigateSpace={handleEnterSpace}
              onNavigatePlatform={handleNavigatePlatform}
              onCopyRequest={handleCopyRequest}
            />
          );
        case 'organization':
          return (
            <OrganizationView
              teams={INITIAL_ORG_TEAMS}
              spaces={spaces}
              onOpenSpace={(spaceId) => handleEnterSpace(spaceId)}
              onNotify={pushToast}
            />
          );
        case 'glossary':
          return (
            <PlatformGlossaryView
              role={role}
              spaces={spaces}
              glossary={glossary}
              promotionQueue={promotionQueue}
              onAddTerm={handleAddPlatformGlossaryTerm}
              onUpdateTerm={handleUpdateGlossaryTerm}
              onPromoteTerm={handlePromoteGlossaryTerm}
              onDecidePromotion={handleDecidePromotion}
            />
          );
        case 'finops':
          return <FinOpsView teams={INITIAL_ORG_TEAMS} spaces={spaces} />;
        case 'admin':
          return (
            <AdminView
              settings={platformSettings}
              packs={packs}
              spaces={spaces}
              onUpdateSettings={handleUpdatePlatformSettings}
              onToggleGlobalPack={handleToggleGlobalPack}
              onToggleSpacePack={handleTogglePack}
              onCreatePack={handleCreatePack}
              onMarkMcpTested={() =>
                setCompletedStepsByRole((prev) => ({
                  ...prev,
                  'Administrateur de plateforme': Array.from(
                    new Set([
                      ...prev['Administrateur de plateforme'],
                      'admin-mcp',
                    ])
                  ),
                }))
              }
              onNotify={pushToast}
            />
          );
        case 'help':
          return (
            <HelpPlatformView
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
              onToggleHelpDrawer={() => setHelpDrawerOpen((prev) => !prev)}
            />
          );
      }
    }

    if (!activeSpace) return null;

    switch (route.section) {
      case 'assistant':
        return (
          <AssistantView
            space={activeSpace}
            role={role}
            platformSettings={platformSettings}
            activeAgents={activeSpaceAgents}
            activeProcesses={activeSpaceProcesses}
            spaceGlossary={activeSpaceGlossary}
            threads={activeSpaceThreads}
            activeThreadId={activeThreadId}
            draft={assistantDraft}
            historyOpen={historyDrawerOpen}
            onToggleHistory={() => setHistoryDrawerOpen((prev) => !prev)}
            onSelectThread={(threadId) => setActiveThreadId(threadId)}
            onDeleteThread={handleDeleteThread}
            onNewConversation={handleNewConversation}
            onDraftChange={setAssistantDraft}
            onSendMessage={handleSendMessage}
            onNavigateSpaceSection={handleNavigateSpaceSection}
            onNavigatePlatform={handleNavigatePlatform}
            onContinueInProcess={(processId, contextText) => {
              const proc = INITIAL_PROCESSES.find((p) => p.id === processId);
              if (proc) {
                handleLaunchProcess(activeSpace, proc, contextText);
                setProcessesInitialTab('active');
                setRoute({
                  mode: 'space',
                  spaceId: activeSpace.id,
                  section: 'processes',
                });
              }
            }}
            onCopyRequest={handleCopyRequest}
            onNotify={pushToast}
          />
        );
      case 'packs':
        return (
          <PacksView
            space={activeSpace}
            role={role}
            packs={packs}
            agents={INITIAL_AGENTS}
            processes={INITIAL_PROCESSES}
            onTogglePack={handleTogglePack}
            onNavigateSpaceSection={handleNavigateSpaceSection}
            onCopyRequest={handleCopyRequest}
          />
        );
      case 'agents':
        return (
          <AgentsView
            space={activeSpace}
            role={role}
            packs={packs}
            agents={INITIAL_AGENTS}
            onUseInAssistant={(agent) =>
              handleUseAgentInAssistant(activeSpace.id, agent)
            }
            onNavigateSpaceSection={handleNavigateSpaceSection}
            onCopyRequest={handleCopyRequest}
          />
        );
      case 'processes':
        return (
          <ProcessesView
            space={activeSpace}
            definitions={processDefinitions}
            executions={processExecutions}
            initialTab={processesInitialTab}
            onLaunchProcess={handleLaunchCatalogProcess}
            onEditInStudio={handleEditProcessInStudio}
            onOpenStudio={() => handleNavigateSpaceSection('process-studio')}
            onApproveWaitingStep={handleApproveWaitingStep}
            onRetryFailedStep={handleRetryFailedStep}
            onCancelProcess={handleCancelProcess}
            onUpdateExecutionMetadata={handleUpdateExecutionMetadata}
          />
        );
      case 'process-studio':
        return (
          <WorkflowStudioView
            spaceName={activeSpace.name}
            definitions={processDefinitions}
            selectedProcessId={studioSelectedProcessId}
            viewMode={studioViewMode}
            activeRunsCountByProcess={activeRunsCountByProcess}
            onChangeViewMode={setStudioViewMode}
            onSelectProcess={setStudioSelectedProcessId}
            onCreateNewProcess={handleCreateNewProcessDefinition}
            onSaveDraft={handleSaveProcessDraft}
            onPublishProcess={handlePublishStudioProcess}
            onToggleDisableProcess={handleToggleDisableProcess}
            onNotify={pushToast}
          />
        );
      case 'sources':
        return (
          <SourcesView
            space={activeSpace}
            role={role}
            packs={packs}
            onToggleSource={handleToggleSource}
            onSyncSource={handleSyncSource}
            onRenewReferent={handleRenewSourceReferent}
            onAttachSource={handleAttachSource}
            onUpdateSource={handleUpdateSource}
            onNavigateSpaceSection={handleNavigateSpaceSection}
            onCopyRequest={handleCopyRequest}
            onNotify={pushToast}
          />
        );
      case 'reviews':
        return (
          <ReviewsView
            space={activeSpace}
            role={role}
            reviews={reviews}
            onDecideReview={handleDecideReview}
          />
        );
      case 'deliverables':
        return (
          <DeliverablesView space={activeSpace} deliverables={deliverables} />
        );
      case 'glossary':
        return (
          <GlossaryView
            space={activeSpace}
            role={role}
            terms={glossary}
            promotionQueue={promotionQueue}
            onAddTerm={handleAddGlossaryTerm}
            onUpdateTerm={handleUpdateGlossaryTerm}
            onPromoteTerm={handlePromoteGlossaryTerm}
            onOpenPlatformGlossary={() => handleNavigatePlatform('glossary')}
          />
        );
      case 'settings':
        return (
          <SettingsView
            space={activeSpace}
            role={role}
            onUpdateSpace={handleUpdateSpace}
          />
        );
    }
  };

  return (
    <div
      className="h-screen w-screen overflow-hidden flex flex-col"
      style={{
        backgroundColor: 'var(--color-surface-bg)',
        color: 'var(--color-foreground)',
      }}
    >
      {/* Fixed Top Header Bar (h-14) */}
      <TopBar
        route={route}
        activeSpace={activeSpace}
        helpOpen={helpDrawerOpen}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onToggleHelp={() => setHelpDrawerOpen((prev) => !prev)}
        onOpenSearch={() => setCommandPaletteOpen(true)}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
        onGoPlatformHome={() => handleNavigatePlatform('cockpit')}
        onSelectSpaceSection={handleNavigateSpaceSection}
      />

      {/* Main Workspace Frame */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Single Contextual 240px Left Sidebar (Alternative A) */}
        <Sidebar
          route={route}
          role={role}
          spaces={spaces}
          activeSpace={activeSpace}
          pendingReviewsBySpace={pendingReviewsBySpace}
          pendingProcessesCount={pendingProcessesCount}
          hasUnreadProcessStateChange={hasUnreadProcessStateChange}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileMenuOpen}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onNavigatePlatform={handleNavigatePlatform}
          onEnterSpace={handleEnterSpace}
          onSwitchSpace={handleSwitchSpace}
          onNavigateSpaceSection={handleNavigateSpaceSection}
          onOpenNewSpace={() => setNewSpaceModalOpen(true)}
          onChangeRole={handleChangeRole}
        />

        {/* Primary Viewport — all views manage their sticky header and scrollable body */}
        <main className="flex-1 min-w-0 h-full overflow-hidden">
          {renderMainContent()}
        </main>

        {/* Optional Right-Side Contextual Help Drawer (300px) */}
        <HelpDrawer
          open={helpDrawerOpen}
          route={route}
          onClose={() => setHelpDrawerOpen(false)}
          onOpenFullHelp={() => {
            setHelpDrawerOpen(false);
            handleNavigatePlatform('help');
          }}
        />
      </div>

      {/* Interactive Command Palette (⌘K) */}
      <CommandPalette
        open={commandPaletteOpen}
        role={role}
        spaces={spaces}
        agents={INITIAL_AGENTS}
        processes={INITIAL_PROCESSES}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigatePlatform={handleNavigatePlatform}
        onNavigateSpace={handleEnterSpace}
        onUseAgentInSpace={handleUseAgentInAssistant}
      />

      {/* Minimalist 2-Field New Space Modal */}
      <NewSpaceModal
        open={newSpaceModalOpen}
        onClose={() => setNewSpaceModalOpen(false)}
        onCreate={handleCreateSpace}
      />

      {/* Toast Notifications */}
      <OrciaToastContainer
        toasts={toasts.map((t) => ({
          id: t.id,
          message: t.message,
          tone: t.tone ?? 'info',
        }))}
        onDismiss={dismissToast}
        dismissLabel="Fermer la notification"
        autoDismissMs={null}
      />
    </div>
  );
}

export default App;
