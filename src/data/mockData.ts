import {
  Agent,
  AppRoute,
  BuiltinPackRuntime,
  ChatThread,
  Deliverable,
  FederatedResource,
  GlossaryLevel,
  GlossaryPromotionRequest,
  GlossaryScope,
  GlossaryTerm,
  OrgTeam,
  OrgUnit,
  Pack,
  PlatformAccount,
  PlatformSettings,
  ProcessDef,
  ProcessRun,
  ReviewGate,
  SecOpsException,
  SourceNature,
  SourceType,
  Space,
  UserRole,
} from '../types';

export const BILLING_TEAMS = [
  'Équipe Produit Alpha',
  'BU Ingénierie',
  'RH — BU France',
] as const;

export const CURRENT_USER = {
  name: 'Camille Laurent',
  initials: 'CL',
  email: 'camille.laurent@groupe-horizon.fr',
};

export const INITIAL_PLATFORM_SETTINGS: PlatformSettings = {
  activeModelName: 'Gemini 2.5 Pro',
  toolCallingEnabled: true,
  embeddingsConfigured: false,
};

export const BUILTIN_PACK_RUNTIMES: BuiltinPackRuntime[] = [
  {
    id: 'rt-mathml',
    tier: 'TIER_1_REACT',
    runtimeId: 'orcia.builtin.mathml',
    scopes: 'read',
  },
  {
    id: 'rt-mermaid',
    tier: 'TIER_2_WEBVIEW',
    runtimeId: 'orcia.builtin.mermaid',
    scopes: 'read',
  },
];

export const FEDERATED_RESOURCES: FederatedResource[] = [
  {
    id: 'fed-1',
    name: 'Schémas Mermaid & Diagrammes d’architecture',
    kind: 'Compétence',
    packName: 'Pack SDLC',
    scope: 'Espaces actifs',
    status: 'Actif',
  },
  {
    id: 'fed-2',
    name: 'Connecteur GitLab Entreprise (AST & Diff)',
    kind: 'Connecteur',
    packName: 'Pack SDLC',
    scope: 'Organisation',
    status: 'Actif',
  },
  {
    id: 'fed-3',
    name: 'Gabarit PRD & User Stories INVEST / Gherkin',
    kind: 'Modèle',
    packName: 'Pack Documentation',
    scope: 'Espaces actifs',
    status: 'Actif',
  },
  {
    id: 'fed-4',
    name: 'Grille d’audit AIPD / RGPD & RBAC',
    kind: 'Modèle',
    packName: 'Pack Conformité & Audit',
    scope: 'Organisation',
    status: 'Disponible',
  },
];

export const INITIAL_PACKS: Pack[] = [
  {
    id: 'pack-sdlc',
    name: 'Pack SDLC',
    category: 'Ingénierie logicielle',
    description:
      'Accélère la conception technique, la revue d’architecture et l’analyse des pull requests en reliant votre dépôt Git et votre suivi Jira.',
    requiredSources: ['Dépôt Git', 'Jira'],
    sourceDescriptions: [
      'Lecture/écriture gouvernée des Features, Epics et User Stories Jira',
      'Lecture de l’arbre d’impact du code et réception des événements PR/MR',
    ],
    origin: 'Système',
    priority: 1,
    connectorMode: 'Connecteurs requis',
    agentIds: ['agent-architecte-api', 'agent-reviseur-code'],
    processIds: ['proc-revue-archi', 'proc-analyse-pr'],
    version: '2.4.0',
    globallyEnabled: true,
  },
  {
    id: 'pack-documentation',
    name: 'Pack Documentation',
    category: 'Produit & Connaissance',
    description:
      'Structure vos spécifications fonctionnelles, maintient la base documentaire alignée avec le code et synthétise les notes de version.',
    requiredSources: ['Confluence', 'Dépôt Git'],
    sourceDescriptions: [
      'Consultation du socle documentaire et publication gouvernée des guides validés',
      'Synchronisation des notes de version avec le dépôt applicatif',
    ],
    origin: 'Système',
    priority: 2,
    connectorMode: 'Connecteur optionnel libre',
    agentIds: ['agent-redacteur-spec', 'agent-synthetiseur-doc'],
    processIds: ['proc-spec-fonctionnelle', 'proc-maj-doc'],
    version: '2.0.0',
    globallyEnabled: true,
  },
  {
    id: 'pack-conformite',
    name: 'Pack Conformité & Audit',
    category: 'Risques & Gouvernance',
    description:
      'Prépare les contrôles RGPD, vérifie les habilitations IAM et produit des dossiers de preuves traçables avant mise en production.',
    requiredSources: ['Confluence', 'Jira'],
    sourceDescriptions: [
      'Revue du registre des traitements et dossiers AIPD sur Confluence',
      'Suivi des actions correctives et revues IAM dans Jira',
    ],
    origin: 'Organisation',
    priority: 3,
    connectorMode: 'Connecteurs requis',
    agentIds: ['agent-auditeur-rgpd', 'agent-analyste-risques'],
    processIds: ['proc-controle-rgpd', 'proc-revue-iam'],
    version: '1.3.0',
    globallyEnabled: true,
  },
];

export const INITIAL_AGENTS: Agent[] = [
  {
    id: 'agent-architecte-api',
    slug: 'architecte-api',
    name: 'Architecte API & Contrats',
    packId: 'pack-sdlc',
    roleTitle: 'Conception OpenAPI & résilience',
    description:
      'Vérifie la cohérence des contrats REST/GraphQL, détecte les ruptures de compatibilité ascendante et propose des ADR structurés.',
    capabilities: ['Analyse OpenAPI', 'Rédaction ADR', 'Contrôle rétrocompatibilité'],
    suggestedPrompt: 'Analyse la proposition de contrat /v2/factures et identifie les risques de rupture.',
  },
  {
    id: 'agent-reviseur-code',
    slug: 'reviseur-code',
    name: 'Réviseur Sécurité & Qualité',
    packId: 'pack-sdlc',
    roleTitle: 'Revue statique & dette technique',
    description:
      'Inspecte les diff Git, signale les failles OWASP courantes et vérifie le respect des conventions d’équipe.',
    capabilities: ['Revue de diff', 'Détection OWASP', 'Plan de tests'],
    suggestedPrompt: 'Passe en revue les derniers changements sur le module d’authentification.',
  },
  {
    id: 'agent-redacteur-spec',
    slug: 'redacteur-spec',
    name: 'Rédacteur Spécifications',
    packId: 'pack-documentation',
    roleTitle: 'Cadrage produit & critères d’acceptation',
    description:
      'Transforme des notes d’atelier en spécifications fonctionnelles prêtes pour le développement, ancrées dans le glossaire de l’espace.',
    capabilities: ['User stories', 'Critères Gherkin', 'Alignement glossaire'],
    suggestedPrompt: 'Rédige la spécification du parcours de réinitialisation MFA pour le Portail Client.',
  },
  {
    id: 'agent-synthetiseur-doc',
    slug: 'synthetiseur-doc',
    name: 'Synthétiseur Documentaire',
    packId: 'pack-documentation',
    roleTitle: 'Consolidation Confluence & notes de version',
    description:
      'Identifie les pages obsolètes par rapport aux livraisons récentes et prépare des synthèses prêtes à publier.',
    capabilities: ['Notes de version', 'Détection d’écarts', 'Résumé exécutif'],
    suggestedPrompt: 'Prépare la note de version interne pour la livraison 3.8.',
  },
  {
    id: 'agent-auditeur-rgpd',
    slug: 'auditeur-rgpd',
    name: 'Auditeur Conformité RGPD',
    packId: 'pack-conformite',
    roleTitle: 'Minimisation des données & AIPD',
    description:
      'Évalue les traitements de données personnelles, vérifie les durées de conservation et signale les écarts réglementaires.',
    capabilities: ['Revue registre', 'Contrôle rétention', 'Checklist AIPD'],
    suggestedPrompt: 'Vérifie la conformité des journaux d’accès exportés vers l’entrepôt analytique.',
  },
  {
    id: 'agent-analyste-risques',
    slug: 'analyste-risques',
    name: 'Analyste Risques & IAM',
    packId: 'pack-conformite',
    roleTitle: 'Moindre privilège & revue des accès',
    description:
      'Audite les matrices de rôles, repère les cumuls de privilèges sensibles et prépare les dossiers de validation.',
    capabilities: ['Revue RBAC', 'Matrice de risques', 'Rapport d’audit'],
    suggestedPrompt: 'Contrôle la matrice des habilitations administrateur sur le trimestre en cours.',
  },
];

