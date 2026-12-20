export type WorkflowBrickKind =
  | 'Action fixe'
  | 'Action IA'
  | 'Règle fixe'
  | 'Jugement IA'
  | 'Action humaine'
  | "Zone d'essai";

export type LoopInnerKind =
  | 'Action IA'
  | 'Action fixe'
  | 'Règle fixe'
  | 'Jugement IA';

export type PortId =
  | 'out'
  | 'error'
  | 'pass'
  | 'fail'
  | 'loop_valid'
  | 'loop_limit';

export type LoopStrategy = 'Arrêt rapide' | 'Agrégation';

export interface RuleCheckItem {
  id: string;
  label: string;
  enabled: boolean;
}

export interface NodeBusinessConfig {
  /** Action fixe */
  sourceSystem?: string;
  operationSummary?: string;
  extractedFields?: string[];
  /** Action IA */
  aiObjective?: string;
  autonomyLevel?: 'Prudent' | 'Équilibré' | 'Créatif';
  /** Règle fixe */
  ruleMode?: 'Condition / Seuil' | 'Contrôles multiples';
  conditionText?: string;
  thresholdEur?: number;
  checklistRules?: RuleCheckItem[];
  forbiddenWords?: string;
  /** Jugement IA */
  judgeInstruction?: string;
  criteria?: string[];
  positiveOutcome?: string;
  negativeOutcome?: string;
  /** Action humaine */
  humanQueue?: string;
  priority?: 'Normale' | 'Haute' | 'Critique';
  slaLabel?: string;
  /** Shared error policy */
  errorBehavior?: string;
}

export interface LoopInnerItem {
  id: string;
  kind: LoopInnerKind;
  title: string;
  summary: string;
  config: NodeBusinessConfig;
}

export interface LoopContainerData {
  maxAttempts: number; // Strictly bounded 1..10
  strategy: LoopStrategy;
  rememberPreviousRejections: boolean;
  items: LoopInnerItem[];
}

export interface WorkflowNode {
  id: string;
  kind: WorkflowBrickKind;
  title: string;
  summary: string;
  x: number;
  y: number;
  config: NodeBusinessConfig;
  loopData?: LoopContainerData;
}

export interface WorkflowEdge {
  id: string;
  sourceId: string;
  sourcePort: PortId;
  targetId: string;
  label?: string;
}

export type WorkflowSelection =
  | { type: 'none' }
  | { type: 'node'; nodeId: string }
  | { type: 'loop-item'; nodeId: string; itemId: string }
  | { type: 'edge'; edgeId: string };

export interface WorkflowTemplate {
  id: string;
  name: string;
  subtitle: string;
  category: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export type DynamicSimMode = 'nominal' | 'loop-limit' | 'error-branch';

export type ForcedOutcome = 'auto' | 'pass' | 'fail';

export type SimStepOutcome = 'running' | 'passed' | 'failed' | 'escalated' | 'info';

export interface SimTraceEvent {
  id: string;
  nodeId: string;
  innerItemId?: string;
  edgeId?: string;
  nodeTitle: string;
  nodeKind: WorkflowBrickKind;
  attempt?: number;
  maxAttempts?: number;
  outcome: SimStepOutcome;
  decisionLabel: string;
  justification: string;
  timestamp: string;
  technicalMetadata: {
    executionId: string;
    modelVersion?: string;
    inputContext: Record<string, string | number | boolean>;
    durationMs: number;
    rulesEvaluated?: string[];
  };
}

export interface WorkflowHistoryRun {
  id: string;
  workflowTitle: string;
  scenarioLabel: string;
  startedAt: string;
  finalStatus: 'Terminé avec succès' | 'Escalade / Branche de secours' | 'Arrêt sur erreur';
  stepsExecuted: number;
  attemptsSummary?: string;
  events: SimTraceEvent[];
}

export type StepExecutionStatus =
  | 'completed'
  | 'running'
  | 'waiting'
  | 'error'
  | 'cancelled'
  | 'pending';

export interface ProcessStepLogEntry {
  time: string;
  level: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

export interface ProcessStepExecutionDetail {
  status: StepExecutionStatus;
  startedAt?: string;
  endedAt?: string;
  duration?: string;
  actor: string;
  summary: string;
  inputSummary?: string;
  outputSummary?: string;
  errorMessage?: string;
  attemptLabel?: string;
  logs: ProcessStepLogEntry[];
}

export interface StudioProcessSnapshot {
  version: number;
  publishedAt: string;
  publishedBy: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export interface StudioProcessDefinition {
  id: string;
  name: string;
  category: string;
  description: string;
  updatedAt: string;
  updatedBy: string;
  /** null = Brouillon (jamais publié) ; 1, 2, 3... = dernière version publiée */
  publishedVersion: number | null;
  publishedSnapshot: StudioProcessSnapshot | null;
  draftNodes: WorkflowNode[];
  draftEdges: WorkflowEdge[];
  hasUnpublishedChanges: boolean;
  /** true = processus désactivé depuis le Studio (non lançable dans Travail) */
  disabled?: boolean;
  disabledAt?: string;
  disabledBy?: string;
}

export type ProcessExecutionStatus =
  | 'En cours'
  | 'En attente'
  | 'Terminé'
  | 'Erreur'
  | 'Annulé';

export interface ProcessStepMilestone {
  nodeId: string;
  stepTitle: string;
  /** Format ISO YYYY-MM-DD */
  dueDate: string;
}

export interface ProcessLaunchPayload {
  /** Titre libre d'une ligne propre à cette instance d'exécution */
  instanceTitle?: string;
  context: string;
  ticketUrl?: string;
  documentationUrl?: string;
  /** Obligatoire — format ISO YYYY-MM-DD */
  targetEndDate: string;
  stepMilestones: ProcessStepMilestone[];
}

export interface ProcessExecutionInstance {
  id: string;
  processId: string;
  processName: string;
  /** Titre personnalisé saisi lors du lancement de cette instance */
  instanceTitle?: string;
  category: string;
  spaceId: string;
  /** Numéro de version figé au démarrage de l'exécution */
  version: number;
  status: ProcessExecutionStatus;
  currentStepId: string | null;
  currentStepLabel: string;
  completedStepsCount: number;
  totalStepsCount: number;
  startedAt: string;
  endedAt: string | null;
  triggeredBy: string;
  contextLabel?: string;
  ticketUrl?: string;
  documentationUrl?: string;
  /** Date de fin souhaitée (YYYY-MM-DD) */
  targetEndDate?: string;
  /** Jalons cibles associés à certaines étapes */
  stepMilestones?: ProcessStepMilestone[];
  /** Copie figée du graphe au moment du lancement (non modifiée par les publications ultérieures) */
  snapshotNodes: WorkflowNode[];
  snapshotEdges: WorkflowEdge[];
  stepDetails: Record<string, ProcessStepExecutionDetail>;
}
