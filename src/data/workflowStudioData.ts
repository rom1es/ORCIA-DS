import {
  DynamicSimMode,
  ForcedOutcome,
  LoopInnerItem,
  LoopInnerKind,
  PortId,
  SimTraceEvent,
  WorkflowBrickKind,
  WorkflowEdge,
  WorkflowHistoryRun,
  WorkflowNode,
  WorkflowTemplate,
} from '../types/workflowStudio';

export interface PortSpec {
  id: PortId;
  label: string;
  tone: 'neutral' | 'emerald' | 'amber' | 'crimson';
}

export function getOutputPortsForKind(kind: WorkflowBrickKind): PortSpec[] {
  switch (kind) {
    case 'Action fixe':
    case 'Action IA':
    case 'Action humaine':
      return [
        { id: 'out', label: 'Suivant', tone: 'neutral' },
        { id: 'error', label: 'En cas d’erreur', tone: 'crimson' },
      ];
    case 'Règle fixe':
    case 'Jugement IA':
      return [
        { id: 'pass', label: '✓ Validé', tone: 'emerald' },
        { id: 'fail', label: '✕ Refus / Rejet', tone: 'amber' },
      ];
    case "Zone d'essai":
      return [
        { id: 'loop_valid', label: '✓ Validé', tone: 'emerald' },
        { id: 'loop_limit', label: '⚠ Limite atteinte', tone: 'amber' },
      ];
  }
}

export function getPortLabel(kind: WorkflowBrickKind, portId: PortId): string {
  const found = getOutputPortsForKind(kind).find((p) => p.id === portId);
  return found?.label ?? 'Suivant';
}

export function getNodeDimensions(
  node: WorkflowNode,
  options?: { readOnly?: boolean }
): {
  width: number;
  height: number;
} {
  const isReadOnly = options?.readOnly ?? false;
  if (node.kind === "Zone d'essai") {
    const itemsCount = node.loopData?.items.length ?? 0;
    const suboptimal = !isReadOnly && hasSuboptimalOrderInLoop(node);
    const baseHeight = (isReadOnly ? 256 : 214) + (suboptimal ? 60 : 0);
    const perItemHeight = 76;
    return {
      width: 356,
      height: Math.max(280, baseHeight + itemsCount * perItemHeight),
    };
  }
  return {
    width: 272,
    height: isReadOnly ? 236 : 176,
  };
}

export function hasSuboptimalOrderInLoop(node: WorkflowNode): boolean {
  if (node.kind !== "Zone d'essai" || !node.loopData) return false;
  let seenAiJudge = false;
  for (const item of node.loopData.items) {
    if (item.kind === 'Jugement IA') {
      seenAiJudge = true;
    } else if (item.kind === 'Règle fixe' && seenAiJudge) {
      return true;
    }
  }
  return false;
}

export function createLoopInnerItem(kind: LoopInnerKind): LoopInnerItem {
  const id = `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  switch (kind) {
    case 'Action IA':
      return {
        id,
        kind,
        title: 'Production / Révision IA',
        summary: 'Génère ou ajuste le livrable à partir des consignes et retours précédents.',
        config: {
          aiObjective: 'Produire une version complète et conforme aux règles de la zone d’essai.',
          autonomyLevel: 'Équilibré',
        },
      };
    case 'Action fixe':
      return {
        id,
        kind,
        title: 'Enrichissement / Calcul fixe',
        summary: 'Applique une transformation ou une vérification de données systématique.',
        config: {
          sourceSystem: 'Référentiel interne',
          operationSummary: 'Met à jour les champs normalisés avant contrôle.',
        },
      };
    case 'Règle fixe':
      return {
        id,
        kind,
        title: 'Contrôle règle fixe',
        summary: 'Vérifie des critères objectifs obligatoires sans marge d’interprétation.',
        config: {
          ruleMode: 'Contrôles multiples',
          checklistRules: [
            { id: `r-${id}-1`, label: 'Référence dossier obligatoire présente', enabled: true },
            { id: `r-${id}-2`, label: 'Montant ou date cohérent avec la source', enabled: true },
          ],
          forbiddenWords: '',
        },
      };
    case 'Jugement IA':
      return {
        id,
        kind,
        title: 'Évaluation Jugement IA',
        summary: 'Évalue la qualité éditoriale, la clarté ou la pertinence métier.',
        config: {
          judgeInstruction: 'Le résultat est-il clair, complet et adapté au destinataire ?',
          criteria: ['Clarté', 'Exactitude', 'Ton adapté'],
          positiveOutcome: 'Approuvé',
          negativeOutcome: 'À corriger',
        },
      };
  }
}

export function createWorkflowNode(
  kind: WorkflowBrickKind,
  x: number,
  y: number
): WorkflowNode {
  const id = `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  switch (kind) {
    case 'Action fixe':
      return {
        id,
        kind,
        title: 'Nouvelle action fixe',
        summary: 'Exécute une opération métier fiable (CRM, ERP, envoi e-mail ou API).',
        x,
        y,
        config: {
          sourceSystem: 'Connecteur métier (CRM / ERP)',
          operationSummary: 'Récupérer ou mettre à jour les informations du dossier.',
          extractedFields: ['Identifiant dossier', 'Contact principal'],
          errorBehavior: 'Basculer vers la branche d’erreur en cas d’indisponibilité.',
        },
      };
    case 'Action IA':
      return {
        id,
        kind,
        title: 'Nouvelle action IA',
        summary: 'Analyse, résume ou rédige un contenu à partir du contexte du flux.',
        x,
        y,
        config: {
          aiObjective: 'Analyser les données d’entrée et produire une synthèse structurée.',
          autonomyLevel: 'Équilibré',
          errorBehavior: 'Router vers la branche d’erreur si les données d’entrée sont insuffisantes.',
        },
      };
    case 'Règle fixe':
      return {
        id,
        kind,
        title: 'Nouvelle règle fixe',
        summary: 'Oriente le flux selon des conditions strictes et vérifiables.',
        x,
        y,
        config: {
          ruleMode: 'Condition / Seuil',
          conditionText: 'Montant inférieur ou égal au plafond autorisé',
          thresholdEur: 200,
          checklistRules: [
            { id: `chk-${id}-1`, label: 'Champs obligatoires renseignés', enabled: true },
          ],
          forbiddenWords: '',
        },
      };
    case 'Jugement IA':
      return {
        id,
        kind,
        title: 'Nouveau jugement IA',
        summary: 'Valide qualitativement une étape avant de poursuivre le processus.',
        x,
        y,
        config: {
          judgeInstruction: 'La proposition respecte-t-elle nos exigences qualité et conformité ?',
          criteria: ['Pertinence métier', 'Ton professionnel', 'Complétude'],
          positiveOutcome: 'Approuvé',
          negativeOutcome: 'À corriger',
        },
      };
    case 'Action humaine':
      return {
        id,
        kind,
        title: 'Validation / Escalade humaine',
        summary: 'Transfère le dossier à un collaborateur avec le contexte complet.',
        x,
        y,
        config: {
          humanQueue: 'Équipe Opérations · File principale',
          priority: 'Haute',
          slaLabel: 'Traitement sous 4 h ouvrées',
        },
      };
    case "Zone d'essai":
      return {
        id,
        kind,
        title: "Zone d'essai (Boucle de validation)",
        summary: 'Encadre l’auto-correction IA avec un budget d’essais borné et une sortie de secours.',
        x,
        y,
        config: {},
        loopData: {
          maxAttempts: 5,
          strategy: 'Arrêt rapide',
          rememberPreviousRejections: true,
          items: [
            createLoopInnerItem('Action IA'),
            createLoopInnerItem('Règle fixe'),
            createLoopInnerItem('Jugement IA'),
          ],
        },
      };
  }
}