export const INITIAL_PROCESSES: ProcessDef[] = [
  {
    id: 'proc-revue-archi',
    name: "Revue d'architecture technique",
    packId: 'pack-sdlc',
    description:
      'Analyse un dossier d’architecture, croise les standards d’équipe et prépare un avis argumenté avec jalon de validation humaine.',
    estimatedDuration: '3 min',
    requiresHumanGate: true,
    outputType: 'Compte-rendu ADR',
  },
  {
    id: 'proc-analyse-pr',
    name: 'Analyse de pull request critique',
    packId: 'pack-sdlc',
    description:
      'Évalue l’impact sécurité, performance et couverture de tests sur une branche cible avant fusion.',
    estimatedDuration: '2 min',
    requiresHumanGate: false,
    outputType: 'Rapport de revue',
  },
  {
    id: 'proc-spec-fonctionnelle',
    name: 'Rédaction de spécification fonctionnelle',
    packId: 'pack-documentation',
    description:
      'Produit un document structuré avec cas nominaux, cas limites et critères d’acceptation alignés sur le glossaire.',
    estimatedDuration: '4 min',
    requiresHumanGate: true,
    outputType: 'Spécification produit',
  },
  {
    id: 'proc-maj-doc',
    name: 'Mise à jour base documentaire',
    packId: 'pack-documentation',
    description:
      'Compare les commits récents aux pages Confluence liées et propose les mises à jour ciblées.',
    estimatedDuration: '2 min',
    requiresHumanGate: false,
    outputType: 'Diff documentaire',
  },
  {
    id: 'proc-controle-rgpd',
    name: 'Contrôle de conformité RGPD',
    packId: 'pack-conformite',
    description:
      'Vérifie la licéité, les durées de rétention et les mesures de chiffrement pour un nouveau traitement.',
    estimatedDuration: '5 min',
    requiresHumanGate: true,
    outputType: 'Dossier AIPD',
  },
  {
    id: 'proc-revue-iam',
    name: 'Revue des accès IAM',
    packId: 'pack-conformite',
    description:
      'Contrôle les comptes à privilèges élevés et génère une liste de révocations recommandées.',
    estimatedDuration: '3 min',
    requiresHumanGate: true,
    outputType: 'Rapport d’habilitations',
  },
];

export function createDefaultSources(
  connectedTypes: SourceType[],
  spaceSlug: string,
  options?: { pausedGit?: boolean }
): Space['sources'] {
  const all: {
    type: SourceType;
    nature: SourceNature;
    label: string;
    connector: string;
    target: string;
    targetRef: string;
    syncMode: 'Sonde 24h' | 'Temps réel' | 'Webhook' | 'Manuel';
    docs: number;
    supportsGitNexus?: boolean;
  }[] = [
    {
      type: 'Dépôt Git',
      nature: 'Code & Contrats',
      label: `https://gitlab.interne/${spaceSlug}`,
      connector: 'GitLab Entreprise',
      target: `gitlab.interne/${spaceSlug}`,
      targetRef: 'main',
      syncMode: 'Sonde 24h',
      docs: 418,
      supportsGitNexus: true,
    },
    {
      type: 'Jira',
      nature: 'Backlog & Tickets',
      label: `Jira Cloud · ${spaceSlug.toUpperCase().slice(0, 6)}`,
      connector: 'Jira Cloud',
      target: `Projet ${spaceSlug.toUpperCase().slice(0, 6)}`,
      targetRef: 'Board Sprint',
      syncMode: 'Webhook',
      docs: 192,
    },
    {
      type: 'Confluence',
      nature: 'Connaissances',
      label: `Confluence Interne · ${spaceSlug}`,
      connector: 'Confluence',
      target: `Espace Doc · ${spaceSlug}`,
      targetRef: 'v-courante',
      syncMode: 'Sonde 24h',
      docs: 86,
    },
    {
      type: 'SharePoint',
      nature: 'Connaissances',
      label: `SharePoint Gouvernance`,
      connector: 'SharePoint',
      target: `/sites/${spaceSlug}/documents`,
      targetRef: 'Bibliothèque',
      syncMode: 'Sonde 24h',
      docs: 54,
    },
    {
      type: 'Schéma SQL',
      nature: 'Schémas SQL',
      label: `PostgreSQL · ${spaceSlug}`,
      connector: 'Introspection SQL',
      target: `pg://db.interne/${spaceSlug.replace(/-/g, '_')}`,
      targetRef: 'public',
      syncMode: 'Manuel',
      docs: 34,
    },
  ];

  return all.map((item, idx) => {
    const isConnected = connectedTypes.includes(item.type);
    const isPausedGit =
      Boolean(options?.pausedGit) && item.type === 'Dépôt Git' && isConnected;
    return {
      id: `src-${spaceSlug}-${idx}`,
      type: item.type,
      nature: item.nature,
      label: item.label,
      connector: isConnected ? item.connector : undefined,
      target: item.target,
      targetRef: isConnected ? item.targetRef : undefined,
      syncMode: item.syncMode,
      freshnessStatus: !isConnected
        ? 'Non connecté'
        : isPausedGit
          ? 'En pause'
          : 'À jour',
      freshnessDetail: !isConnected
        ? undefined
        : isPausedGit
          ? 'En pause — Renouvellement requis'
          : 'Empreinte vérifiée',
      referentStatus: isPausedGit ? 'renewal_required' : 'ok',
      gitNexusStatus: !item.supportsGitNexus
        ? 'N/A'
        : !isConnected
          ? 'N/A'
          : isPausedGit
            ? 'En pause'
            : 'Indexé',
      gitNexusDetail: !item.supportsGitNexus
        ? undefined
        : isPausedGit
          ? 'Jeton responsable à renouveler · Compte de service'
          : isConnected
            ? 'AST & Graphe synchronisés · Compte de service'
            : undefined,
      connected: isConnected,
      lastSync: isConnected
        ? isPausedGit
          ? '12/12/2026, 21:20'
          : 'Il y a 14 min'
        : undefined,
      documentsCount: isConnected ? item.docs : 0,
    };
  });
}

