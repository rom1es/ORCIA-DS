import {
  ProcessExecutionInstance,
  ProcessLaunchPayload,
  ProcessStepExecutionDetail,
  StepExecutionStatus,
  StudioProcessDefinition,
  WorkflowBrickKind,
  WorkflowEdge,
  WorkflowNode,
} from '../types/workflowStudio';
import { autoLayoutGraph, WORKFLOW_TEMPLATES } from './workflowStudioData';

function cloneNodes(nodes: WorkflowNode[]): WorkflowNode[] {
  return structuredClone(nodes);
}

function cloneEdges(edges: WorkflowEdge[]): WorkflowEdge[] {
  return structuredClone(edges);
}

/** Build a clean, realistic linear/branched process graph for catalog diversity */
function buildCustomGraph(
  prefix: string,
  steps: {
    id: string;
    kind: WorkflowBrickKind;
    title: string;
    summary: string;
    config?: WorkflowNode['config'];
  }[],
  errorBranchTitle?: string
): { nodes: WorkflowNode[]; edges: WorkflowEdge[] } {
  const nodes: WorkflowNode[] = steps.map((s, idx) => ({
    id: `${prefix}-${s.id}`,
    kind: s.kind,
    title: s.title,
    summary: s.summary,
    x: 240,
    y: 40 + idx * 180,
    config: s.config ?? {},
  }));

  const edges: WorkflowEdge[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const src = nodes[i]!;
    const tgt = nodes[i + 1]!;
    const port =
      src.kind === 'Règle fixe' || src.kind === 'Jugement IA' ? 'pass' : 'out';
    edges.push({
      id: `${prefix}-e-${i}`,
      sourceId: src.id,
      sourcePort: port,
      targetId: tgt.id,
      label: port === 'pass' ? 'Validé' : undefined,
    });
  }

  if (errorBranchTitle && nodes.length >= 2) {
    const errId = `${prefix}-err`;
    nodes.push({
      id: errId,
      kind: 'Action humaine',
      title: errorBranchTitle,
      summary:
        'Prise en charge manuelle avec le contexte complet en cas de rejet ou d’anomalie.',
      x: 620,
      y: 220,
      config: {
        humanQueue: 'Équipe Opérations · Escalades',
        priority: 'Haute',
        slaLabel: 'Sous 4 h ouvrées',
      },
    });
    const branchSrc = nodes[1]!;
    const branchPort =
      branchSrc.kind === 'Règle fixe' || branchSrc.kind === 'Jugement IA'
        ? 'fail'
        : 'error';
    edges.push({
      id: `${prefix}-e-err`,
      sourceId: branchSrc.id,
      sourcePort: branchPort,
      targetId: errId,
      label: branchPort === 'fail' ? 'Refus / Rejet' : 'En cas d’erreur',
    });
  }

  return {
    nodes: autoLayoutGraph(nodes, edges, { readOnly: true }),
    edges,
  };
}

function defaultActorForKind(kind: WorkflowBrickKind): string {
  switch (kind) {
    case 'Action fixe':
      return 'Connecteur automatisé ORCIA';
    case 'Action IA':
      return 'Agent IA · Exécution guidée';
    case 'Règle fixe':
      return 'Moteur de règles déterministe';
    case 'Jugement IA':
      return 'Agent IA · Évaluateur qualité';
    case 'Action humaine':
      return 'Camille Laurent (Validation humaine)';
    case "Zone d'essai":
      return 'Boucle d’auto-correction bornée';
  }
}

