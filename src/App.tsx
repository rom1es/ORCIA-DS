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
  GlossaryPromotionRequest,
  GlossaryTerm,
  Pack,
  PlatformSection,
  PlatformSettings,
  ProcessDef,
  ProcessRun,
  ReviewGate,
  Space,
  SpaceSection,
  ToastItem,
  UserRole,
} from './types';
import {
  createDefaultSources,
  CURRENT_USER,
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
} from './data/mockData';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { HelpDrawer } from './components/HelpDrawer';
import { CommandPalette } from './components/CommandPalette';
import { NewSpaceModal } from './components/NewSpaceModal';
import { ToastContainer } from './components/Toast';
import { CockpitView } from './components/views/CockpitView';
import { AssistantView } from './components/views/AssistantView';
import { PacksView } from './components/views/PacksView';
import { AgentsView } from './components/views/AgentsView';
import {
  ProcessesView,
  ProcessesViewTab,
} from './components/views/ProcessesView';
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

export function App() {
  // Core Navigation & Role State
  const [route, setRoute] = useState<AppRoute>({
    mode: 'platform',
    section: 'cockpit',
  });
  const [role, setRole] = useState<UserRole>("Responsable d'Équipe");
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
    useState<ProcessesViewTab>('studio');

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

  // Navigation Handlers
  const handleNavigatePlatform = useCallback((section: PlatformSection) => {
    setRoute({ mode: 'platform', section });
  }, []);

  const handleEnterSpace = useCallback(
    (spaceId: string, section: SpaceSection = 'assistant') => {
      setAssistantDraft('');
      const spaceThreads = threads.filter((t) => t.spaceId === spaceId);
      setActiveThreadId(spaceThreads[0]?.id ?? null);
      setProcessesInitialTab(section === 'processes' ? 'studio' : 'studio');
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
      setProcessesInitialTab('studio');
      setRoute({ mode: 'space', spaceId: targetSpaceId, section: currentSection });
    },
    [route, threads]
  );

  const handleNavigateSpaceSection = useCallback(
    (section: SpaceSection) => {
      if (route.mode !== 'space') return;
      if (section === 'processes') {
        setProcessesInitialTab('studio');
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
      }
      pushToast(
        decision === 'Approuvée'
          ? 'Revue approuvée et enregistrée.'
          : 'Demande de corrections transmise.',
        decision === 'Approuvée' ? 'success' : 'info'
      );
    },
    [reviews, pushToast]
  );

  // Glossary Handlers
  const handleAddGlossaryTerm = useCallback(
    (spaceId: string, term: string, definition: string) => {
      const sp = spaces.find((s) => s.id === spaceId);
      const newTerm: GlossaryTerm = {
        id: `gl-${Date.now()}`,
        term,
        definition,
        scope: 'Espace',
        spaceId,
        teamName: sp?.billingTeam ?? undefined,
        level: 'L4',
        updatedAt: 'À l’instant',
      };
      setGlossary((prev) => [newTerm, ...prev]);
      pushToast(`Terme « ${term} » ajouté au glossaire de l’espace.`, 'success');
    },
    [spaces, pushToast]
  );

  const handlePromoteGlossaryTerm = useCallback(
    (term: GlossaryTerm, space: Space) => {
      if (space.isPersonal || !space.billingTeam) return;
      const alreadyQueued = promotionQueue.some(
        (p) => p.term === term.term && p.status === 'En attente'
      );
      if (alreadyQueued) {
        pushToast('Ce terme est déjà dans la file de promotion L4 → L3.', 'info');
        return;
      }
      const req: GlossaryPromotionRequest = {
        id: `promo-${Date.now()}`,
        term: term.term,
        definition: term.definition,
        sourceSpaceName: space.name,
        sourceTeamName: space.billingTeam,
        proposedBy: CURRENT_USER.name,
        proposedAt: 'À l’instant',
        status: 'En attente',
      };
      setPromotionQueue((prev) => [req, ...prev]);
      pushToast(
        `« ${term.term} » soumis à la file de promotion (Mon Organisation).`,
        'success'
      );
    },
    [promotionQueue, pushToast]
  );

  const handleDecidePromotion = useCallback(
    (requestId: string, decision: 'Promu L3' | 'Refusé') => {
      const req = promotionQueue.find((r) => r.id === requestId);
      setPromotionQueue((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: decision } : r))
      );
      if (req && decision === 'Promu L3') {
        setGlossary((prev) => [
          {
            id: `gl-l3-${Date.now()}`,
            term: req.term,
            definition: req.definition,
            scope: 'Équipe',
            teamName: req.sourceTeamName,
            level: 'L3',
            updatedAt: 'À l’instant',
          },
          ...prev,
        ]);
        setCompletedStepsByRole((prev) => ({
          ...prev,
          "Responsable d'Équipe": Array.from(
            new Set([...prev["Responsable d'Équipe"], 'lead-glossary'])
          ),
        }));
      }
      pushToast(
        decision === 'Promu L3'
          ? `Terme « ${req?.term} » promu au niveau L3 (${req?.sourceTeamName}).`
          : `Proposition refusée pour « ${req?.term} ».`,
        decision === 'Promu L3' ? 'success' : 'info'
      );
    },
    [promotionQueue, pushToast]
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
    return glossary.filter((t) => {
      if (t.scope === 'Organisation') return true;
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
              role={role}
              teams={INITIAL_ORG_TEAMS}
              spaces={spaces}
              glossary={glossary}
              promotionQueue={promotionQueue}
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
              onUpdateSettings={handleUpdatePlatformSettings}
              onToggleGlobalPack={handleToggleGlobalPack}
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
            onNewConversation={handleNewConversation}
            onDraftChange={setAssistantDraft}
            onSendMessage={handleSendMessage}
            onNavigateSpaceSection={handleNavigateSpaceSection}
            onNavigatePlatform={handleNavigatePlatform}
            onContinueInProcess={(processId, contextText) => {
              const proc = INITIAL_PROCESSES.find((p) => p.id === processId);
              if (proc) {
                handleLaunchProcess(activeSpace, proc, contextText);
                setProcessesInitialTab('runs');
                setRoute({
                  mode: 'space',
                  spaceId: activeSpace.id,
                  section: 'processes',
                });
              }
            }}
            onCopyRequest={handleCopyRequest}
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
            role={role}
            packs={packs}
            processes={INITIAL_PROCESSES}
            runs={runs}
            initialTab={processesInitialTab}
            onLaunchProcess={(proc) => handleLaunchProcess(activeSpace, proc)}
            onNavigateSpaceSection={handleNavigateSpaceSection}
            onCopyRequest={handleCopyRequest}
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
            onNavigateSpaceSection={handleNavigateSpaceSection}
            onCopyRequest={handleCopyRequest}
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
            terms={glossary}
            onAddTerm={handleAddGlossaryTerm}
            onPromoteTerm={handlePromoteGlossaryTerm}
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

  const isFullHeightSpaceCanvas =
    route.mode === 'space' &&
    (route.section === 'assistant' || route.section === 'processes');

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

        {/* Primary Viewport */}
        <main
          className={`flex-1 min-w-0 h-full ${
            isFullHeightSpaceCanvas ? 'overflow-hidden' : 'overflow-y-auto'
          }`}
        >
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
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