export const INITIAL_SPACES: Space[] = [
  {
    id: 'space-personal',
    name: 'Mon espace personnel',
    isPersonal: true,
    billingTeam: null,
    description: 'Espace individuel privé provisionné automatiquement pour vos brouillons et recherches.',
    activePackIds: ['pack-documentation'],
    sources: createDefaultSources(['Confluence'], 'personnel-claurent'),
    members: [
      {
        id: 'm-cl',
        name: 'Camille Laurent',
        initials: 'CL',
        role: 'Propriétaire',
        email: 'camille.laurent@groupe-horizon.fr',
      },
    ],
  },
  {
    id: 'space-portail-client',
    name: 'Portail Client',
    isPersonal: false,
    billingTeam: 'Équipe Produit Alpha',
    description: 'Parcours web clients B2B, facturation libre-service et gestion des comptes partenaires.',
    activePackIds: ['pack-sdlc', 'pack-documentation'],
    sources: createDefaultSources(['Dépôt Git', 'Confluence'], 'portail-client', {
      pausedGit: true,
    }),
    members: [
      {
        id: 'm-cl',
        name: 'Camille Laurent',
        initials: 'CL',
        role: "Responsable d'Équipe",
        email: 'camille.laurent@groupe-horizon.fr',
      },
      {
        id: 'm-tm',
        name: 'Thomas Mercier',
        initials: 'TM',
        role: 'Contributeur',
        email: 'thomas.mercier@groupe-horizon.fr',
      },
      {
        id: 'm-ib',
        name: 'Inès Benali',
        initials: 'IB',
        role: 'Contributeur',
        email: 'ines.benali@groupe-horizon.fr',
      },
      {
        id: 'm-ld',
        name: 'Lucas Delacroix',
        initials: 'LD',
        role: 'Contributeur',
        email: 'lucas.delacroix@groupe-horizon.fr',
      },
    ],
  },
  {
    id: 'space-socle-iam',
    name: 'Socle API & IAM',
    isPersonal: false,
    billingTeam: 'BU Ingénierie',
    description: 'Passerelle API transverse, fédération OIDC et gouvernance des identités applicatives.',
    activePackIds: ['pack-sdlc', 'pack-conformite'],
    sources: createDefaultSources(['Dépôt Git', 'Jira', 'Confluence'], 'socle-api-iam'),
    members: [
      {
        id: 'm-cl',
        name: 'Camille Laurent',
        initials: 'CL',
        role: "Responsable d'Équipe",
        email: 'camille.laurent@groupe-horizon.fr',
      },
      {
        id: 'm-nr',
        name: 'Nicolas Renaud',
        initials: 'NR',
        role: 'Contributeur',
        email: 'nicolas.renaud@groupe-horizon.fr',
      },
      {
        id: 'm-sg',
        name: 'Sofia Garnier',
        initials: 'SG',
        role: 'Contributeur',
        email: 'sofia.garnier@groupe-horizon.fr',
      },
    ],
  },
  {
    id: 'space-rh-france',
    name: 'RH — BU France',
    isPersonal: false,
    billingTeam: 'RH — BU France',
    description: 'Processus d’intégration collaborateurs, conformité sociale et base documentaire RH.',
    activePackIds: ['pack-conformite'],
    sources: createDefaultSources(['Confluence', 'SharePoint'], 'rh-bu-france'),
    members: [
      {
        id: 'm-cl',
        name: 'Camille Laurent',
        initials: 'CL',
        role: "Responsable d'Équipe",
        email: 'camille.laurent@groupe-horizon.fr',
      },
      {
        id: 'm-cm',
        name: 'Claire Moreau',
        initials: 'CM',
        role: 'Contributeur',
        email: 'claire.moreau@groupe-horizon.fr',
      },
    ],
  },
];

export const INITIAL_REVIEWS: ReviewGate[] = [
  {
    id: 'rev-1',
    spaceId: 'space-portail-client',
    spaceName: 'Portail Client',
    title: 'Validation ADR-042 : Pagination par curseur sur /v2/factures',
    processName: "Revue d'architecture technique",
    requestedBy: 'Thomas Mercier',
    requestedAt: 'Il y a 38 min',
    status: 'En attente',
    impactSummary: 'Modification de contrat API public · Rétrocompatibilité maintenue 6 mois sur /v1.',
    artifactTitle: 'ADR-042 — Pagination curseur facturation',
    excerpt:
      'L’analyse croisée du dépôt Git et des exigences de SLA recommande le passage à une pagination opaque par curseur signé afin de réduire la latence P95 de 640 ms à 110 ms sur les comptes grands volumes (> 50 000 factures).',
  },
  {
    id: 'rev-2',
    spaceId: 'space-socle-iam',
    spaceName: 'Socle API & IAM',
    title: 'Approbation revue trimestrielle des comptes à privilèges OIDC',
    processName: 'Revue des accès IAM',
    requestedBy: 'Sofia Garnier',
    requestedAt: 'Il y a 2 h',
    status: 'En attente',
    impactSummary: '3 jetons de service inactifs depuis > 90 jours proposés à la révocation.',
    artifactTitle: 'Rapport IAM — T4 2026',
    excerpt:
      'Trois clients confidentiels OIDC (svc-reporting-legacy, svc-sync-staging, svc-export-2024) n’ont émis aucun appel depuis 94 jours. La révocation immédiate n’affecte aucun flux de production identifié.',
  },
  {
    id: 'rev-3',
    spaceId: 'space-rh-france',
    spaceName: 'RH — BU France',
    title: 'Contrôle RGPD : Export anonymisé des enquêtes d’intégration',
    processName: 'Contrôle de conformité RGPD',
    requestedBy: 'Claire Moreau',
    requestedAt: 'Hier à 16:40',
    status: 'Approuvée',
    impactSummary: 'Seuil d’agrégation fixé à k ≥ 10 répondants · Aucune donnée nominative transmise.',
    artifactTitle: 'Dossier AIPD-RH-19',
    excerpt:
      'Les champs libres sont filtrés avant agrégation et la durée de conservation brute est bornée à 90 jours conformément au référentiel interne.',
    decidedBy: 'Camille Laurent',
  },
];

export const INITIAL_RUNS: ProcessRun[] = [
  {
    id: 'run-101',
    processId: 'proc-revue-archi',
    processName: "Revue d'architecture technique",
    spaceId: 'space-portail-client',
    spaceName: 'Portail Client',
    initiatedBy: 'Thomas Mercier',
    startedAt: 'Aujourd’hui · 09:32',
    timeframe: '24h',
    duration: '2 min 48 s',
    status: 'En attente de revue',
    summary: 'ADR-042 généré — jalon de validation humaine ouvert.',
  },
  {
    id: 'run-102',
    processId: 'proc-revue-iam',
    processName: 'Revue des accès IAM',
    spaceId: 'space-socle-iam',
    spaceName: 'Socle API & IAM',
    initiatedBy: 'Sofia Garnier',
    startedAt: 'Aujourd’hui · 08:15',
    timeframe: '24h',
    duration: '3 min 12 s',
    status: 'En attente de revue',
    summary: '3 comptes de service obsolètes identifiés pour révocation.',
  },
  {
    id: 'run-103',
    processId: 'proc-maj-doc',
    processName: 'Mise à jour base documentaire',
    spaceId: 'space-portail-client',
    spaceName: 'Portail Client',
    initiatedBy: 'Inès Benali',
    startedAt: 'Aujourd’hui · 07:50',
    timeframe: '24h',
    duration: '1 min 54 s',
    status: 'Terminé',
    summary: '4 pages Confluence synchronisées avec la release 3.8.',
  },
  {
    id: 'run-104',
    processId: 'proc-analyse-pr',
    processName: 'Analyse de pull request critique',
    spaceId: 'space-socle-iam',
    spaceName: 'Socle API & IAM',
    initiatedBy: 'Nicolas Renaud',
    startedAt: 'Il y a 3 jours',
    timeframe: '7j',
    duration: '1 min 39 s',
    status: 'Terminé',
    summary: 'PR #814 validée — aucune régression OWASP détectée.',
  },
  {
    id: 'run-105',
    processId: 'proc-controle-rgpd',
    processName: 'Contrôle de conformité RGPD',
    spaceId: 'space-rh-france',
    spaceName: 'RH — BU France',
    initiatedBy: 'Claire Moreau',
    startedAt: 'Il y a 5 jours',
    timeframe: '7j',
    duration: '4 min 42 s',
    status: 'Terminé',
    summary: 'Dossier AIPD-RH-19 validé sans réserve.',
  },
];