/* ==================== READY-TO-USE TEMPLATES ==================== */

const RAW_WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  {
    id: 'tpl-reclamation',
    name: 'Traitement Réclamation Client',
    subtitle: 'Remboursement colis abîmé avec règles fixes, Zone d’essai bornée et escalades.',
    category: 'Relation Client',
    nodes: [
      {
        id: 'n-crm',
        kind: 'Action fixe',
        title: 'Réception & enrichissement CRM',
        summary: 'Récupère l’e-mail, la commande #CMD-4821 et le montant 85 €.',
        x: 340,
        y: 36,
        config: {
          sourceSystem: 'CRM Clients & Commandes',
          operationSummary: 'Charge les données commande, client et historique livraison.',
          extractedFields: ['E-mail client', 'N° commande (#CMD-4821)', 'Montant (85 €)'],
          errorBehavior: 'Escalade manuelle si la commande est introuvable dans le CRM.',
        },
      },
      {
        id: 'n-crm-err',
        kind: 'Action humaine',
        title: 'Vérification dossier introuvable',
        summary: 'Branche d’erreur si le CRM ne retrouve pas le numéro de commande.',
        x: 700,
        y: 36,
        config: {
          humanQueue: 'Support Niveau 1 · Anomalies CRM',
          priority: 'Normale',
          slaLabel: 'Sous 2 h ouvrées',
        },
      },
      {
        id: 'n-intent',
        kind: 'Action IA',
        title: "Analyse d'intention",
        summary: 'Résume la réclamation et détecte le motif : colis abîmé.',
        x: 340,
        y: 214,
        config: {
          aiObjective:
            'Résumer le message client en 2 phrases et classifier le motif (colis abîmé, retard, erreur produit).',
          autonomyLevel: 'Prudent',
        },
      },
      {
        id: 'n-elig',
        kind: 'Règle fixe',
        title: 'Éligibilité financière',
        summary: 'Si montant ≤ 200 € → Zone d’essai ; si > 200 € → Escalade directe.',
        x: 340,
        y: 392,
        config: {
          ruleMode: 'Condition / Seuil',
          conditionText: 'Montant de commande ≤ 200 €',
          thresholdEur: 200,
        },
      },
      {
        id: 'n-direct-esc',
        kind: 'Action humaine',
        title: 'Escalade humaine directe',
        summary: 'Prise en charge superviseur pour toute réclamation > 200 €.',
        x: 700,
        y: 392,
        config: {
          humanQueue: 'Superviseurs Remboursements (> 200 €)',
          priority: 'Haute',
          slaLabel: 'Sous 4 h ouvrées',
        },
      },
      {
        id: 'n-loop',
        kind: "Zone d'essai",
        title: "Zone d'essai — Réponse & Validation",
        summary: 'Rédaction auto-corrigée avec budget borné et double contrôle.',
        x: 298,
        y: 576,
        config: {},
        loopData: {
          maxAttempts: 5,
          strategy: 'Arrêt rapide',
          rememberPreviousRejections: true,
          items: [
            {
              id: 'li-draft',
              kind: 'Action IA',
              title: 'Rédaction de la réponse',
              summary: 'Rédige une réponse empathique incluant commande, montant et retour.',
              config: {
                aiObjective:
                  'Rédiger un e-mail clair et bienveillant confirmant le remboursement de 85 € pour la commande #CMD-4821 et la procédure de retour.',
                autonomyLevel: 'Équilibré',
              },
            },
            {
              id: 'li-conf',
              kind: 'Règle fixe',
              title: 'Conformité stricte',
              summary: 'Vérifie n° commande, montant exact et absence de mots interdits.',
              config: {
                ruleMode: 'Contrôles multiples',
                checklistRules: [
                  { id: 'c1', label: 'Présence du n° de commande exact (#CMD-4821)', enabled: true },
                  { id: 'c2', label: 'Présence du montant exact remboursé (85 €)', enabled: true },
                  { id: 'c3', label: 'Absence de formulations interdites', enabled: true },
                ],
                forbiddenWords: 'erreur interne, faute du transporteur',
              },
            },
            {
              id: 'li-qual',
              kind: 'Jugement IA',
              title: 'Qualité & Ton',
              summary: 'La réponse est-elle empathique, claire et complète ?',
              config: {
                judgeInstruction:
                  'La réponse est-elle empathique, claire et complète (procédure de retour comprise) ?',
                criteria: ['Empathie', 'Clarté de la procédure retour', 'Ton courtois'],
                positiveOutcome: 'Approuvé',
                negativeOutcome: 'À corriger',
              },
            },
          ],
        },
      },
      {
        id: 'n-erp',
        kind: 'Action fixe',
        title: 'Envoi e-mail & Remboursement ERP',
        summary: 'Envoie la réponse validée et déclenche le remboursement 85 €.',
        x: 130,
        y: 1052,
        config: {
          sourceSystem: 'ERP Comptable & Passerelle E-mail',
          operationSummary: 'Génère l’avoir 85 €, initie le virement et expédie l’e-mail client.',
        },
      },
      {
        id: 'n-advisor',
        kind: 'Action humaine',
        title: 'Escalade Conseiller (brouillon + historique)',
        summary: 'Transmet le dernier brouillon et les refus accumulés à un conseiller.',
        x: 520,
        y: 1052,
        config: {
          humanQueue: 'Conseillers Relation Client · Priorité haute',
          priority: 'Haute',
          slaLabel: 'Sous 1 h ouvrée',
        },
      },
    ],
    edges: [
      { id: 'e-1', sourceId: 'n-crm', sourcePort: 'out', targetId: 'n-intent' },
      { id: 'e-1-err', sourceId: 'n-crm', sourcePort: 'error', targetId: 'n-crm-err', label: 'Commande introuvable' },
      { id: 'e-2', sourceId: 'n-intent', sourcePort: 'out', targetId: 'n-elig' },
      { id: 'e-3-pass', sourceId: 'n-elig', sourcePort: 'pass', targetId: 'n-loop', label: '≤ 200 €' },
      { id: 'e-3-fail', sourceId: 'n-elig', sourcePort: 'fail', targetId: 'n-direct-esc', label: '> 200 €' },
      { id: 'e-4-ok', sourceId: 'n-loop', sourcePort: 'loop_valid', targetId: 'n-erp', label: 'Validé' },
      { id: 'e-4-lim', sourceId: 'n-loop', sourcePort: 'loop_limit', targetId: 'n-advisor', label: 'Limite atteinte' },
    ],
  },
  {
    id: 'tpl-contrat',
    name: 'Validation Contrat Fournisseur',
    subtitle: 'Extraction de clauses IA, gates fixes et juridiques multiples, routage signature.',
    category: 'Achats & Juridique',
    nodes: [
      {
        id: 'c-in',
        kind: 'Action fixe',
        title: 'Collecte contrat & fiche fournisseur',
        summary: 'Importe le PDF signé et récupère le SIREN et le montant annuel.',
        x: 340,
        y: 36,
        config: {
          sourceSystem: 'Portail Achats & GED',
          operationSummary: 'Extrait les métadonnées fournisseur et archive le document.',
        },
      },
      {
        id: 'c-ai',
        kind: 'Action IA',
        title: 'Extraction des clauses clés',
        summary: 'Identifie reconduction tacite, pénalités, réversibilité et RGPD.',
        x: 340,
        y: 214,
        config: {
          aiObjective: 'Lister les clauses sensibles (durée, préavis, responsabilité, sous-traitance RGPD).',
          autonomyLevel: 'Prudent',
        },
      },
      {
        id: 'c-gate-fixe',
        kind: 'Règle fixe',
        title: 'Plafond engagement & conformité fiscale',
        summary: 'Vérifie que l’engagement est ≤ 50 000 € et les attestations à jour.',
        x: 340,
        y: 392,
        config: {
          ruleMode: 'Contrôles multiples',
          thresholdEur: 50000,
          checklistRules: [
            { id: 'cf-1', label: 'Engagement annuel ≤ 50 000 €', enabled: true },
            { id: 'cf-2', label: 'Attestation URSSAF valide', enabled: true },
          ],
        },
      },
      {
        id: 'c-gate-ia',
        kind: 'Jugement IA',
        title: 'Revue risque juridique',
        summary: 'Les clauses de responsabilité et RGPD sont-elles conformes à la politique ?',
        x: 150,
        y: 580,
        config: {
          judgeInstruction:
            'Les plafonds de responsabilité et l’annexe RGPD sont-ils conformes aux standards groupe ?',
          criteria: ['Plafond de responsabilité', 'Clause de réversibilité', 'Annexe RGPD'],
          positiveOutcome: 'Conforme',
          negativeOutcome: 'Risque détecté',
        },
      },
      {
        id: 'c-sign',
        kind: 'Action fixe',
        title: 'Envoi en signature électronique',
        summary: 'Prépare l’enveloppe de signature pour le responsable Achats.',
        x: 150,
        y: 768,
        config: {
          sourceSystem: 'Connecteur Signature Électronique',
          operationSummary: 'Crée le circuit de signature et notifie les signataires.',
        },
      },
      {
        id: 'c-jur',
        kind: 'Action humaine',
        title: 'Revue Direction Juridique',
        summary: 'Soumet les clauses non conformes ou montants élevés à un juriste.',
        x: 540,
        y: 580,
        config: {
          humanQueue: 'Direction Juridique Contrats',
          priority: 'Haute',
          slaLabel: 'Sous 24 h ouvrées',
        },
      },
    ],
    edges: [
      { id: 'ce-1', sourceId: 'c-in', sourcePort: 'out', targetId: 'c-ai' },
      { id: 'ce-2', sourceId: 'c-ai', sourcePort: 'out', targetId: 'c-gate-fixe' },
      { id: 'ce-3', sourceId: 'c-gate-fixe', sourcePort: 'pass', targetId: 'c-gate-ia', label: 'Critères OK' },
      { id: 'ce-4', sourceId: 'c-gate-fixe', sourcePort: 'fail', targetId: 'c-jur', label: 'Hors seuil' },
      { id: 'ce-5', sourceId: 'c-gate-ia', sourcePort: 'pass', targetId: 'c-sign', label: 'Conforme' },
      { id: 'ce-6', sourceId: 'c-gate-ia', sourcePort: 'fail', targetId: 'c-jur', label: 'Risque détecté' },
    ],
  },
  {
    id: 'tpl-incident',
    name: 'Tri & Réponse Incident Support',
    subtitle: 'Diagnostic IA avec gestion d’erreur et Zone d’essai de rédaction technique.',
    category: 'Support & IT',
    nodes: [
      {
        id: 'i-ticket',
        kind: 'Action fixe',
        title: 'Lecture ticket & historique client',
        summary: 'Charge le ticket Jira, le niveau de SLA et les incidents récents.',
        x: 340,
        y: 36,
        config: {
          sourceSystem: 'Jira Service Management',
          operationSummary: 'Enrichit le ticket avec le contrat SLA et les 5 derniers incidents.',
        },
      },
      {
        id: 'i-diag',
        kind: 'Action IA',
        title: 'Diagnostic & recherche base de connaissances',
        summary: 'Identifie la cause probable et les procédures de contournement.',
        x: 340,
        y: 214,
        config: {
          aiObjective: 'Comparer les symptômes aux articles Confluence validés et proposer une remédiation.',
          autonomyLevel: 'Prudent',
        },
      },
      {
        id: 'i-loop',
        kind: "Zone d'essai",
        title: "Zone d'essai — Procédure de résolution",
        summary: 'Vérifie l’absence de commandes risquées et la clarté des étapes.',
        x: 298,
        y: 396,
        config: {},
        loopData: {
          maxAttempts: 4,
          strategy: 'Agrégation',
          rememberPreviousRejections: true,
          items: [
            {
              id: 'il-write',
              kind: 'Action IA',
              title: 'Rédaction du guide pas-à-pas',
              summary: 'Formule la procédure de résolution adaptée au niveau de l’utilisateur.',
              config: {
                aiObjective: 'Rédiger des étapes numérotées sans jargon interne.',
                autonomyLevel: 'Équilibré',
              },
            },
            {
              id: 'il-sec',
              kind: 'Règle fixe',
              title: 'Sécurité des commandes',
              summary: 'Interdit toute manipulation destructive ou partage d’identifiants.',
              config: {
                ruleMode: 'Contrôles multiples',
                checklistRules: [
                  { id: 'is-1', label: 'Aucune donnée sensible exposée', enabled: true },
                  { id: 'is-2', label: 'Référence article KB citée', enabled: true },
                ],
                forbiddenWords: 'mot de passe en clair, désactiver le pare-feu',
              },
            },
            {
              id: 'il-clarity',
              kind: 'Jugement IA',
              title: 'Clarté & applicabilité',
              summary: 'Un utilisateur métier peut-il suivre la procédure sans blocage ?',
              config: {
                judgeInstruction: 'La procédure est-elle immédiatement applicable étape par étape ?',
                positiveOutcome: 'Validé',
                negativeOutcome: 'À clarifier',
              },
            },
          ],
        },
      },
      {
        id: 'i-reply',
        kind: 'Action fixe',
        title: 'Publication réponse sur le ticket',
        summary: 'Poste la réponse validée et passe le ticket en attente client.',
        x: 130,
        y: 866,
        config: {
          sourceSystem: 'Jira Service Management',
          operationSummary: 'Ajoute le commentaire public et met à jour le statut.',
        },
      },
      {
        id: 'i-n2',
        kind: 'Action humaine',
        title: 'Escalade Support Niveau 2',
        summary: 'Transfère le dossier en cas d’erreur diagnostic ou limite atteinte.',
        x: 560,
        y: 866,
        config: {
          humanQueue: 'Support Niveau 2 · Ingénierie',
          priority: 'Haute',
          slaLabel: 'Sous 30 min',
        },
      },
    ],
    edges: [
      { id: 'ie-1', sourceId: 'i-ticket', sourcePort: 'out', targetId: 'i-diag' },
      { id: 'ie-2', sourceId: 'i-diag', sourcePort: 'out', targetId: 'i-loop' },
      { id: 'ie-2-err', sourceId: 'i-diag', sourcePort: 'error', targetId: 'i-n2', label: 'Échec diagnostic' },
      { id: 'ie-3-ok', sourceId: 'i-loop', sourcePort: 'loop_valid', targetId: 'i-reply', label: 'Validé' },
      { id: 'ie-3-lim', sourceId: 'i-loop', sourcePort: 'loop_limit', targetId: 'i-n2', label: 'Limite atteinte' },
    ],
  },
];