export function formatNowDateTime(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

/** Build detailed per-step execution states along a process graph */
function buildStepDetailsForRun(
  nodes: WorkflowNode[],
  options: {
    activeIndex: number; // -1 = all completed
    activeStatus?: 'running' | 'waiting' | 'error' | 'cancelled';
    startedAt: string;
    endedAt?: string | null;
    errorMessage?: string;
    waitingReason?: string;
    cancelReason?: string;
    contextLabel?: string;
  }
): {
  stepDetails: Record<string, ProcessStepExecutionDetail>;
  currentStepId: string | null;
  currentStepLabel: string;
  completedStepsCount: number;
} {
  const details: Record<string, ProcessStepExecutionDetail> = {};
  const mainNodes = nodes.filter((n) => !n.id.includes('-err') && !n.id.includes('err'));
  const ordered = mainNodes.length > 0 ? mainNodes : nodes;
  const sideNodes = nodes.filter((n) => !ordered.includes(n));

  let currentStepId: string | null = null;
  let currentStepLabel = 'Toutes les étapes terminées';
  let completedCount = 0;

  const baseTime = options.startedAt.split(' ')[1] ?? '09:00';

  ordered.forEach((node, idx) => {
    let status: StepExecutionStatus;
    if (options.activeIndex === -1) {
      status = 'completed';
    } else if (idx < options.activeIndex) {
      status = 'completed';
    } else if (idx === options.activeIndex) {
      status = options.activeStatus ?? 'running';
    } else {
      status = 'pending';
    }

    if (status === 'completed') {
      completedCount += 1;
    }

    if (idx === options.activeIndex) {
      currentStepId = node.id;
      currentStepLabel =
        status === 'cancelled'
          ? `Annulé à l’étape ${idx + 1}/${ordered.length} · ${node.title}`
          : `Étape ${idx + 1}/${ordered.length} · ${node.title}`;
    }

    const actor = defaultActorForKind(node.kind);
    const stepSummary =
      status === 'completed'
        ? `Étape exécutée et validée sans anomalie (${node.summary})`
        : status === 'running'
          ? `Traitement en cours sur le dossier${options.contextLabel ? ` (${options.contextLabel})` : ''}.`
          : status === 'waiting'
            ? options.waitingReason ??
              'En attente de décision ou validation humaine avant poursuite.'
            : status === 'error'
              ? options.errorMessage ??
                'Interruption détectée : un critère bloquant ou connecteur a échoué.'
              : status === 'cancelled'
                ? options.cancelReason ??
                  'Exécution annulée manuellement avant achèvement de cette étape.'
                : 'Étape planifiée, en attente de la fin des étapes précédentes.';

    details[node.id] = {
      status,
      startedAt: status === 'pending' ? undefined : options.startedAt,
      endedAt:
        status === 'completed' || status === 'error' || status === 'cancelled'
          ? options.endedAt ?? options.startedAt
          : undefined,
      duration:
        status === 'completed'
          ? `${1 + ((idx * 3) % 7)} s`
          : status === 'running'
            ? 'En cours…'
            : status === 'waiting'
              ? 'En attente'
              : status === 'error'
                ? '4 s (échec)'
                : status === 'cancelled'
                  ? 'Annulée'
                  : undefined,
      actor,
      summary: stepSummary,
      inputSummary:
        status === 'pending'
          ? 'En attente du contexte de l’étape précédente.'
          : options.contextLabel
            ? `Contexte dossier : ${options.contextLabel}`
            : 'Contexte structuré du processus et données de l’espace.',
      outputSummary:
        status === 'completed'
          ? `Sortie validée — transmise à l’étape suivante (${node.kind}).`
          : status === 'running'
            ? 'Génération de la sortie en cours…'
            : status === 'waiting'
              ? 'Décision humaine attendue pour débloquer la sortie.'
              : status === 'error'
                ? 'Aucune sortie validée — incident consigné.'
                : status === 'cancelled'
                  ? 'Étape interrompue suite à l’annulation du processus.'
                  : undefined,
      errorMessage: status === 'error' ? stepSummary : undefined,
      attemptLabel:
        node.kind === "Zone d'essai" && status !== 'pending'
          ? status === 'completed'
            ? 'Validé à l’essai 2/5'
            : status === 'error'
              ? 'Limite atteinte (5/5)'
              : status === 'cancelled'
                ? 'Interrompu (annulé)'
                : 'Essai 2/5 en cours'
          : undefined,
      logs:
        status === 'pending'
          ? []
          : [
              {
                time: baseTime,
                level: 'info',
                message: `Démarrage de « ${node.title} » (${node.kind}).`,
              },
              ...(status === 'completed'
                ? [
                    {
                      time: baseTime,
                      level: 'success' as const,
                      message: 'Contrôles conformes — passage à l’étape suivante.',
                    },
                  ]
                : status === 'waiting'
                  ? [
                      {
                        time: baseTime,
                        level: 'warning' as const,
                        message:
                          options.waitingReason ??
                          'Notification envoyée au valideur désigné (jalon humain).',
                      },
                    ]
                  : status === 'error'
                    ? [
                        {
                          time: baseTime,
                          level: 'error' as const,
                          message:
                            options.errorMessage ??
                            'Échec de contrôle bloquant — intervention requise.',
                        },
                      ]
                    : status === 'cancelled'
                      ? [
                          {
                            time: baseTime,
                            level: 'warning' as const,
                            message:
                              options.cancelReason ??
                              'Processus annulé manuellement par l’utilisateur.',
                          },
                        ]
                      : [
                          {
                            time: baseTime,
                            level: 'info' as const,
                            message: 'Exécution active en cours de traitement…',
                          },
                        ]),
            ],
    };
  });

  sideNodes.forEach((node) => {
    details[node.id] = {
      status: 'pending',
      actor: defaultActorForKind(node.kind),
      summary: 'Branche de secours / gestion d’erreur non empruntée sur cette exécution.',
      logs: [],
    };
  });

  if (options.activeIndex === -1 && ordered.length > 0) {
    const last = ordered[ordered.length - 1]!;
    currentStepId = last.id;
    currentStepLabel = `Terminé · ${ordered.length}/${ordered.length} étapes`;
  }

  return {
    stepDetails: details,
    currentStepId,
    currentStepLabel,
    completedStepsCount: completedCount,
  };
}

/* ==================== INITIAL CATALOG OF PROCESS DEFINITIONS ==================== */

const tplReclamation = WORKFLOW_TEMPLATES[0]!;
const tplInvoice = WORKFLOW_TEMPLATES[1]!;
const tplIncident = WORKFLOW_TEMPLATES[2]!;

const gSdlcReview = buildCustomGraph(
  'sdlc-pr',
  [
    {
      id: '1',
      kind: 'Action fixe',
      title: 'Collecte diff Git & pipeline CI',
      summary: 'Récupère les fichiers modifiés, couverture de tests et alertes Sonar.',
    },
    {
      id: '2',
      kind: 'Règle fixe',
      title: 'Contrôle dépendances & secrets',
      summary: 'Vérifie l’absence de clés exposées et de CVE critiques.',
    },
    {
      id: '3',
      kind: 'Action IA',
      title: 'Revue sécurité & architecture IA',
      summary: 'Analyse OWASP, cohérence AD-22 et impacts de performance.',
    },
    {
      id: '4',
      kind: 'Action humaine',
      title: 'Validation Tech Lead',
      summary: 'Approuve le rapport avant fusion sur la branche principale.',
    },
    {
      id: '5',
      kind: 'Action fixe',
      title: 'Publication commentaire PR & Jira',
      summary: 'Poste la synthèse validée et met à jour le ticket associé.',
    },
  ],
  'Escalade Sécurité AppSec'
);

const gOnboarding = buildCustomGraph(
  'hr-onb',
  [
    {
      id: '1',
      kind: 'Action fixe',
      title: 'Réception dossier SIRH',
      summary: 'Importe le contrat signé, l’équipe et la date d’arrivée.',
    },
    {
      id: '2',
      kind: 'Action IA',
      title: 'Génération plan 30-60-90 jours',
      summary: 'Personnalise le parcours d’intégration selon le poste et les outils.',
    },
    {
      id: '3',
      kind: 'Action humaine',
      title: 'Relecture Manager',
      summary: 'Ajuste les accès applicatifs et le parrain assigné.',
    },
    {
      id: '4',
      kind: 'Action fixe',
      title: 'Provisionnement comptes & bienvenue',
      summary: 'Crée les accès SSO, Slack et planifie les sessions d’accueil.',
    },
  ],
  'Support IT Provisionnement'
);

const gRgpd = buildCustomGraph(
  'rgpd-dpia',
  [
    {
      id: '1',
      kind: 'Action fixe',
      title: 'Collecte fiche traitement',
      summary: 'Récupère finalités, catégories de données et sous-traitants.',
    },
    {
      id: '2',
      kind: 'Règle fixe',
      title: 'Détection données sensibles Art. 9',
      summary: 'Vérifie si une AIPD complète CNIL est obligatoire.',
    },
    {
      id: '3',
      kind: 'Jugement IA',
      title: 'Évaluation risques & mesures',
      summary: 'Contrôle proportionnalité, durées de conservation et chiffrement.',
    },
    {
      id: '4',
      kind: 'Action humaine',
      title: 'Signature DPO',
      summary: 'Validation juridique finale avant mise en production.',
    },
  ],
  'Escalade Comité Juridique'
);

const gVendorAudit = buildCustomGraph(
  'achats-fourn',
  [
    {
      id: '1',
      kind: 'Action fixe',
      title: 'Extraction Kbis & attestations',
      summary: 'Vérifie validité URSSAF, assurance RC Pro et RIB fournisseur.',
    },
    {
      id: '2',
      kind: 'Règle fixe',
      title: 'Contrôle seuils & sanctions',
      summary: 'Vérifie listes de vigilance et plafond d’engagement annuel.',
    },
    {
      id: '3',
      kind: 'Action humaine',
      title: 'Approbation Direction Achats',
      summary: 'Valide le référencement définitif dans l’ERP.',
    },
  ],
  'Anomalie Conformité Fournisseur'
);

const gReleaseNotes = buildCustomGraph('prod-rel', [
  {
    id: '1',
    kind: 'Action fixe',
    title: 'Agrégation tickets Jira livrés',
    summary: 'Récupère les stories clôturées de l’itération courante.',
  },
  {
    id: '2',
    kind: 'Action IA',
    title: 'Rédaction notes de version',
    summary: 'Synthétise bénéfices clients, correctifs et prérequis de migration.',
  },
  {
    id: '3',
    kind: 'Jugement IA',
    title: 'Contrôle clarté & glossaire ORCIA',
    summary: 'Vérifie la terminologie officielle et l’absence de jargon interne.',
  },
  {
    id: '4',
    kind: 'Action fixe',
    title: 'Publication portail Confluence',
    summary: 'Met en ligne la note validée et informe les équipes CSM.',
  },
]);

const gFinopsAlert = buildCustomGraph(
  'finops-spike',
  [
    {
      id: '1',
      kind: 'Action fixe',
      title: 'Détection dérive consommation IA',
      summary: 'Capture les pics > 130 % de la moyenne journalière par espace.',
    },
    {
      id: '2',
      kind: 'Action IA',
      title: 'Diagnostic cause racine',
      summary: 'Identifie le modèle, le processus ou le prompt à l’origine du surcoût.',
    },
    {
      id: '3',
      kind: 'Action humaine',
      title: 'Arbitrage plafond FinOps',
      summary: 'Valide l’ajustement de quota ou le basculement vers un modèle léger.',
    },
  ],
  'Alerte Administrateur Plateforme'
);

const gContractRenewal = buildCustomGraph(
  'jur-renouv',
  [
    {
      id: '1',
      kind: 'Action fixe',
      title: 'Scan échéances contrats J-60',
      summary: 'Identifie les contrats arrivant à tacite reconduction.',
    },
    {
      id: '2',
      kind: 'Action IA',
      title: 'Extraction clauses de résiliation',
      summary: 'Repère préavis, indexations tarifaires et pénalités.',
    },
    {
      id: '3',
      kind: 'Action humaine',
      title: 'Décision reconduction / renégociation',
      summary: 'Le propriétaire métier arbitre la suite à donner.',
    },
  ],
  'Alerte Préavis Dépassé'
);

const gSupportEscalation = buildCustomGraph(
  'sup-l2',
  [
    {
      id: '1',
      kind: 'Action fixe',
      title: 'Collecte logs & contexte client',
      summary: 'Regroupe traces applicatives, version et contrat SLA.',
    },
    {
      id: '2',
      kind: 'Action IA',
      title: 'Corrélation incidents connus',
      summary: 'Recherche des causes similaires dans la base de connaissances.',
    },
    {
      id: '3',
      kind: 'Règle fixe',
      title: 'Vérification criticité SLA',
      summary: 'Contrôle si le temps restant est inférieur à 2 heures.',
    },
    {
      id: '4',
      kind: 'Action humaine',
      title: 'Prise en main ingénieur N2',
      summary: 'Valide le plan de contournement et répond au client.',
    },
  ],
  'Escalade Astreinte Critique'
);

const gDataQuality = buildCustomGraph('data-qual', [
  {
    id: '1',
    kind: 'Action fixe',
    title: 'Extraction échantillon entrepôt',
    summary: 'Interroge les tables clients et facturation du jour.',
  },
  {
    id: '2',
    kind: 'Règle fixe',
    title: 'Contrôle complétude & doublons',
    summary: 'Vérifie taux de valeurs nulles < 0,5 % et unicité des identifiants.',
  },
  {
    id: '3',
    kind: 'Action IA',
    title: 'Synthèse anomalies & impact BI',
    summary: 'Rédige le bulletin qualité à destination des analystes.',
  },
]);

const gDraftRfp = buildCustomGraph('draft-rfp', [
  {
    id: '1',
    kind: 'Action fixe',
    title: 'Import cahier des charges PDF',
    summary: 'Découpe les exigences fonctionnelles et techniques par lot.',
  },
  {
    id: '2',
    kind: 'Action IA',
    title: 'Pré-réponse depuis base mémoire',
    summary: 'Rédige une première matrice de conformité sourcée.',
  },
]);

const gDraftAccessAudit = buildCustomGraph('draft-iam', [
  {
    id: '1',
    kind: 'Action fixe',
    title: 'Export matrice droits trimestrielle',
    summary: 'Récupère les rôles actifs sur tous les espaces ORCIA.',
  },
  {
    id: '2',
    kind: 'Règle fixe',
    title: 'Détection comptes inactifs > 90 j',
    summary: 'Liste les accès à révoquer selon la politique ISO 27001.',
  },
  {
    id: '3',
    kind: 'Action humaine',
    title: 'Revue RSSI',
    summary: 'Confirme la révocation des comptes orphelins.',
  },
]);

const gDraftCsat = buildCustomGraph('draft-csat', [
  {
    id: '1',
    kind: 'Action fixe',
    title: 'Collecte verbatims NPS hebdomadaires',
    summary: 'Agrège les retours clients enquêtes post-ticket.',
  },
  {
    id: '2',
    kind: 'Action IA',
    title: 'Clustering thématique & signaux faibles',
    summary: 'Regroupe les irritants récurrents et prépare le plan d’action.',
  },
]);

const gDraftIncidentPostmortem = buildCustomGraph('draft-pm', [
  {
    id: '1',
    kind: 'Action fixe',
    title: 'Collecte chronologie incident',
    summary: 'Consolide alertes monitoring, commits et messages de crise.',
  },
  {
    id: '2',
    kind: 'Action IA',
    title: 'Rédaction post-mortem sans blâme',
    summary: 'Structure chronologie, 5 Pourquoi et actions préventives.',
  },
  {
    id: '3',
    kind: 'Action humaine',
    title: 'Validation SRE & Product Lead',
    summary: 'Priorise les tickets de remédiation dans le backlog.',
  },
]);

const gDraftSupplierQuote = buildCustomGraph('draft-quote', [
  {
    id: '1',
    kind: 'Action fixe',
    title: 'Lecture devis fournisseurs',
    summary: 'Extrait lignes tarifaires, délais et conditions de paiement.',
  },
  {
    id: '2',
    kind: 'Jugement IA',
    title: 'Comparatif qualité / prix',
    summary: 'Compare les offres face au cahier des charges initial.',
  },
]);

const gDisabledLegacyExport = buildCustomGraph('disabled-erp', [
  {
    id: '1',
    kind: 'Action fixe',
    title: 'Extraction journaux comptables',
    summary: 'Exporte les écritures validées de la semaine au format CSV ERP v1.',
  },
  {
    id: '2',
    kind: 'Règle fixe',
    title: 'Contrôle équilibre débit / crédit',
    summary: 'Vérifie l’équilibre comptable avant dépôt SFTP.',
  },
  {
    id: '3',
    kind: 'Action fixe',
    title: 'Dépôt SFTP Ancien ERP',
    summary: 'Dépose l’archive sur le serveur historique ERP v1.',
  },
]);

const gDisabledManualKyc = buildCustomGraph('disabled-kyc', [
  {
    id: '1',
    kind: 'Action fixe',
    title: 'Collecte pièces par messagerie',
    summary: 'Récupère les justificatifs d’identité transmis par e-mail.',
  },
  {
    id: '2',
    kind: 'Action humaine',
    title: 'Vérification manuelle Conformité',
    summary: 'Contrôle visuel de validité des pièces avant archivage.',
  },
]);

/** 18 definitions (11 published + 5 unpublished drafts + 2 disabled) */
export const INITIAL_STUDIO_PROCESS_DEFINITIONS: StudioProcessDefinition[] = [
  {
    id: 'proc-reclamation',
    name: 'Traitement Réclamation Client',
    category: 'Relation Client',
    description:
      'Qualification des réclamations colis abîmé, Zone d’essai bornée et remboursement encadré.',
    updatedAt: '20/12/2026 08:45',
    updatedBy: 'Camille Laurent',
    publishedVersion: 2,
    publishedSnapshot: {
      version: 2,
      publishedAt: '20/12/2026 08:45',
      publishedBy: 'Camille Laurent',
      nodes: cloneNodes(tplReclamation.nodes),
      edges: cloneEdges(tplReclamation.edges),
    },
    draftNodes: cloneNodes(tplReclamation.nodes),
    draftEdges: cloneEdges(tplReclamation.edges),
    hasUnpublishedChanges: false,
  },
  {
    id: 'proc-facture',
    name: 'Validation Facture Fournisseur',
    category: 'Finance & Achats',
    description:
      'Contrôle des seuils comptables, vérification conformité et bon à payer automatisé.',
    updatedAt: '19/12/2026 17:10',
    updatedBy: 'Nicolas Mercier',
    publishedVersion: 3,
    publishedSnapshot: {
      version: 3,
      publishedAt: '19/12/2026 17:10',
      publishedBy: 'Nicolas Mercier',
      nodes: cloneNodes(tplInvoice.nodes),
      edges: cloneEdges(tplInvoice.edges),
    },
    draftNodes: cloneNodes(tplInvoice.nodes),
    draftEdges: cloneEdges(tplInvoice.edges),
    hasUnpublishedChanges: false,
  },
  {
    id: 'proc-incident',
    name: 'Triage Incident Support',
    category: 'Support & IT',
    description:
      'Qualification prioritaire des incidents, diagnostic IA et orientation vers l’astreinte.',
    updatedAt: '19/12/2026 11:30',
    updatedBy: 'Camille Laurent',
    publishedVersion: 1,
    publishedSnapshot: {
      version: 1,
      publishedAt: '19/12/2026 11:30',
      publishedBy: 'Camille Laurent',
      nodes: cloneNodes(tplIncident.nodes),
      edges: cloneEdges(tplIncident.edges),
    },
    draftNodes: cloneNodes(tplIncident.nodes),
    draftEdges: cloneEdges(tplIncident.edges),
    hasUnpublishedChanges: false,
  },
  {
    id: 'proc-sdlc-pr',
    name: 'Revue Pull Request & Sécurité OWASP',
    category: 'SDLC & Ingénierie',
    description:
      'Audit automatisé des PR critiques avec contrôle secrets, analyse architecture IA et validation Tech Lead.',
    updatedAt: '20/12/2026 07:30',
    updatedBy: 'Thomas Vidal',
    publishedVersion: 2,
    publishedSnapshot: {
      version: 2,
      publishedAt: '20/12/2026 07:30',
      publishedBy: 'Thomas Vidal',
      nodes: cloneNodes(gSdlcReview.nodes),
      edges: cloneEdges(gSdlcReview.edges),
    },
    draftNodes: cloneNodes(gSdlcReview.nodes),
    draftEdges: cloneEdges(gSdlcReview.edges),
    hasUnpublishedChanges: false,
  },
  {
    id: 'proc-rgpd-dpia',
    name: 'Analyse d’Impact RGPD (AIPD)',
    category: 'Conformité & Juridique',
    description:
      'Évaluation des traitements de données personnelles et validation obligatoire du DPO.',
    updatedAt: '18/12/2026 15:20',
    updatedBy: 'Sophie Bernard',
    publishedVersion: 1,
    publishedSnapshot: {
      version: 1,
      publishedAt: '18/12/2026 15:20',
      publishedBy: 'Sophie Bernard',
      nodes: cloneNodes(gRgpd.nodes),
      edges: cloneEdges(gRgpd.edges),
    },
    draftNodes: cloneNodes(gRgpd.nodes),
    draftEdges: cloneEdges(gRgpd.edges),
    hasUnpublishedChanges: false,
  },
  {
    id: 'proc-support-l2',
    name: 'Escalade Support Niveau 2 (SLA)',
    category: 'Support & IT',
    description:
      'Corrélation des incidents complexes avec la base documentaire et prise en charge N2.',
    updatedAt: '18/12/2026 10:05',
    updatedBy: 'Camille Laurent',
    publishedVersion: 2,
    publishedSnapshot: {
      version: 2,
      publishedAt: '18/12/2026 10:05',
      publishedBy: 'Camille Laurent',
      nodes: cloneNodes(gSupportEscalation.nodes),
      edges: cloneEdges(gSupportEscalation.edges),
    },
    draftNodes: cloneNodes(gSupportEscalation.nodes),
    draftEdges: cloneEdges(gSupportEscalation.edges),
    hasUnpublishedChanges: false,
  },
  /* --- Jamais déclenchés (publiés, 0 exécution) --- */
  {
    id: 'proc-onboarding',
    name: 'Parcours Onboarding Collaborateur',
    category: 'RH & Onboarding',
    description:
      'Génération du plan d’intégration 30-60-90 jours et provisionnement coordonné des accès.',
    updatedAt: '17/12/2026 16:40',
    updatedBy: 'Claire Moreau',
    publishedVersion: 1,
    publishedSnapshot: {
      version: 1,
      publishedAt: '17/12/2026 16:40',
      publishedBy: 'Claire Moreau',
      nodes: cloneNodes(gOnboarding.nodes),
      edges: cloneEdges(gOnboarding.edges),
    },
    draftNodes: cloneNodes(gOnboarding.nodes),
    draftEdges: cloneEdges(gOnboarding.edges),
    hasUnpublishedChanges: false,
  },
  {
    id: 'proc-vendor-audit',
    name: 'Référencement & Audit Fournisseur',
    category: 'Finance & Achats',
    description:
      'Contrôle légal des pièces Kbis/URSSAF et validation Direction Achats avant création ERP.',
    updatedAt: '17/12/2026 11:15',
    updatedBy: 'Nicolas Mercier',
    publishedVersion: 2,
    publishedSnapshot: {
      version: 2,
      publishedAt: '17/12/2026 11:15',
      publishedBy: 'Nicolas Mercier',
      nodes: cloneNodes(gVendorAudit.nodes),
      edges: cloneEdges(gVendorAudit.edges),
    },
    draftNodes: cloneNodes(gVendorAudit.nodes),
    draftEdges: cloneEdges(gVendorAudit.edges),
    hasUnpublishedChanges: false,
  },
  {
    id: 'proc-release-notes',
    name: 'Publication Notes de Version Produit',
    category: 'Produit & Data',
    description:
      'Agrégation des livrables Jira, rédaction harmonisée au glossaire et diffusion Confluence.',
    updatedAt: '16/12/2026 18:00',
    updatedBy: 'Camille Laurent',
    publishedVersion: 1,
    publishedSnapshot: {
      version: 1,
      publishedAt: '16/12/2026 18:00',
      publishedBy: 'Camille Laurent',
      nodes: cloneNodes(gReleaseNotes.nodes),
      edges: cloneEdges(gReleaseNotes.edges),
    },
    draftNodes: cloneNodes(gReleaseNotes.nodes),
    draftEdges: cloneEdges(gReleaseNotes.edges),
    hasUnpublishedChanges: false,
  },
  {
    id: 'proc-finops-spike',
    name: 'Alerte Dérive Budgétaire FinOps',
    category: 'Finance & Achats',
    description:
      'Détection automatique des pics de consommation IA et arbitrage de quotas par espace.',
    updatedAt: '16/12/2026 09:50',
    updatedBy: 'Nicolas Mercier',
    publishedVersion: 1,
    publishedSnapshot: {
      version: 1,
      publishedAt: '16/12/2026 09:50',
      publishedBy: 'Nicolas Mercier',
      nodes: cloneNodes(gFinopsAlert.nodes),
      edges: cloneEdges(gFinopsAlert.edges),
    },
    draftNodes: cloneNodes(gFinopsAlert.nodes),
    draftEdges: cloneEdges(gFinopsAlert.edges),
    hasUnpublishedChanges: false,
  },
  {
    id: 'proc-contract-renewal',
    name: 'Veille Échéances & Renouvellement Contrats',
    category: 'Conformité & Juridique',
    description:
      'Analyse automatique des clauses de préavis à J-60 et décision de reconduction.',
    updatedAt: '15/12/2026 14:25',
    updatedBy: 'Sophie Bernard',
    publishedVersion: 1,
    publishedSnapshot: {
      version: 1,
      publishedAt: '15/12/2026 14:25',
      publishedBy: 'Sophie Bernard',
      nodes: cloneNodes(gContractRenewal.nodes),
      edges: cloneEdges(gContractRenewal.edges),
    },
    draftNodes: cloneNodes(gContractRenewal.nodes),
    draftEdges: cloneEdges(gContractRenewal.edges),
    hasUnpublishedChanges: false,
  },
  {
    id: 'proc-data-quality',
    name: 'Contrôle Quotidien Qualité Entrepôt Data',
    category: 'Produit & Data',
    description:
      'Vérification de complétude, détection de doublons et bulletin qualité automatisé.',
    updatedAt: '14/12/2026 19:00',
    updatedBy: 'Thomas Vidal',
    publishedVersion: 2,
    publishedSnapshot: {
      version: 2,
      publishedAt: '14/12/2026 19:00',
      publishedBy: 'Thomas Vidal',
      nodes: cloneNodes(gDataQuality.nodes),
      edges: cloneEdges(gDataQuality.edges),
    },
    draftNodes: cloneNodes(gDataQuality.nodes),
    draftEdges: cloneEdges(gDataQuality.edges),
    hasUnpublishedChanges: false,
  },
  /* --- Brouillons (jamais publiés) --- */
  {
    id: 'proc-draft-rfp',
    name: 'Réponse Appel d’Offres (RFP)',
    category: 'Relation Client',
    description:
      'Découpage des exigences clients et pré-remplissage sourcé depuis la base mémoire.',
    updatedAt: '20/12/2026 09:20',
    updatedBy: 'Camille Laurent',
    publishedVersion: null,
    publishedSnapshot: null,
    draftNodes: cloneNodes(gDraftRfp.nodes),
    draftEdges: cloneEdges(gDraftRfp.edges),
    hasUnpublishedChanges: true,
  },
  {
    id: 'proc-draft-iam',
    name: 'Revue Trimestrielle des Accès ISO 27001',
    category: 'Conformité & Juridique',
    description:
      'Audit périodique des droits par espace et détection des comptes inactifs.',
    updatedAt: '19/12/2026 18:10',
    updatedBy: 'Sophie Bernard',
    publishedVersion: null,
    publishedSnapshot: null,
    draftNodes: cloneNodes(gDraftAccessAudit.nodes),
    draftEdges: cloneEdges(gDraftAccessAudit.edges),
    hasUnpublishedChanges: true,
  },
  {
    id: 'proc-draft-csat',
    name: 'Analyse Verbatims NPS Hebdomadaire',
    category: 'Produit & Data',
    description:
      'Regroupement thématique des retours clients et détection de signaux faibles.',
    updatedAt: '19/12/2026 14:40',
    updatedBy: 'Camille Laurent',
    publishedVersion: null,
    publishedSnapshot: null,
    draftNodes: cloneNodes(gDraftCsat.nodes),
    draftEdges: cloneEdges(gDraftCsat.edges),
    hasUnpublishedChanges: true,
  },
  {
    id: 'proc-draft-postmortem',
    name: 'Rédaction Post-Mortem Incident Majeur',
    category: 'SDLC & Ingénierie',
    description:
      'Consolidation chronologique des traces de crise et génération du rapport sans blâme.',
    updatedAt: '18/12/2026 16:55',
    updatedBy: 'Thomas Vidal',
    publishedVersion: null,
    publishedSnapshot: null,
    draftNodes: cloneNodes(gDraftIncidentPostmortem.nodes),
    draftEdges: cloneEdges(gDraftIncidentPostmortem.edges),
    hasUnpublishedChanges: true,
  },
  {
    id: 'proc-draft-quotes',
    name: 'Comparatif Automatisé de Devis Fournisseurs',
    category: 'Finance & Achats',
    description:
      'Extraction structurée des devis PDF et grille comparative pondérée.',
    updatedAt: '17/12/2026 12:05',
    updatedBy: 'Nicolas Mercier',
    publishedVersion: null,
    publishedSnapshot: null,
    draftNodes: cloneNodes(gDraftSupplierQuote.nodes),
    draftEdges: cloneEdges(gDraftSupplierQuote.edges),
    hasUnpublishedChanges: true,
  },
  {
    id: 'proc-disabled-legacy-export',
    name: 'Export Comptable Hebdomadaire (Ancien ERP)',
    category: 'Finance & Achats',
    description:
      'Ancien flux d’export CSV vers l’ERP v1 remplacé par le connecteur temps réel.',
    updatedAt: '05/11/2026 17:20',
    updatedBy: 'Claire Moreau',
    publishedVersion: 2,
    publishedSnapshot: {
      version: 2,
      publishedAt: '12/10/2026 09:45',
      publishedBy: 'Claire Moreau',
      nodes: cloneNodes(gDisabledLegacyExport.nodes),
      edges: cloneEdges(gDisabledLegacyExport.edges),
    },
    draftNodes: cloneNodes(gDisabledLegacyExport.nodes),
    draftEdges: cloneEdges(gDisabledLegacyExport.edges),
    hasUnpublishedChanges: false,
    disabled: true,
    disabledAt: '05/11/2026 17:20',
    disabledBy: 'Claire Moreau',
  },
  {
    id: 'proc-disabled-manual-kyc',
    name: 'Vérification KYC Manuelle par E-mail',
    category: 'Conformité & Juridique',
    description:
      'Collecte manuelle des pièces justificatives par messagerie (remplacé par le flux portail).',
    updatedAt: '28/11/2026 11:10',
    updatedBy: 'Camille Laurent',
    publishedVersion: 1,
    publishedSnapshot: {
      version: 1,
      publishedAt: '03/09/2026 14:30',
      publishedBy: 'Camille Laurent',
      nodes: cloneNodes(gDisabledManualKyc.nodes),
      edges: cloneEdges(gDisabledManualKyc.edges),
    },
    draftNodes: cloneNodes(gDisabledManualKyc.nodes),
    draftEdges: cloneEdges(gDisabledManualKyc.edges),
    hasUnpublishedChanges: false,
    disabled: true,
    disabledAt: '28/11/2026 11:10',
    disabledBy: 'Camille Laurent',
  },
];

/* ==================== INITIAL EXECUTION INSTANCES (EN COURS + TERMINÉS) ==================== */

function makeExecution(params: {
  id: string;
  def: StudioProcessDefinition;
  spaceId: string;
  version: number;
  status: ProcessExecutionInstance['status'];
  activeIndex: number;
  activeStatus?: 'running' | 'waiting' | 'error' | 'cancelled';
  startedAt: string;
  endedAt: string | null;
  triggeredBy: string;
  instanceTitle?: string;
  contextLabel: string;
  ticketUrl?: string;
  documentationUrl?: string;
  targetEndDate?: string;
  milestoneStepOffsets?: Array<{ stepIndex: number; dueDate: string }>;
  waitingReason?: string;
  errorMessage?: string;
  cancelReason?: string;
}): ProcessExecutionInstance {
  const nodes = cloneNodes(
    params.def.publishedSnapshot?.nodes ?? params.def.draftNodes
  );
  const edges = cloneEdges(
    params.def.publishedSnapshot?.edges ?? params.def.draftEdges
  );
  const mainNodes = nodes.filter((n) => !n.id.includes('err'));
  const mainStepsCount = Math.max(1, mainNodes.length);
  const built = buildStepDetailsForRun(nodes, {
    activeIndex: params.activeIndex,
    activeStatus: params.activeStatus,
    startedAt: params.startedAt,
    endedAt: params.endedAt,
    waitingReason: params.waitingReason,
    errorMessage: params.errorMessage,
    cancelReason: params.cancelReason,
    contextLabel: params.contextLabel,
  });

  const stepMilestones =
    params.milestoneStepOffsets && params.milestoneStepOffsets.length > 0
      ? params.milestoneStepOffsets
          .map((m) => {
            const targetNode = mainNodes[m.stepIndex];
            if (!targetNode) return null;
            return {
              nodeId: targetNode.id,
              stepTitle: targetNode.title,
              dueDate: m.dueDate,
            };
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)
      : undefined;

  return {
    id: params.id,
    processId: params.def.id,
    processName: params.def.name,
    instanceTitle: params.instanceTitle,
    category: params.def.category,
    spaceId: params.spaceId,
    version: params.version,
    status: params.status,
    currentStepId: built.currentStepId,
    currentStepLabel: built.currentStepLabel,
    completedStepsCount: built.completedStepsCount,
    totalStepsCount: mainStepsCount,
    startedAt: params.startedAt,
    endedAt: params.endedAt,
    triggeredBy: params.triggeredBy,
    contextLabel: params.contextLabel,
    ticketUrl: params.ticketUrl,
    documentationUrl: params.documentationUrl,
    targetEndDate: params.targetEndDate,
    stepMilestones,
    snapshotNodes: nodes,
    snapshotEdges: edges,
    stepDetails: built.stepDetails,
  };
}

const byId = (id: string) =>
  INITIAL_STUDIO_PROCESS_DEFINITIONS.find((d) => d.id === id)!;

export const INITIAL_PROCESS_EXECUTIONS: ProcessExecutionInstance[] = [
  /* --- EN COURS & EN ATTENTE (8 instances actives) --- */
  makeExecution({
    id: 'exec-101',
    def: byId('proc-reclamation'),
    spaceId: 'sp-portail-client',
    version: 2,
    status: 'En cours',
    activeIndex: 3,
    activeStatus: 'running',
    startedAt: '20/12/2026 09:12',
    endedAt: null,
    triggeredBy: 'Camille Laurent',
    instanceTitle: 'Réclamation colis abîmé #CMD-4910',
    contextLabel: 'Commande #CMD-4910 · 85 € · Client fidèle à traiter sous 24h',
    ticketUrl: 'https://jira.entreprise.fr/browse/SAV-4910',
    documentationUrl: 'https://docs.entreprise.fr/sav/procedure-colis-abime',
    targetEndDate: '2026-12-23',
    milestoneStepOffsets: [
      { stepIndex: 2, dueDate: '2026-12-21' },
      { stepIndex: 4, dueDate: '2026-12-22' },
    ],
  }),
  makeExecution({
    id: 'exec-102',
    def: byId('proc-reclamation'),
    spaceId: 'sp-portail-client',
    version: 1, // Démarré avant publication v2 : reste figé sur v1 !
    status: 'En attente',
    activeIndex: 4,
    activeStatus: 'waiting',
    startedAt: '19/12/2026 16:40',
    endedAt: null,
    triggeredBy: 'Julien Moreau',
    instanceTitle: 'Remboursement exceptionnel #CMD-4782',
    contextLabel: 'Commande #CMD-4782 · 245 € · Dépassement plafond automatique',
    ticketUrl: 'https://jira.entreprise.fr/browse/SAV-4782',
    targetEndDate: '2026-12-24',
    milestoneStepOffsets: [{ stepIndex: 4, dueDate: '2026-12-22' }],
    waitingReason:
      'Montant supérieur au plafond automatique (200 €) — validation Manager attendue.',
  }),
  makeExecution({
    id: 'exec-103',
    def: byId('proc-sdlc-pr'),
    spaceId: 'sp-portail-client',
    version: 2,
    status: 'En attente',
    activeIndex: 3,
    activeStatus: 'waiting',
    startedAt: '20/12/2026 08:50',
    endedAt: null,
    triggeredBy: 'Thomas Vidal',
    instanceTitle: 'Audit PR #842 — Refonte OIDC',
    contextLabel: 'PR #842 · Refonte authentification OIDC avant mise en prod Q4',
    ticketUrl: 'https://jira.entreprise.fr/browse/SEC-842',
    documentationUrl: 'https://docs.entreprise.fr/securite/owasp-oidc',
    targetEndDate: '2026-12-22',
    milestoneStepOffsets: [{ stepIndex: 3, dueDate: '2026-12-21' }],
    waitingReason:
      'Rapport OWASP complet généré — approbation Tech Lead requise avant merge.',
  }),
  makeExecution({
    id: 'exec-104',
    def: byId('proc-facture'),
    spaceId: 'sp-portail-client',
    version: 3,
    status: 'En cours',
    activeIndex: 1,
    activeStatus: 'running',
    startedAt: '20/12/2026 09:28',
    endedAt: null,
    triggeredBy: 'Nicolas Mercier',
    instanceTitle: 'Validation facture #FAC-2026-1184',
    contextLabel: 'Facture #FAC-2026-1184 · 14 200 € · Prestataire Cloud Nord',
    ticketUrl: 'https://jira.entreprise.fr/browse/FIN-1184',
    targetEndDate: '2026-12-27',
  }),
  makeExecution({
    id: 'exec-105',
    def: byId('proc-rgpd-dpia'),
    spaceId: 'sp-portail-client',
    version: 1,
    status: 'En attente',
    activeIndex: 3,
    activeStatus: 'waiting',
    startedAt: '19/12/2026 14:15',
    endedAt: null,
    triggeredBy: 'Sophie Bernard',
    instanceTitle: 'AIPD Projet CRM Prédictif UE',
    contextLabel: 'Projet CRM Prédictif · Données clients UE',
    documentationUrl: 'https://docs.entreprise.fr/rgpd/aipd-crm-predictif',
    targetEndDate: '2026-12-30',
    milestoneStepOffsets: [{ stepIndex: 3, dueDate: '2026-12-26' }],
    waitingReason: 'Signature DPO en attente pour valider les durées de rétention.',
  }),
  makeExecution({
    id: 'exec-106',
    def: byId('proc-support-l2'),
    spaceId: 'sp-portail-client',
    version: 2,
    status: 'En cours',
    activeIndex: 2,
    activeStatus: 'running',
    startedAt: '20/12/2026 09:34',
    endedAt: null,
    triggeredBy: 'Automate Webhook Jira',
    instanceTitle: 'Escalade #SUP-9041 — Latence Paiement',
    contextLabel: 'Ticket #SUP-9041 · Latence API Paiement > 2.4s',
    ticketUrl: 'https://jira.entreprise.fr/browse/SUP-9041',
    targetEndDate: '2026-12-21',
  }),
  makeExecution({
    id: 'exec-107',
    def: byId('proc-incident'),
    spaceId: 'sp-portail-client',
    version: 1,
    status: 'En attente',
    activeIndex: 2,
    activeStatus: 'waiting',
    startedAt: '20/12/2026 09:05',
    endedAt: null,
    triggeredBy: 'Automate Monitoring',
    instanceTitle: 'Incident #INC-319 — Erreurs 502',
    contextLabel: 'Incident #INC-319 · Erreurs 502 passerelle',
    ticketUrl: 'https://jira.entreprise.fr/browse/INC-319',
    targetEndDate: '2026-12-21',
    waitingReason: 'En attente de prise en charge par l’ingénieur d’astreinte.',
  }),
  makeExecution({
    id: 'exec-108',
    def: byId('proc-facture'),
    spaceId: 'sp-portail-client',
    version: 2, // Ancienne version figée v2 alors que v3 est publiée
    status: 'En attente',
    activeIndex: 2,
    activeStatus: 'waiting',
    startedAt: '18/12/2026 17:45',
    endedAt: null,
    triggeredBy: 'Nicolas Mercier',
    instanceTitle: 'Validation DAF #FAC-2026-1129',
    contextLabel: 'Facture #FAC-2026-1129 · 32 800 €',
    ticketUrl: 'https://jira.entreprise.fr/browse/FIN-1129',
    targetEndDate: '2026-12-26',
    waitingReason: 'Double signature DAF requise au-delà de 25 000 €.',
  }),

  /* --- TERMINÉS & ERREURS (11 instances clôturées) --- */
  makeExecution({
    id: 'exec-201',
    def: byId('proc-reclamation'),
    spaceId: 'sp-portail-client',
    version: 2,
    status: 'Terminé',
    activeIndex: -1,
    startedAt: '20/12/2026 08:10',
    endedAt: '20/12/2026 08:13',
    triggeredBy: 'Camille Laurent',
    instanceTitle: 'Réclamation #CMD-4890 — Livraison',
    contextLabel: 'Commande #CMD-4890 · 64 €',
    ticketUrl: 'https://jira.entreprise.fr/browse/SAV-4890',
    targetEndDate: '2026-12-20',
  }),
  makeExecution({
    id: 'exec-202',
    def: byId('proc-sdlc-pr'),
    spaceId: 'sp-portail-client',
    version: 2,
    status: 'Terminé',
    activeIndex: -1,
    startedAt: '19/12/2026 18:02',
    endedAt: '19/12/2026 18:19',
    triggeredBy: 'Thomas Vidal',
    instanceTitle: 'Audit PR #839 — Pagination livrables',
    contextLabel: 'PR #839 · Pagination liste livrables',
    ticketUrl: 'https://jira.entreprise.fr/browse/DEV-839',
    targetEndDate: '2026-12-20',
  }),
  makeExecution({
    id: 'exec-203',
    def: byId('proc-facture'),
    spaceId: 'sp-portail-client',
    version: 2,
    status: 'Erreur',
    activeIndex: 1,
    activeStatus: 'error',
    startedAt: '19/12/2026 15:22',
    endedAt: '19/12/2026 15:23',
    triggeredBy: 'Nicolas Mercier',
    instanceTitle: 'Contrôle facture #FAC-2026-1160',
    contextLabel: 'Facture #FAC-2026-1160 · IBAN incohérent',
    ticketUrl: 'https://jira.entreprise.fr/browse/FIN-1160',
    targetEndDate: '2026-12-22',
    errorMessage:
      'Échec du contrôle IBAN fournisseur : divergence détectée avec le référentiel ERP.',
  }),
  makeExecution({
    id: 'exec-204',
    def: byId('proc-reclamation'),
    spaceId: 'sp-portail-client',
    version: 1,
    status: 'Terminé',
    activeIndex: -1,
    startedAt: '19/12/2026 11:04',
    endedAt: '19/12/2026 11:08',
    triggeredBy: 'Julien Moreau',
    instanceTitle: 'Réclamation #CMD-4755 — Produit manquant',
    contextLabel: 'Commande #CMD-4755 · 49 €',
    targetEndDate: '2026-12-19',
  }),
  makeExecution({
    id: 'exec-205',
    def: byId('proc-support-l2'),
    spaceId: 'sp-portail-client',
    version: 1,
    status: 'Terminé',
    activeIndex: -1,
    startedAt: '18/12/2026 16:12',
    endedAt: '18/12/2026 16:41',
    triggeredBy: 'Automate Webhook Jira',
    instanceTitle: 'Support #SUP-8994 — Timeout export PDF',
    contextLabel: 'Ticket #SUP-8994 · Timeout export PDF',
    ticketUrl: 'https://jira.entreprise.fr/browse/SUP-8994',
    targetEndDate: '2026-12-19',
  }),
  makeExecution({
    id: 'exec-206',
    def: byId('proc-sdlc-pr'),
    spaceId: 'sp-portail-client',
    version: 1,
    status: 'Erreur',
    activeIndex: 1,
    activeStatus: 'error',
    startedAt: '18/12/2026 13:45',
    endedAt: '18/12/2026 13:46',
    triggeredBy: 'Thomas Vidal',
    instanceTitle: 'Audit PR #831 — Connecteur S3',
    contextLabel: 'PR #831 · Connecteur S3 externe',
    targetEndDate: '2026-12-21',
    errorMessage:
      'Règle sécurité bloquante : jeton d’accès détecté dans un fichier de configuration.',
  }),
  makeExecution({
    id: 'exec-207',
    def: byId('proc-rgpd-dpia'),
    spaceId: 'sp-portail-client',
    version: 1,
    status: 'Terminé',
    activeIndex: -1,
    startedAt: '17/12/2026 10:20',
    endedAt: '17/12/2026 14:05',
    triggeredBy: 'Sophie Bernard',
    instanceTitle: 'AIPD Module Analytics Espace Client',
    contextLabel: 'Module Analytics Espace Client',
    documentationUrl: 'https://docs.entreprise.fr/rgpd/aipd-analytics',
    targetEndDate: '2026-12-18',
  }),
  makeExecution({
    id: 'exec-208',
    def: byId('proc-incident'),
    spaceId: 'sp-portail-client',
    version: 1,
    status: 'Terminé',
    activeIndex: -1,
    startedAt: '16/12/2026 21:14',
    endedAt: '16/12/2026 21:38',
    triggeredBy: 'Automate Monitoring',
    instanceTitle: 'Incident #INC-302 — Certificat TLS',
    contextLabel: 'Incident #INC-302 · Certificat TLS expiré',
    targetEndDate: '2026-12-17',
  }),
  makeExecution({
    id: 'exec-209',
    def: byId('proc-facture'),
    spaceId: 'sp-portail-client',
    version: 1,
    status: 'Terminé',
    activeIndex: -1,
    startedAt: '15/12/2026 09:30',
    endedAt: '15/12/2026 09:34',
    triggeredBy: 'Nicolas Mercier',
    instanceTitle: 'Validation facture #FAC-2026-1098',
    contextLabel: 'Facture #FAC-2026-1098 · 4 650 €',
    targetEndDate: '2026-12-16',
  }),
  makeExecution({
    id: 'exec-210',
    def: byId('proc-reclamation'),
    spaceId: 'sp-portail-client',
    version: 1,
    status: 'Annulé',
    activeIndex: 2,
    activeStatus: 'cancelled',
    startedAt: '18/12/2026 11:20',
    endedAt: '18/12/2026 11:32',
    triggeredBy: 'Camille Laurent',
    instanceTitle: 'Réclamation #CMD-4701 — Doublon',
    contextLabel: 'Commande #CMD-4701 · Doublon signalé par le client',
    targetEndDate: '2026-12-20',
    cancelReason: 'Annulé manuellement : réclamation retirée par le client.',
  }),
  makeExecution({
    id: 'exec-211',
    def: byId('proc-rgpd-dpia'),
    spaceId: 'sp-portail-client',
    version: 1,
    status: 'Annulé',
    activeIndex: 2,
    activeStatus: 'cancelled',
    startedAt: '16/12/2026 15:05',
    endedAt: '16/12/2026 16:10',
    triggeredBy: 'Sophie Bernard',
    instanceTitle: 'AIPD Projet Export BI (reporté)',
    contextLabel: 'Projet Export BI · Périmètre reporté au T2',
    targetEndDate: '2026-12-24',
    cancelReason: 'Annulé manuellement par Sophie Bernard (projet reporté).',
  }),
];

/** Create a fresh live execution pinned to the currently published snapshot */
export function createExecutionFromPublishedProcess(
  def: StudioProcessDefinition,
  spaceId: string,
  triggeredBy: string,
  launchPayload?: ProcessLaunchPayload
): ProcessExecutionInstance {
  const snapshot = def.publishedSnapshot;
  const version = snapshot?.version ?? def.publishedVersion ?? 1;
  const nodes = cloneNodes(snapshot?.nodes ?? def.draftNodes);
  const edges = cloneEdges(snapshot?.edges ?? def.draftEdges);
  const mainNodes = nodes.filter((n) => !n.id.includes('err'));
  const targetIdx = mainNodes.length > 1 ? 1 : 0;
  const activeNode = mainNodes[targetIdx] ?? nodes[0];
  const isWaiting = activeNode?.kind === 'Action humaine';
  const startedAt = formatNowDateTime();
  const resolvedInstanceTitle = launchPayload?.instanceTitle?.trim() || undefined;
  const resolvedContext =
    launchPayload?.context.trim() || `Déclenchement manuel (v${version})`;

  const built = buildStepDetailsForRun(nodes, {
    activeIndex: targetIdx,
    activeStatus: isWaiting ? 'waiting' : 'running',
    startedAt,
    endedAt: null,
    contextLabel: resolvedContext,
  });

  return {
    id: `exec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    processId: def.id,
    processName: def.name,
    instanceTitle: resolvedInstanceTitle,
    category: def.category,
    spaceId,
    version,
    status: isWaiting ? 'En attente' : 'En cours',
    currentStepId: built.currentStepId,
    currentStepLabel: built.currentStepLabel,
    completedStepsCount: built.completedStepsCount,
    totalStepsCount: Math.max(1, mainNodes.length),
    startedAt,
    endedAt: null,
    triggeredBy,
    contextLabel: resolvedContext,
    ticketUrl: launchPayload?.ticketUrl?.trim() || undefined,
    documentationUrl: launchPayload?.documentationUrl?.trim() || undefined,
    targetEndDate: launchPayload?.targetEndDate || undefined,
    stepMilestones:
      launchPayload && launchPayload.stepMilestones.length > 0
        ? launchPayload.stepMilestones
        : undefined,
    snapshotNodes: nodes,
    snapshotEdges: edges,
    stepDetails: built.stepDetails,
  };
}