export const INITIAL_DELIVERABLES: Deliverable[] = [
  {
    id: 'del-1',
    spaceId: 'space-portail-client',
    title: 'ADR-042 — Pagination curseur sur /v2/factures',
    type: 'Compte-rendu ADR',
    sourceProcess: "Revue d'architecture technique",
    updatedAt: 'Aujourd’hui · 09:35',
    author: 'Thomas Mercier',
    status: 'En revue',
    summary: 'Proposition d’évolution du endpoint de facturation avec garantie de rétrocompatibilité.',
    contentPreview:
      'Contexte : Les exports mensuels des clients grands comptes provoquent des temps de réponse supérieurs à 600 ms avec la pagination par offset.\n\nDécision proposée : Introduire un paramètre cursor opaque encodé en base64url, indexé sur (created_at, invoice_id), tout en conservant /v1/factures déprécié jusqu’au T2 2027.\n\nImpacts : Zéro migration bloquante côté partenaires ; mise à jour du SDK client prévue au sprint 24.',
  },
  {
    id: 'del-2',
    spaceId: 'space-portail-client',
    title: 'Spécification — Réinitialisation MFA autonome',
    type: 'Spécification produit',
    sourceProcess: 'Rédaction de spécification fonctionnelle',
    updatedAt: 'Hier · 17:12',
    author: 'Inès Benali',
    status: 'Validé',
    summary: 'Parcours utilisateur sécurisé avec vérification d’identité et journalisation d’audit.',
    contentPreview:
      'Objectif : Réduire de 45 % les tickets de support liés à la perte du second facteur.\n\nRègles métier :\n1. Un lien temporaire valable 15 minutes est envoyé sur l’adresse vérifiée.\n2. Toute réinitialisation révoque immédiatement les sessions actives.\n3. Un événement audit.mfa.reset est émis vers le journal de sécurité.',
  },
  {
    id: 'del-3',
    spaceId: 'space-socle-iam',
    title: 'Rapport IAM — Revue trimestrielle des jetons OIDC',
    type: 'Rapport d’habilitations',
    sourceProcess: 'Revue des accès IAM',
    updatedAt: 'Aujourd’hui · 08:18',
    author: 'Sofia Garnier',
    status: 'En revue',
    summary: 'Inventaire complet des 28 clients applicatifs OIDC et recommandations de révocation.',
    contentPreview:
      'Synthèse : 25 clients actifs conformes à la politique de rotation 90 jours.\n\nAnomalies relevées : 3 comptes de service sans activité depuis plus de 90 jours (svc-reporting-legacy, svc-sync-staging, svc-export-2024).\n\nAction recommandée : Révocation immédiate après validation du Responsable d’Équipe.',
  },
  {
    id: 'del-4',
    spaceId: 'space-rh-france',
    title: 'Dossier AIPD-RH-19 — Enquêtes d’intégration',
    type: 'Dossier AIPD',
    sourceProcess: 'Contrôle de conformité RGPD',
    updatedAt: 'Il y a 5 jours',
    author: 'Claire Moreau',
    status: 'Validé',
    summary: 'Analyse d’impact relative à la protection des données pour le suivi d’onboarding.',
    contentPreview:
      'Traitement évalué : Questionnaire de satisfaction J+30 et J+90.\n\nGaranties vérifiées : Pseudonymisation à la collecte, seuil k-anonymat ≥ 10 pour les restitutions managers, purge automatique à 90 jours.',
  },
  {
    id: 'del-5',
    spaceId: 'space-personal',
    title: 'Synthèse — Comparatif des politiques de rétention',
    type: 'Note de synthèse',
    sourceProcess: 'Mise à jour base documentaire',
    updatedAt: 'Il y a 2 jours',
    author: 'Camille Laurent',
    status: 'Brouillon',
    summary: 'Notes personnelles préparatoires pour le comité d’architecture du mois prochain.',
    contentPreview:
      'Points clés à aborder :\n- Alignement des durées de rétention entre Portail Client et Socle IAM.\n- Clarification des responsabilités de purge automatisée par équipe.',
  },
];

export const INITIAL_GLOSSARY: GlossaryTerm[] = [
  {
    id: 'gl-1',
    term: 'Jalon humain (Human Gate)',
    definition:
      'Point d’arrêt obligatoire dans un processus agentique requérant l’approbation explicite d’un collaborateur habilité avant exécution d’une action à impact.',
    scope: 'Organisation',
    level: 'L1',
    updatedAt: '12 nov. 2026',
  },
  {
    id: 'gl-2',
    term: 'Compte Partenaire B2B',
    definition:
      'Entité cliente disposant d’un contrat cadre multi-utilisateurs avec facturation consolidée et délégation d’administration sur le Portail Client.',
    scope: 'Direction',
    directionName: 'Direction Produit & Ingénierie',
    level: 'L2',
    updatedAt: '19 nov. 2026',
  },
  {
    id: 'gl-3',
    term: 'SLA Facturation P95',
    definition:
      'Temps de réponse au 95e centile inférieur ou égal à 250 ms sur l’ensemble des appels de consultation de factures en production.',
    scope: 'Équipe',
    directionName: 'Direction Produit & Ingénierie',
    teamName: 'Équipe Produit Alpha',
    level: 'L3',
    updatedAt: '21 nov. 2026',
  },
  {
    id: 'gl-4',
    term: 'Curseur opaque signé',
    definition:
      'Jeton de pagination chiffré et horodaté utilisé par l’API /v2/factures afin d’empêcher toute altération des paramètres de parcours.',
    scope: 'Espace',
    spaceId: 'space-portail-client',
    directionName: 'Direction Produit & Ingénierie',
    teamName: 'Équipe Produit Alpha',
    level: 'L4',
    updatedAt: 'Aujourd’hui',
  },
  {
    id: 'gl-5',
    term: 'Client confidentiel OIDC',
    definition:
      'Application serveur authentifiée auprès du Socle IAM au moyen d’une clé privée ou d’un certificat mTLS à rotation trimestrielle.',
    scope: 'Équipe',
    directionName: 'Direction Produit & Ingénierie',
    teamName: 'BU Ingénierie',
    level: 'L3',
    updatedAt: '15 nov. 2026',
  },
  {
    id: 'gl-6',
    term: 'Seuil k-anonymat RH',
    definition:
      'Nombre minimal de 10 répondants requis avant toute restitution agrégée d’une enquête interne collaborateur.',
    scope: 'Espace',
    spaceId: 'space-rh-france',
    directionName: 'Direction Ressources Humaines',
    teamName: 'RH — BU France',
    level: 'L4',
    updatedAt: '18 nov. 2026',
  },
  {
    id: 'gl-7',
    term: 'Note ADR de travail',
    definition:
      'Format abrégé personnel utilisé pour préparer les options techniques avant soumission en revue d’équipe.',
    scope: 'Espace',
    spaceId: 'space-personal',
    level: 'L4',
    updatedAt: 'Il y a 3 jours',
  },
];