/* ==================== AUTO-LAYOUT (LAYERED 2D DAG) ==================== */

export interface AutoLayoutOptions {
  readOnly?: boolean;
  measuredHeights?: Record<string, number>;
  horizontalGap?: number;
  verticalGap?: number;
  centerAxisX?: number;
  startY?: number;
}

function getPortHorizontalBias(port: PortId): number {
  switch (port) {
    case 'out':
    case 'pass':
    case 'loop_valid':
      return -70;
    case 'fail':
    case 'error':
    case 'loop_limit':
      return 140;
  }
}

export function autoLayoutGraph(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
  options?: AutoLayoutOptions
): WorkflowNode[] {
  if (nodes.length === 0) return nodes;

  const isReadOnly = options?.readOnly ?? false;
  const horizontalGap = options?.horizontalGap ?? 84;
  const verticalGap = options?.verticalGap ?? 86;
  const centerAxisX = options?.centerAxisX ?? 520;
  const startY = options?.startY ?? 40;
  const measuredHeights = options?.measuredHeights;

  const nodeIds = new Set(nodes.map((n) => n.id));
  const validEdges = edges.filter(
    (e) => nodeIds.has(e.sourceId) && nodeIds.has(e.targetId) && e.sourceId !== e.targetId
  );

  const incomingCount: Record<string, number> = {};
  const incomingEdges: Record<string, WorkflowEdge[]> = {};
  const outgoing: Record<string, WorkflowEdge[]> = {};
  const originalOrder: Record<string, number> = {};

  nodes.forEach((n, idx) => {
    incomingCount[n.id] = 0;
    incomingEdges[n.id] = [];
    outgoing[n.id] = [];
    originalOrder[n.id] = idx;
  });

  validEdges.forEach((e) => {
    incomingCount[e.targetId] = (incomingCount[e.targetId] ?? 0) + 1;
    incomingEdges[e.targetId]?.push(e);
    outgoing[e.sourceId]?.push(e);
  });

  // Assign layers via longest-path BFS from roots (guarantees parents always sit strictly above children)
  const layerMap: Record<string, number> = {};
  const queue: string[] = [];

  nodes.forEach((n) => {
    if (incomingCount[n.id] === 0) {
      layerMap[n.id] = 0;
      queue.push(n.id);
    }
  });

  // Fallback if graph has a cycle or all nodes have incoming edges
  const firstNode = nodes[0];
  if (queue.length === 0 && firstNode) {
    layerMap[firstNode.id] = 0;
    queue.push(firstNode.id);
  }

  let safety = 0;
  const maxLayerCap = Math.max(12, nodes.length);
  while (queue.length > 0 && safety < nodes.length * nodes.length + 200) {
    safety++;
    const curr = queue.shift()!;
    const currLayer = layerMap[curr] ?? 0;
    for (const edge of outgoing[curr] ?? []) {
      const nextLayer = currLayer + 1;
      const existingLayer = layerMap[edge.targetId];
      if (existingLayer === undefined || nextLayer > existingLayer) {
        layerMap[edge.targetId] = Math.min(nextLayer, maxLayerCap);
        queue.push(edge.targetId);
      }
    }
  }

  // Assign any disconnected nodes cleanly to layer 0
  nodes.forEach((n) => {
    if (layerMap[n.id] === undefined) {
      layerMap[n.id] = 0;
    }
  });

  // Group nodes by layer
  const layers: Record<number, WorkflowNode[]> = {};
  nodes.forEach((n) => {
    const l = layerMap[n.id] ?? 0;
    if (!layers[l]) layers[l] = [];
    layers[l].push(n);
  });

  const sortedLayerIndices = Object.keys(layers)
    .map(Number)
    .sort((a, b) => a - b);

  const getEffectiveDim = (n: WorkflowNode) => {
    const est = getNodeDimensions(n, { readOnly: isReadOnly });
    const measuredH = measuredHeights?.[n.id];
    return {
      width: est.width,
      height:
        measuredH !== undefined && measuredH > 0
          ? Math.max(est.height, Math.ceil(measuredH))
          : est.height,
    };
  };

  let currentY = startY;
  const positioned: Record<string, { x: number; y: number; width: number }> = {};

  for (const layerIdx of sortedLayerIndices) {
    const rawRow = layers[layerIdx];
    if (!rawRow) continue;

    // Order nodes in this layer by parent barycenter + semantic port bias
    // (keeps main/valid path on the left and error/rejection branches on the right without wire crossings)
    const row = [...rawRow].sort((a, b) => {
      if (layerIdx === 0) {
        return (originalOrder[a.id] ?? 0) - (originalOrder[b.id] ?? 0);
      }
      const scoreOf = (node: WorkflowNode) => {
        const inc = incomingEdges[node.id] ?? [];
        const placedParents = inc
          .map((e) => {
            const p = positioned[e.sourceId];
            if (!p) return null;
            return p.x + p.width / 2 + getPortHorizontalBias(e.sourcePort);
          })
          .filter((v): v is number => v !== null);
        if (placedParents.length === 0) {
          return centerAxisX + (originalOrder[node.id] ?? 0);
        }
        return (
          placedParents.reduce((sum, v) => sum + v, 0) / placedParents.length
        );
      };
      const diff = scoreOf(a) - scoreOf(b);
      if (Math.abs(diff) > 1) return diff;
      return (originalOrder[a.id] ?? 0) - (originalOrder[b.id] ?? 0);
    });

    const dims = row.map((n) => getEffectiveDim(n));
    const totalWidth =
      dims.reduce((sum, d) => sum + d.width, 0) +
      Math.max(0, row.length - 1) * horizontalGap;

    // For a single-node row with placed parents, gently align under parents' midpoint while keeping graph balanced
    let rowStartX = Math.round(centerAxisX - totalWidth / 2);
    if (row.length === 1) {
      const single = row[0]!;
      const inc = incomingEdges[single.id] ?? [];
      const parentCenters = inc
        .map((e) => {
          const p = positioned[e.sourceId];
          return p ? p.x + p.width / 2 : null;
        })
        .filter((v): v is number => v !== null);
      if (parentCenters.length > 0) {
        const avgParentCenter =
          parentCenters.reduce((sum, v) => sum + v, 0) / parentCenters.length;
        rowStartX = Math.round(avgParentCenter - totalWidth / 2);
      }
    }

    let cursorX = rowStartX;
    let maxRowHeight = 0;

    row.forEach((n, i) => {
      const dim = dims[i];
      if (!dim) return;
      positioned[n.id] = { x: cursorX, y: currentY, width: dim.width };
      cursorX += dim.width + horizontalGap;
      maxRowHeight = Math.max(maxRowHeight, dim.height);
    });

    currentY += maxRowHeight + verticalGap;
  }

  // Normalize horizontal coordinates so the leftmost node always has comfortable left padding (>= 48px)
  const allX = Object.values(positioned).map((p) => p.x);
  const minX = allX.length > 0 ? Math.min(...allX) : 48;
  const shiftX = minX < 48 ? 48 - minX : 0;

  return nodes.map((n) => {
    const pos = positioned[n.id];
    return {
      ...n,
      x: pos ? pos.x + shiftX : n.x,
      y: pos ? pos.y : n.y,
    };
  });
}

