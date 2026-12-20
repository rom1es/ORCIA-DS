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