export const INITIAL_PROMOTION_QUEUE: GlossaryPromotionRequest[] = [
  {
    id: 'promo-1',
    term: 'Curseur opaque signé',
    definition:
      'Jeton de pagination chiffré et horodaté utilisé par l’API /v2/factures afin d’empêcher toute altération des paramètres de parcours.',
    sourceLevel: 'L4',
    targetLevel: 'L3',
    sourceScopeLabel: 'Portail Client',
    targetScopeLabel: 'Équipe Produit Alpha',
    sourceSpaceName: 'Portail Client',
    sourceTeamName: 'Équipe Produit Alpha',
    targetTeamName: 'Équipe Produit Alpha',
    targetDirectionName: 'Direction Produit & Ingénierie',
    proposedBy: 'Thomas Mercier',
    proposedAt: 'Aujourd’hui · 09:45',
    status: 'En attente',
  },
  {
    id: 'promo-2',
    term: 'Seuil k-anonymat RH',
    definition:
      'Nombre minimal de 10 répondants requis avant toute restitution agrégée d’une enquête interne collaborateur.',
    sourceLevel: 'L4',
    targetLevel: 'L3',
    sourceScopeLabel: 'RH — BU France',
    targetScopeLabel: 'RH — BU France',
    sourceSpaceName: 'RH — BU France',
    sourceTeamName: 'RH — BU France',
    targetTeamName: 'RH — BU France',
    targetDirectionName: 'Direction Ressources Humaines',
    proposedBy: 'Claire Moreau',
    proposedAt: 'Hier · 15:10',
    status: 'En attente',
  },
];

export const INITIAL_THREADS: ChatThread[] = [
  {
    id: 'th-pc-1',
    spaceId: 'space-portail-client',
    title: 'Impact pagination /v2/factures sur le SDK',
    updatedAt: 'Aujourd’hui · 09:20',
    messages: [
      {
        id: 'msg-1',
        sender: 'user',
        content:
          '@architecte-api Quels sont les impacts principaux du passage à un curseur opaque signé pour nos Comptes Partenaires B2B ?',
        timestamp: '09:18',
        agentSlug: 'architecte-api',
      },
      {
        id: 'msg-2',
        sender: 'assistant',
        agentSlug: 'architecte-api',
        timestamp: '09:19',
        thinkingSeconds: 2,
        content:
          'Le passage au curseur opaque signé sur `/v2/factures` répond directement à votre objectif de SLA Facturation P95 sans imposer de migration immédiate aux partenaires existants.\n\nPoints d’attention identifiés :\n1. **Compatibilité ascendante** : conserver `/v1/factures` en mode déprécié pendant 6 mois avec en-tête `Sunset`.\n2. **Expiration des curseurs** : prévoir une durée de validité de 24 h et un code d’erreur explicite `410 Gone` si le curseur expire.\n3. **SDK client** : exposer un itérateur asynchrone pour masquer la gestion du jeton aux intégrateurs.\n\nSouhaitez-vous formaliser ces arbitrages dans une revue d’architecture complète ?',
        citations: [
          {
            type: 'source',
            label: 'gitlab.interne/portail-client · openapi/factures-v2.yaml',
            detail: 'Contrat API v2 — section paramètres de pagination et codes retour.',
          },
          {
            type: 'source',
            label: 'Confluence · Guide SLA & Performance Portail Client',
            detail: 'Objectif P95 ≤ 250 ms sur les appels de lecture critiques.',
          },
          {
            type: 'glossary',
            label: 'Curseur opaque signé (Espace)',
            detail: 'Jeton de pagination chiffré et horodaté utilisé par l’API /v2/factures.',
          },
        ],
      },
    ],
  },
  {
    id: 'th-pc-2',
    spaceId: 'space-portail-client',
    title: 'Note de version interne 3.8',
    updatedAt: 'Hier · 16:05',
    messages: [
      {
        id: 'msg-3',
        sender: 'user',
        content: 'Résume les évolutions majeures livrées dans la version 3.8 pour les équipes support.',
        timestamp: '16:04',
      },
      {
        id: 'msg-4',
        sender: 'assistant',
        timestamp: '16:05',
        thinkingSeconds: 1,
        content:
          'Voici la synthèse prête pour l’équipe support (version 3.8) :\n- **Réinitialisation MFA autonome** : les utilisateurs peuvent désormais régénérer leur second facteur sans ouvrir de ticket.\n- **Export CSV multi-entités** : téléchargement consolidé disponible pour les administrateurs de Comptes Partenaires B2B.\n- **Correctif d’affichage PDF** : les avoirs négatifs affichent désormais la devise correctement alignée.',
        citations: [
          {
            type: 'source',
            label: 'Confluence · Release Notes 3.8',
            detail: 'Journal des changements validés pour la mise en production.',
          },
          {
            type: 'glossary',
            label: 'Compte Partenaire B2B (Organisation)',
            detail: 'Entité cliente disposant d’un contrat cadre multi-utilisateurs.',
          },
        ],
      },
    ],
  },
  {
    id: 'th-iam-1',
    spaceId: 'space-socle-iam',
    title: 'Politique de rotation des clients OIDC',
    updatedAt: 'Aujourd’hui · 08:05',
    messages: [
      {
        id: 'msg-5',
        sender: 'user',
        content: '@analyste-risques Quels comptes OIDC dépassent le seuil d’inactivité de 90 jours ?',
        timestamp: '08:04',
        agentSlug: 'analyste-risques',
      },
      {
        id: 'msg-6',
        sender: 'assistant',
        agentSlug: 'analyste-risques',
        timestamp: '08:05',
        thinkingSeconds: 2,
        content:
          'Trois clients confidentiels OIDC dépassent la fenêtre de 90 jours sans émission de jeton :\n- `svc-reporting-legacy` (inactif depuis 112 jours)\n- `svc-sync-staging` (inactif depuis 98 jours)\n- `svc-export-2024` (inactif depuis 94 jours)\n\nUn jalon de validation humaine a été préparé dans **Revues** avant exécution de la révocation.',
        citations: [
          {
            type: 'source',
            label: 'Jira · IAM-412 Audit trimestriel T4',
            detail: 'Liste de contrôle des comptes techniques applicatifs.',
          },
          {
            type: 'glossary',
            label: 'Client confidentiel OIDC (Équipe)',
            detail: 'Application serveur authentifiée par clé privée ou certificat mTLS.',
          },
        ],
      },
    ],
  },
  {
    id: 'th-pers-1',
    spaceId: 'space-personal',
    title: 'Préparation comité architecture décembre',
    updatedAt: 'Il y a 2 jours',
    messages: [
      {
        id: 'msg-7',
        sender: 'user',
        content: 'Aide-moi à structurer un ordre du jour de 45 minutes pour le comité d’architecture.',
        timestamp: '14:10',
      },
      {
        id: 'msg-8',
        sender: 'assistant',
        timestamp: '14:11',
        thinkingSeconds: 1,
        content:
          'Proposition d’ordre du jour (45 min) :\n1. **00–10 min** : Retour sur la latence `/v2/factures` et arbitrage ADR-042.\n2. **10–25 min** : Harmonisation des durées de rétention entre Portail Client et Socle IAM.\n3. **25–35 min** : Revue des packs activés par équipe et besoins en connecteurs.\n4. **35–45 min** : Décisions, responsables et échéances T1.',
      },
    ],
  },
];

export const INITIAL_ORG_TEAMS: OrgTeam[] = [
  {
    id: 'team-alpha',
    name: 'Équipe Produit Alpha',
    lead: 'Camille Laurent',
    membersCount: 11,
    spacesCount: 1,
    monthlyBudgetEur: 2400,
    monthlySpendEur: 1640,
  },
  {
    id: 'team-ing',
    name: 'BU Ingénierie',
    lead: 'Nicolas Renaud',
    membersCount: 18,
    spacesCount: 1,
    monthlyBudgetEur: 3600,
    monthlySpendEur: 2890,
  },
  {
    id: 'team-rh',
    name: 'RH — BU France',
    lead: 'Claire Moreau',
    membersCount: 7,
    spacesCount: 1,
    monthlyBudgetEur: 1200,
    monthlySpendEur: 615,
  },
];