export const WORKFLOW_TEMPLATES: WorkflowTemplate[] = RAW_WORKFLOW_TEMPLATES.map(
  (tpl) => ({
    ...tpl,
    nodes: autoLayoutGraph(tpl.nodes, tpl.edges, { readOnly: true }),
  })
);

/* ==================== DYNAMIC GRAPH SIMULATOR ==================== */

export function buildDynamicSimulation(
  workflowTitle: string,
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
  mode: DynamicSimMode,
  overrides: Record<string, ForcedOutcome>
): WorkflowHistoryRun {
  const execPrefix = `EX-${Math.floor(10000 + Math.random() * 89999)}`;
  const now = new Date();
  const fmtClock = (offsetSec: number) => {
    const d = new Date(now.getTime() + offsetSec * 1000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(
      d.getMinutes()
    ).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  };
  const startedLabel = `Aujourd’hui · ${String(now.getHours()).padStart(
    2,
    '0'
  )}:${String(now.getMinutes()).padStart(2, '0')}`;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const incomingCounts = new Map<string, number>();
  nodes.forEach((n) => incomingCounts.set(n.id, 0));
  edges.forEach((e) => {
    incomingCounts.set(e.targetId, (incomingCounts.get(e.targetId) ?? 0) + 1);
  });

  // Pick start node: top-most root node (no incoming edges), else first node
  const roots = nodes
    .filter((n) => (incomingCounts.get(n.id) ?? 0) === 0)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const startNode = roots[0] ?? nodes[0];

  const events: SimTraceEvent[] = [];
  let sec = 0;
  let finalStatus: WorkflowHistoryRun['finalStatus'] = 'Terminé avec succès';
  let attemptsSummary: string | undefined;
  let errorBranchUsed = false;

  if (!startNode) {
    return {
      id: `wf-run-${Date.now()}`,
      workflowTitle,
      scenarioLabel: 'Canevas vide',
      startedAt: startedLabel,
      finalStatus: 'Arrêt sur erreur',
      stepsExecuted: 0,
      events: [],
    };
  }

  let currentId: string | null = startNode.id;
  let incomingEdgeId: string | undefined = undefined;
  const visitedGuard: Record<string, number> = {};
  let safetySteps = 0;

  while (currentId && safetySteps < 28) {
    safetySteps++;
    const node = nodeMap.get(currentId);
    if (!node) break;

    const visitCount = (visitedGuard[node.id] ?? 0) + 1;
    visitedGuard[node.id] = visitCount;
    if (visitCount > 2) break;

    const outgoingEdges = edges.filter((e) => e.sourceId === node.id);
    const forced = overrides[node.id] ?? 'auto';

    if (node.kind === "Zone d'essai" && node.loopData) {
      const ld = node.loopData;
      const maxAttempts = ld.maxAttempts;
      const gates = ld.items.filter(
        (it) => it.kind === 'Règle fixe' || it.kind === 'Jugement IA'
      );

      // Determine whether this loop succeeds or exhausts all attempts
      const forceFailLoop = mode === 'loop-limit' || forced === 'fail';
      const targetPassAttempt =
        gates.length === 0
          ? 1
          : Math.min(3, gates.length + 1);

      const willPass = !forceFailLoop && maxAttempts >= targetPassAttempt;
      const attemptsToRun = willPass ? targetPassAttempt : maxAttempts;

      for (let attempt = 1; attempt <= attemptsToRun; attempt++) {
        let attemptFailed = false;

        for (let idx = 0; idx < ld.items.length; idx++) {
          const item = ld.items[idx];
          if (!item) continue;
          const isGate =
            item.kind === 'Règle fixe' || item.kind === 'Jugement IA';

          if (!isGate) {
            events.push({
              id: `ev-${execPrefix}-${safetySteps}-a${attempt}-i${idx}`,
              nodeId: node.id,
              innerItemId: item.id,
              edgeId: attempt === 1 && idx === 0 ? incomingEdgeId : undefined,
              nodeTitle: item.title,
              nodeKind: item.kind,
              attempt,
              maxAttempts,
              outcome: 'info',
              decisionLabel: `Essai ${attempt}/${maxAttempts}`,
              justification:
                attempt === 1
                  ? `Exécution initiale dans « ${node.title} » : ${item.summary}`
                  : ld.rememberPreviousRejections
                    ? `Nouvelle tentative (${attempt}/${maxAttempts}) intégrant l’historique des refus précédents pour éviter les allers-retours.`
                    : `Nouvelle tentative (${attempt}/${maxAttempts}) générée à partir du dernier refus.`,
              timestamp: fmtClock((sec += 1)),
              technicalMetadata: {
                executionId: `${execPrefix}-L${attempt}-${idx + 1}`,
                modelVersion:
                  item.kind === 'Action IA' ? 'Gemini 2.5 Pro · 2026-11' : undefined,
                inputContext: {
                  loop: node.title,
                  attempt,
                  maxAttempts,
                  memoryEnabled: ld.rememberPreviousRejections,
                },
                durationMs: item.kind === 'Action IA' ? 760 : 120,
              },
            });
          } else {
            const gateIndex = gates.findIndex((g) => g.id === item.id);
            const itemOverride = overrides[item.id] ?? 'auto';
            let gatePasses = true;

            if (forceFailLoop || itemOverride === 'fail') {
              gatePasses = false;
            } else if (itemOverride === 'pass') {
              gatePasses = true;
            } else {
              // Realistic progressive correction across attempts
              gatePasses = attempt > gateIndex + 1 || attempt === targetPassAttempt;
            }

            events.push({
              id: `ev-${execPrefix}-${safetySteps}-a${attempt}-g${idx}`,
              nodeId: node.id,
              innerItemId: item.id,
              nodeTitle: item.title,
              nodeKind: item.kind,
              attempt,
              maxAttempts,
              outcome: gatePasses ? 'passed' : 'failed',
              decisionLabel: gatePasses
                ? item.config.positiveOutcome ?? 'Validé'
                : item.config.negativeOutcome ?? 'À corriger',
              justification: gatePasses
                ? `Contrôle satisfait à l’essai ${attempt}/${maxAttempts} : tous les critères de « ${item.title} » sont respectés.`
                : item.kind === 'Règle fixe'
                  ? `Blocage règle fixe à l’essai ${attempt}/${maxAttempts} : critère obligatoire manquant ou non conforme sur « ${item.title} ».`
                  : `Refus Jugement IA à l’essai ${attempt}/${maxAttempts} : « ${item.config.judgeInstruction ?? 'qualité insuffisante'} » — ajustement demandé.`,
              timestamp: fmtClock((sec += 1)),
              technicalMetadata: {
                executionId: `${execPrefix}-G${attempt}-${idx + 1}`,
                modelVersion:
                  item.kind === 'Jugement IA' ? 'Gemini 2.5 Pro · Juge' : undefined,
                inputContext: {
                  attempt,
                  strategy: ld.strategy,
                  verdict: gatePasses ? 'pass' : 'fail',
                },
                durationMs: item.kind === 'Jugement IA' ? 520 : 15,
                rulesEvaluated: item.config.checklistRules
                  ?.filter((r) => r.enabled)
                  .map((r) => r.label),
              },
            });

            if (!gatePasses) {
              attemptFailed = true;
              if (ld.strategy === 'Arrêt rapide') break;
            }
          }
        }

        if (!attemptFailed) {
          attemptsSummary = `Validé à l’essai ${attempt}/${maxAttempts}`;
          const validEdge = outgoingEdges.find((e) => e.sourcePort === 'loop_valid');
          currentId = validEdge?.targetId ?? null;
          incomingEdgeId = validEdge?.id;
          break;
        }

        if (attempt === attemptsToRun) {
          attemptsSummary = `Limite atteinte (${maxAttempts}/${maxAttempts})`;
          finalStatus = 'Escalade / Branche de secours';
          const limitEdge = outgoingEdges.find((e) => e.sourcePort === 'loop_limit');
          if (!limitEdge) {
            events.push({
              id: `ev-${execPrefix}-${safetySteps}-unwired`,
              nodeId: node.id,
              nodeTitle: node.title,
              nodeKind: node.kind,
              attempt: maxAttempts,
              maxAttempts,
              outcome: 'escalated',
              decisionLabel: 'Sortie orange non reliée',
              justification: `Budget épuisé (${maxAttempts}/${maxAttempts}), mais aucune étape de secours n’est reliée au port « Limite atteinte ».`,
              timestamp: fmtClock((sec += 1)),
              technicalMetadata: {
                executionId: `${execPrefix}-UNWIRED`,
                inputContext: { exitPort: 'loop_limit', connected: false },
                durationMs: 10,
              },
            });
            finalStatus = 'Arrêt sur erreur';
            currentId = null;
            incomingEdgeId = undefined;
          } else {
            currentId = limitEdge.targetId;
            incomingEdgeId = limitEdge.id;
          }
        }
      }
      continue;
    }

    // Standalone Gates (Règle fixe / Jugement IA)
    if (node.kind === 'Règle fixe' || node.kind === 'Jugement IA') {
      const failEdge = outgoingEdges.find((e) => e.sourcePort === 'fail');
      const passEdge = outgoingEdges.find((e) => e.sourcePort === 'pass');

      const shouldFail =
        forced === 'fail' ||
        (forced === 'auto' && mode === 'error-branch' && !errorBranchUsed && !!failEdge);

      if (shouldFail) errorBranchUsed = true;

      events.push({
        id: `ev-${execPrefix}-${safetySteps}`,
        nodeId: node.id,
        edgeId: incomingEdgeId,
        nodeTitle: node.title,
        nodeKind: node.kind,
        outcome: shouldFail ? 'failed' : 'passed',
        decisionLabel: shouldFail
          ? node.config.negativeOutcome ?? 'Refus / Rejet'
          : node.config.positiveOutcome ?? 'Validé',
        justification: shouldFail
          ? `Condition non satisfaite sur « ${node.title} » : aiguillage vers la branche de rejet${failEdge?.label ? ` (${failEdge.label})` : ''}.`
          : `Validation confirmée sur « ${node.title} » : poursuite sur la branche principale${passEdge?.label ? ` (${passEdge.label})` : ''}.`,
        timestamp: fmtClock((sec += 1)),
        technicalMetadata: {
          executionId: `${execPrefix}-${String(safetySteps).padStart(2, '0')}`,
          modelVersion:
            node.kind === 'Jugement IA' ? 'Gemini 2.5 Pro · Juge' : undefined,
          inputContext: {
            verdict: shouldFail ? 'fail' : 'pass',
            condition:
              node.config.conditionText ??
              node.config.judgeInstruction ??
              node.summary,
          },
          durationMs: node.kind === 'Jugement IA' ? 510 : 14,
        },
      });

      const chosenEdge = shouldFail ? failEdge : passEdge;
      if (shouldFail && !failEdge) {
        finalStatus = 'Arrêt sur erreur';
      } else if (shouldFail) {
        finalStatus = 'Escalade / Branche de secours';
      }
      currentId = chosenEdge?.targetId ?? null;
      incomingEdgeId = chosenEdge?.id;
      continue;
    }

    // Standard Actions (Action fixe, Action IA, Action humaine)
    const errEdge = outgoingEdges.find((e) => e.sourcePort === 'error');
    const nextEdge = outgoingEdges.find((e) => e.sourcePort === 'out');
    const shouldTriggerError =
      forced === 'fail' ||
      (forced === 'auto' && mode === 'error-branch' && !errorBranchUsed && !!errEdge);

    if (shouldTriggerError) errorBranchUsed = true;

    const outcome = shouldTriggerError
      ? 'failed'
      : node.kind === 'Action humaine'
        ? 'escalated'
        : 'passed';

    events.push({
      id: `ev-${execPrefix}-${safetySteps}`,
      nodeId: node.id,
      edgeId: incomingEdgeId,
      nodeTitle: node.title,
      nodeKind: node.kind,
      outcome,
      decisionLabel: shouldTriggerError
        ? 'Erreur détectée'
        : node.kind === 'Action humaine'
          ? 'Prise en charge humaine'
          : 'Exécuté',
      justification: shouldTriggerError
        ? `Incident détecté lors de « ${node.title} » : bascule vers la branche d’erreur${errEdge?.label ? ` (${errEdge.label})` : ''}.`
        : node.kind === 'Action humaine'
          ? `Dossier transféré vers « ${node.config.humanQueue ?? 'Équipe désignée'} » avec tout le contexte et l’historique.`
          : `${node.summary}`,
      timestamp: fmtClock((sec += 1)),
      technicalMetadata: {
        executionId: `${execPrefix}-${String(safetySteps).padStart(2, '0')}`,
        modelVersion:
          node.kind === 'Action IA' ? 'Gemini 2.5 Pro · 2026-11' : undefined,
        inputContext: {
          brickKind: node.kind,
          errorTriggered: shouldTriggerError,
          system: node.config.sourceSystem ?? node.config.humanQueue ?? 'ORCIA',
        },
        durationMs: node.kind === 'Action IA' ? 640 : 145,
      },
    });

    if (shouldTriggerError) {
      finalStatus = errEdge ? 'Escalade / Branche de secours' : 'Arrêt sur erreur';
      currentId = errEdge?.targetId ?? null;
      incomingEdgeId = errEdge?.id;
    } else {
      if (node.kind === 'Action humaine' && !nextEdge && finalStatus === 'Terminé avec succès') {
        finalStatus = 'Escalade / Branche de secours';
      }
      currentId = nextEdge?.targetId ?? null;
      incomingEdgeId = nextEdge?.id;
    }
  }

  const scenarioLabel =
    mode === 'nominal'
      ? 'Parcours nominal (validation)'
      : mode === 'loop-limit'
        ? 'Test limite d’essais (sortie de secours)'
        : 'Test branche d’erreur / refus';

  return {
    id: `wf-run-${Date.now()}`,
    workflowTitle,
    scenarioLabel,
    startedAt: startedLabel,
    finalStatus,
    stepsExecuted: events.length,
    attemptsSummary,
    events,
  };
}