export const INITIAL_ORG_UNITS: OrgUnit[] = [
  {
    id: 'unit-horizon',
    name: 'Groupe Horizon',
    slug: 'horizon',
    kind: 'Direction / BU',
    parentId: null,
    membersCount: 36,
    spacesCount: 0,
    finopsActive: true,
  },
  {
    id: 'unit-tech',
    name: 'Direction Produit & Ingénierie',
    slug: 'dir-produit-ing',
    kind: 'Pôle / Sous-BU',
    parentId: 'unit-horizon',
    leadName: 'Nicolas Renaud',
    leadEmail: 'nicolas.renaud@groupe-horizon.fr',
    membersCount: 29,
    spacesCount: 0,
    finopsActive: true,
  },
  {
    id: 'unit-alpha',
    name: 'Équipe Produit Alpha',
    slug: 'produit-alpha',
    kind: 'ÉQUIPE',
    parentId: 'unit-tech',
    leadName: 'Camille Laurent',
    leadEmail: 'camille.laurent@groupe-horizon.fr',
    membersCount: 11,
    spacesCount: 1,
    finopsActive: true,
    billingTeamName: 'Équipe Produit Alpha',
  },
  {
    id: 'unit-ing',
    name: 'BU Ingénierie',
    slug: 'bu-ingenierie',
    kind: 'ÉQUIPE',
    parentId: 'unit-tech',
    leadName: 'Nicolas Renaud',
    leadEmail: 'nicolas.renaud@groupe-horizon.fr',
    membersCount: 18,
    spacesCount: 1,
    finopsActive: true,
    billingTeamName: 'BU Ingénierie',
  },
  {
    id: 'unit-rh-dir',
    name: 'Direction Ressources Humaines',
    slug: 'dir-rh',
    kind: 'Pôle / Sous-BU',
    parentId: 'unit-horizon',
    leadName: 'Claire Moreau',
    leadEmail: 'claire.moreau@groupe-horizon.fr',
    membersCount: 7,
    spacesCount: 0,
    finopsActive: true,
  },
  {
    id: 'unit-rh-france',
    name: 'RH — BU France',
    slug: 'rh-france',
    kind: 'ÉQUIPE',
    parentId: 'unit-rh-dir',
    leadName: 'Claire Moreau',
    leadEmail: 'claire.moreau@groupe-horizon.fr',
    membersCount: 7,
    spacesCount: 1,
    finopsActive: true,
    billingTeamName: 'RH — BU France',
  },
];

export const INITIAL_PLATFORM_ACCOUNTS: PlatformAccount[] = [
  {
    id: 'acc-cl',
    name: 'Camille Laurent',
    email: 'camille.laurent@groupe-horizon.fr',
    status: 'Actif',
    roles: ['Administrateur Plateforme', 'Responsable Sécurité (SecOps)'],
    attachmentLabel: 'Équipe dirigée : Équipe Produit Alpha',
  },
  {
    id: 'acc-nr',
    name: 'Nicolas Renaud',
    email: 'nicolas.renaud@groupe-horizon.fr',
    status: 'Actif',
    roles: ['Responsable de Direction (BU)'],
    attachmentLabel: 'Direction (BU) : Direction Produit & Ingénierie',
  },
  {
    id: 'acc-cm',
    name: 'Claire Moreau',
    email: 'claire.moreau@groupe-horizon.fr',
    status: 'Actif',
    roles: ["Responsable d'Équipe"],
    attachmentLabel: 'Équipe dirigée : RH — BU France',
  },
  {
    id: 'acc-tm',
    name: 'Thomas Mercier',
    email: 'thomas.mercier@groupe-horizon.fr',
    status: 'Actif',
    roles: ['Contributeur'],
    attachmentLabel: 'Équipe : Équipe Produit Alpha',
  },
  {
    id: 'acc-sg',
    name: 'Sofia Garnier',
    email: 'sofia.garnier@groupe-horizon.fr',
    status: 'Actif',
    roles: ['Contributeur'],
    attachmentLabel: 'Équipe : BU Ingénierie',
  },
];

export const INITIAL_SECOPS_EXCEPTIONS: SecOpsException[] = [
  {
    id: 'sec-1',
    scopeName: 'RH — BU France',
    ruleType: 'Isolation de périmètre',
    summary: 'Cloisonnement strict des dossiers collaborateurs et interdiction d’indexation inter-espaces.',
    owner: 'Camille Laurent',
    expiresAt: 'Permanent',
  },
  {
    id: 'sec-2',
    scopeName: 'Socle API & IAM',
    ruleType: 'Restriction d’action',
    summary: 'Double validation SecOps exigée avant toute révocation de jeton OIDC de production.',
    owner: 'Camille Laurent',
    expiresAt: '30/06/2027',
  },
  {
    id: 'sec-3',
    scopeName: 'Portail Client',
    ruleType: 'Dérogation ciblée',
    summary: 'Accès lecture AST GitNexus étendu au dépôt partenaire openapi-contracts.',
    owner: 'Nicolas Renaud',
    expiresAt: '31/03/2027',
  },
  {
    id: 'sec-4',
    scopeName: 'Mon espace personnel',
    ruleType: 'Isolation de périmètre',
    summary: 'Exclusion automatique des consolidations FinOps et des promotions L4 → L3.',
    owner: 'Système ORCIA',
    expiresAt: 'Permanent',
  },
];

export const PLATFORM_ROLES_MATRIX = [
  {
    role: 'Administrateur Plateforme',
    scope: 'Plateforme entière',
    permissions: 'Comptes, authentification SSO, modèles IA, connecteurs MCP, registre global des packs',
  },
  {
    role: 'Responsable Sécurité (SecOps)',
    scope: 'Transverse',
    permissions: 'Exceptions d’isolation de périmètre, audit des accès, dérogations ciblées',
  },
  {
    role: 'Responsable de Direction (BU)',
    scope: 'Direction / Sous-BU',
    permissions: 'Pilotage structure, budgets FinOps de direction, validation glossaire L2/L3',
  },
  {
    role: "Responsable d'Équipe",
    scope: 'Équipe & Espaces',
    permissions: 'Activation des packs, connexion des sources, arbitrage des revues et promotions L4 → L3',
  },
  {
    role: 'Référent Glossaire',
    scope: 'Équipe / Direction',
    permissions: 'Validation et curation terminologique du référentiel métier',
  },
  {
    role: 'Contributeur',
    scope: 'Espaces membres',
    permissions: 'Mon Assistant, lancement de processus publiés, consultation livrables et propositions glossaire',
  },
  {
    role: 'Observateur / Auditeur',
    scope: 'Lecture seule',
    permissions: 'Consultation des journaux d’exécution, livrables validés et métriques FinOps',
  },
];

export function canManageSpace(role: UserRole, space: Space): boolean {
  if (space.isPersonal) return true;
  return role === 'Administrateur de plateforme' || role === "Responsable d'Équipe";
}

export interface GlossaryPromotionTarget {
  targetLevel: GlossaryLevel;
  targetScope: GlossaryScope;
  targetLabel: string;
  targetTeamName?: string;
  targetDirectionName?: string;
}

export function getDirectionForTeam(teamName?: string | null): string | undefined {
  if (!teamName) return undefined;
  const teamUnit = INITIAL_ORG_UNITS.find(
    (u) => u.billingTeamName === teamName || u.name === teamName
  );
  if (!teamUnit || !teamUnit.parentId) return undefined;
  return INITIAL_ORG_UNITS.find((u) => u.id === teamUnit.parentId)?.name;
}

export function canEditGlossaryLevel(
  role: UserRole,
  level: GlossaryLevel,
  isPersonalSpace = false
): boolean {
  if (level === 'L4') return true;
  if (isPersonalSpace) return false;
  if (level === 'L3') {
    return (
      role === 'Administrateur de plateforme' ||
      role === "Responsable d'Équipe"
    );
  }
  // L2 (Direction / Pôle) and L1 (Entreprise Global) require platform/org admin rights
  return role === 'Administrateur de plateforme';
}

export function getGlossaryPromotionTarget(
  term: GlossaryTerm,
  space?: Space
): GlossaryPromotionTarget | null {
  if (term.level === 'L1') return null;

  if (term.level === 'L4') {
    if (space?.isPersonal) return null;
    const team = term.teamName ?? space?.billingTeam ?? undefined;
    if (!team) return null;
    const dir = term.directionName ?? getDirectionForTeam(team);
    return {
      targetLevel: 'L3',
      targetScope: 'Équipe',
      targetLabel: team,
      targetTeamName: team,
      targetDirectionName: dir,
    };
  }

  if (term.level === 'L3') {
    const dir =
      term.directionName ??
      getDirectionForTeam(term.teamName ?? space?.billingTeam) ??
      'Direction Produit & Ingénierie';
    return {
      targetLevel: 'L2',
      targetScope: 'Direction',
      targetLabel: dir,
      targetDirectionName: dir,
    };
  }

  // L2 -> L1
  return {
    targetLevel: 'L1',
    targetScope: 'Organisation',
    targetLabel: 'Entreprise (Global)',
  };
}

export function isTermPresentAtTarget(
  termName: string,
  target: GlossaryPromotionTarget,
  allTerms: GlossaryTerm[]
): boolean {
  const normalized = termName.trim().toLowerCase();
  return allTerms.some((t) => {
    if (t.term.trim().toLowerCase() !== normalized) return false;
    if (t.level !== target.targetLevel) return false;
    if (target.targetLevel === 'L3') {
      return t.teamName === target.targetTeamName;
    }
    if (target.targetLevel === 'L2') {
      return t.directionName === target.targetDirectionName;
    }
    return true;
  });
}

export function isPromotionPendingForTarget(
  termName: string,
  target: GlossaryPromotionTarget,
  queue: GlossaryPromotionRequest[]
): boolean {
  const normalized = termName.trim().toLowerCase();
  return queue.some(
    (q) =>
      q.status === 'En attente' &&
      q.term.trim().toLowerCase() === normalized &&
      q.targetLevel === target.targetLevel &&
      q.targetScopeLabel === target.targetLabel
  );
}

export function getMissingSourcesForPack(pack: Pack, space: Space): SourceType[] {
  const connectedTypes = new Set(
    space.sources.filter((s) => s.connected).map((s) => s.type)
  );
  return pack.requiredSources.filter((req) => !connectedTypes.has(req));
}

export interface ContextualHelpDoc {
  title: string;
  summary: string;
  points: { heading: string; text: string }[];
  tip: string;
}

export function getHelpContentForRoute(route: AppRoute): ContextualHelpDoc {
  if (route.mode === 'platform') {
    switch (route.section) {
      case 'cockpit':
        return {
          title: 'Aide — Cockpit',
          summary:
            'Votre hub de décision transverse regroupe les actions prioritaires filtrées selon votre rôle actif.',
          points: [
            {
              heading: 'Démarrage personnalisé',
              text: 'La liste d’étapes s’adapte automatiquement à votre rôle (Administrateur, Responsable d’Équipe ou Contributeur) sans exposer de réglages hors périmètre.',
            },
            {
              heading: 'Prérequis inter-rôles',
              text: 'Lorsqu’une brique globale dépend d’un autre rôle, vous pouvez copier une demande pré-formatée en un clic.',
            },
            {
              heading: 'Revues en attente',
              text: 'Cliquez sur une carte de revue pour basculer directement dans l’espace concerné.',
            },
          ],
          tip: 'Appuyez sur [ pour replier le menu latéral ou ⌘K pour ouvrir la palette de commandes.',
        };
      case 'organization':
        return {
          title: 'Aide — Mon Organisation',
          summary:
            'Pilotez l’arborescence de vos Directions (BU), sous-BU, équipes, responsables et périmètres FinOps.',
          points: [
            {
              heading: 'Structure hiérarchique',
              text: 'Créez et organisez vos Directions, pôles et équipes avec rattachement parent et responsables dédiés.',
            },
            {
              heading: 'Gestion des membres',
              text: 'Consultez les membres de chaque équipe et invitez de nouveaux collaborateurs sur votre périmètre.',
            },
          ],
          tip: 'Pour gérer les termes partagés et arbitrer les promotions terminologiques, ouvrez Mon Glossaire dans le menu Plateforme.',
        };
      case 'glossary':
        return {
          title: 'Aide — Mon Glossaire',
          summary:
            'Consultez et pilotez l’ensemble des glossaires auxquels vous avez accès (Entreprise, Directions, Équipes et Espaces).',
          points: [
            {
              heading: 'Filtrage par entité de rattachement',
              text: 'Filtrez les termes par niveau (L1–L4) ou par entité précise (Entreprise, Direction, Équipe ou Espace).',
            },
            {
              heading: 'Promotion & édition sous habilitation',
              text: 'Promouvez directement vers le niveau supérieur si vous êtes habilité, ou soumettez une demande arbitrable dans l’onglet Demandes de promotion.',
            },
          ],
          tip: 'Un terme promu reste traçable sur ses différents niveaux de rattachement et enrichit immédiatement l’Assistant.',
        };
      case 'finops':
        return {
          title: 'Aide — FinOps',
          summary:
            'Suivez la consommation IA par équipe de facturation et par espace métier en euros.',
          points: [
            {
              heading: 'Périmètre des budgets partagés',
              text: 'Les espaces personnels sont isolés et exclus des consolidations budgétaires d’équipe.',
            },
            {
              heading: 'Imputation par espace',
              text: 'Chaque espace d’équipe est rattaché à une unique équipe de facturation choisie à la création.',
            },
          ],
          tip: 'Utilisez le sélecteur de rôle en bas à gauche pour vérifier la lecture par profil.',
        };
      case 'admin':
        return {
          title: 'Aide — Administration de la plateforme',
          summary:
            'Centralisez les comptes, la politique de connexion, les modèles IA par palier cognitif, les connecteurs externes et le catalogue des packs métiers.',
          points: [
            {
              heading: 'Comptes & Authentification',
              text: 'Attribuez les 7 rôles officiels, ajoutez des règles d’isolation SecOps et choisissez entre comptes locaux (avec 2FA) ou SSO d’entreprise (OIDC).',
            },
            {
              heading: 'Modèles IA & paliers cognitifs',
              text: 'Assignez vos modèles aux 4 paliers (Simple, Standard, Approfondi, Automatique) et activez le Tool Calling ou l’indexation documentaire en direct.',
            },
            {
              heading: 'Connecteurs & Packs Métiers',
              text: 'Déclarez vos connecteurs d’entreprise, testez vos serveurs MCP puis déployez ou composez des packs par périmètre.',
            },
          ],
          tip: 'Utilisez le sélecteur de rôle en bas à gauche pour vérifier que cette entrée est masquée aux non-administrateurs.',
        };
      case 'help':
        return {
          title: 'Aide — Centre de documentation',
          summary:
            'Retrouvez les principes de la navigation contextuelle ORCIA et les raccourcis clavier.',
          points: [
            {
              heading: 'Barre latérale contextuelle unique',
              text: 'La barre de 240 px bascule entre le contexte Plateforme et le contexte Espace sans jamais empiler deux rails.',
            },
            {
              heading: 'Raccourcis productivité',
              text: 'Utilisez [ pour replier le menu et ⌘K (ou Ctrl+K) pour naviguer instantanément.',
            },
          ],
          tip: 'Vous pouvez garder ce tiroir d’aide ouvert tout en testant le tiroir Historique dans l’Assistant.',
        };
    }
  }

  switch (route.section) {
    case 'assistant':
      return {
        title: 'Aide — Assistant d’espace',
        summary:
          'Conversez avec vos agents et vos sources dans un canevas plein écran, avec historique repliable à la demande.',
        points: [
          {
            heading: 'Confort d’affichage',
            text: 'Testez l’ouverture simultanée du menu d’espace (240 px), du tiroir Historique (240 px) et de ce tiroir Aide (300 px), ou repliez le menu avec [.',
          },
          {
            heading: 'Citations dépliables',
            text: 'Les sources et termes du glossaire consultés apparaissent sous forme de pastille discrète à l’intérieur de la réponse.',
          },
          {
            heading: 'Passage en Processus',
            text: 'Utilisez « Poursuivre dans un Processus → » sous une réponse pour transformer un échange en exécution traçable.',
          },
        ],
        tip: 'Saisissez @ suivi du nom d’un agent actif ou cliquez sur « Utiliser dans Mon Assistant » depuis la vue Agents.',
      };
    case 'packs':
      return {
        title: 'Aide — Packs de l’espace',
        summary:
          'Les packs activent de manière cohérente les agents spécialisés et les processus métiers disponibles dans cet espace.',
        points: [
          {
            heading: 'Activation souple (Soft Activation)',
            text: 'Vous pouvez activer un pack avant même d’avoir relié ses sources. Un indicateur ambre « Sources à relier → » vous guide vers l’écran Sources.',
          },
          {
            heading: 'Droits d’activation',
            text: 'Seuls les Responsables d’Équipe, Administrateurs ou le propriétaire de son espace personnel peuvent activer ou désactiver un pack.',
          },
        ],
        tip: 'Activez ou désactivez un pack puis ouvrez Agents ou Processus pour constater la mise à jour immédiate.',
      };
    case 'agents':
      return {
        title: 'Aide — Agents de l’espace',
        summary:
          'Seuls les agents fournis par les packs actifs de cet espace sont affichés ici.',
        points: [
          {
            heading: 'Démarrage rapide',
            text: 'Le bouton « Utiliser dans Mon Assistant » ouvre un nouveau fil propre et pré-remplit la mention @agent.',
          },
          {
            heading: 'Espace sans pack',
            text: 'Dans un espace nouvellement créé, l’état vide adapte son action selon votre rôle.',
          },
        ],
        tip: 'Essayez de créer un nouvel espace via + pour vérifier le parcours d’amorçage à vide.',
      };
    case 'processes':
      return {
        title: 'Aide — Liste & Suivi des Processus',
        summary:
          'Pilotez vos processus opérationnels : En cours, Publiés et Terminés (Succès, En erreur, Annulés). Les brouillons et processus désactivés sont gérés dans le Studio.',
        points: [
          {
            heading: 'Suivi détaillé en lecture seule',
            text: 'Cliquez sur n’importe quel processus pour ouvrir sa vue graphe colorée par état d’étape. Vous pouvez déplacer les blocs ou cliquer sur Auto-aligner sans modifier le processus.',
          },
          {
            heading: 'Annulation sécurisée d’un processus en cours',
            text: 'Un processus en cours ou en attente peut être annulé depuis la liste ou la vue détail après confirmation par saisie du texte « ANNULER ».',
          },
          {
            heading: 'Versionnement figé & Studio à la demande',
            text: 'Une nouvelle publication dans Configuration → Studio de Processus incrémente la version (v1 → v2) sans altérer les exécutions déjà en cours ou terminées.',
          },
        ],
        tip: 'Dans le menu de gauche, la pastille chiffrée indique les processus en attente et le point bleu signale un changement d’état survenu depuis votre dernière visite.',
      };
    case 'process-studio':
      return {
        title: 'Aide — Studio de Processus',
        summary:
          'Gérez le cycle de vie complet de vos processus : Publiés, Brouillons et Désactivés, puis concevez vos flux sur le canevas.',
        points: [
          {
            heading: 'Catalogue Publiés / Brouillons / Désactivés',
            text: 'Le Studio s’ouvre sur la liste de tous vos processus classés par statut. Cliquez sur un processus pour l’éditer ou sur « Nouveau processus » pour créer un brouillon.',
          },
          {
            heading: 'Désactivation réservée au Studio',
            text: 'Seul le Studio permet de désactiver ou réactiver un processus. Un processus désactivé disparaît de Travail → Processus sans interrompre les exécutions déjà en cours.',
          },
          {
            heading: 'Sauvegarder vs Publier',
            text: '« Sauvegarder » enregistre le brouillon sans impacter la production. « Publier » incrémente la version et la rend disponible aux prochains déclenchements.',
          },
        ],
        tip: 'Cliquez sur les icônes crayon à côté du titre ou de la description dans l’éditeur pour les modifier.',
      };
    case 'sources':
      return {
        title: 'Aide — Sources connectées',
        summary:
          'Reliez les référentiels documentaires et techniques propres à cet espace.',
        points: [
          {
            heading: 'Résolution des prérequis Packs',
            text: 'Connecter une source attendue (ex. Jira ou Dépôt Git) lève immédiatement le bandeau « Sources à relier » sur l’écran Packs.',
          },
          {
            heading: 'Cloisonnement par espace',
            text: 'Les sources reliées ici ne sont accessibles qu’aux membres et agents de cet espace.',
          },
        ],
        tip: 'Connectez Jira dans Portail Client pour passer le Pack SDLC à l’état Prêt.',
      };
    case 'reviews':
      return {
        title: 'Aide — Revues & Jalons humains',
        summary:
          'Arbitrez les décisions à impact produites par les processus agentiques avant leur application.',
        points: [
          {
            heading: 'Compteur en direct',
            text: 'Le badge numérique dans la barre latérale et les cartes du Cockpit se mettent à jour dès que vous approuvez ou demandez des corrections.',
          },
        ],
        tip: 'Consultez l’extrait du livrable avant de cliquer sur Approuver.',
      };
    case 'deliverables':
      return {
        title: 'Aide — Livrables',
        summary:
          'Retrouvez tous les documents structurés générés par les processus de cet espace.',
        points: [
          {
            heading: 'Aperçu immédiat',
            text: 'Cliquez sur une ligne pour ouvrir la prévisualisation complète du livrable sans quitter l’espace.',
          },
        ],
        tip: 'Chaque nouveau processus exécuté enrichit automatiquement cette bibliothèque.',
      };
    case 'glossary':
      return {
        title: 'Aide — Glossaire de l’espace',
        summary:
          'Gérez les termes et règles métier propres à cet espace (L4) et proposez-les à l’équipe supérieure si besoin.',
        points: [
          {
            heading: 'Périmètre dédié à l’espace',
            text: 'Cet écran recense uniquement le vocabulaire rattaché à cet espace. Retrouvez tous vos glossaires consolidés dans Plateforme › Mon Glossaire.',
          },
          {
            heading: 'Promotion vers le niveau supérieur',
            text: 'Si un terme n’existe pas encore au niveau Équipe (L3), promouvez-le directement (si habilité) ou transmettez une demande de promotion.',
          },
        ],
        tip: 'Les termes définis ici complètent automatiquement le contexte de Mon Assistant dans cet espace.',
      };
    case 'settings':
      return {
        title: 'Aide — Paramètres de l’espace',
        summary:
          'Gérez l’identité de l’espace, son équipe de facturation et la liste des membres habilités.',
        points: [
          {
            heading: 'Facturation claire',
            text: 'Les espaces d’équipe sont imputés sur leur équipe de facturation ; l’espace personnel reste isolé.',
          },
        ],
        tip: 'Utilisez le sélecteur d’espace en haut de la barre latérale pour basculer rapidement vers un autre espace.',
      };
  }
}
