export type UserRole =
  | 'Administrateur de plateforme'
  | "Responsable d'Équipe"
  | 'Contributeur';

export type PlatformSection =
  | 'cockpit'
  | 'organization'
  | 'glossary'
  | 'finops'
  | 'admin'
  | 'help';

export type SpaceSection =
  | 'assistant'
  | 'processes'
  | 'reviews'
  | 'deliverables'
  | 'sources'
  | 'agents'
  | 'glossary'
  | 'packs'
  | 'process-studio'
  | 'settings';

export type AppRoute =
  | { mode: 'platform'; section: PlatformSection }
  | { mode: 'space'; spaceId: string; section: SpaceSection };

export type SourceType =
  | 'Dépôt Git'
  | 'Jira'
  | 'Confluence'
  | 'SharePoint'
  | 'Schéma SQL';

export type SourceNature =
  | 'Connaissances'
  | 'Backlog & Tickets'
  | 'Code & Contrats'
  | 'Schémas SQL';

export interface SpaceMember {
  id: string;
  name: string;
  initials: string;
  role: string;
  email: string;
}

export interface SpaceSource {
  id: string;
  type: SourceType;
  nature: SourceNature;
  label: string;
  connector?: string;
  target: string;
  targetRef?: string;
  syncMode: 'Sonde 24h' | 'Temps réel' | 'Webhook' | 'Manuel';
  freshnessStatus: 'À jour' | 'En pause' | 'Non connecté';
  freshnessDetail?: string;
  referentStatus?: 'ok' | 'renewal_required';
  gitNexusStatus?: 'Indexé' | 'En pause' | 'N/A';
  gitNexusDetail?: string;
  connected: boolean;
  lastSync?: string;
  documentsCount?: number;
}

export interface Space {
  id: string;
  name: string;
  isPersonal: boolean;
  billingTeam: string | null; // null for personal space
  description: string;
  activePackIds: string[];
  sources: SpaceSource[];
  members: SpaceMember[];
}

export interface Pack {
  id: string;
  name: string;
  category: string;
  description: string;
  requiredSources: SourceType[];
  sourceDescriptions?: string[];
  origin?: 'Système' | 'Organisation';
  priority?: number;
  connectorMode?: 'Connecteur optionnel libre' | 'Connecteurs requis';
  agentIds: string[];
  processIds: string[];
  version: string;
  globallyEnabled: boolean;
}

export interface BuiltinPackRuntime {
  id: string;
  tier: 'TIER_1_REACT' | 'TIER_2_WEBVIEW';
  runtimeId: string;
  scopes: string;
}

export interface FederatedResource {
  id: string;
  name: string;
  kind: 'Agent' | 'Compétence' | 'Connecteur' | 'Modèle';
  packName: string;
  scope: string;
  status: 'Actif' | 'Disponible';
}

export interface Agent {
  id: string;
  slug: string;
  name: string;
  packId: string;
  roleTitle: string;
  description: string;
  capabilities: string[];
  suggestedPrompt: string;
}

export interface ProcessDef {
  id: string;
  name: string;
  packId: string;
  description: string;
  estimatedDuration: string;
  requiresHumanGate: boolean;
  outputType: string;
}

export type RunStatus = 'Terminé' | 'En attente de revue' | 'En cours' | 'Erreur';

export interface ProcessRun {
  id: string;
  processId: string;
  processName: string;
  spaceId: string;
  spaceName: string;
  initiatedBy: string;
  startedAt: string;
  timeframe: '24h' | '7j';
  duration: string;
  status: RunStatus;
  summary: string;
}

export type ReviewStatus = 'En attente' | 'Approuvée' | 'Corrections demandées';

export interface ReviewGate {
  id: string;
  spaceId: string;
  spaceName: string;
  title: string;
  processName: string;
  requestedBy: string;
  requestedAt: string;
  status: ReviewStatus;
  impactSummary: string;
  artifactTitle: string;
  excerpt: string;
  decidedBy?: string;
}

export interface Deliverable {
  id: string;
  spaceId: string;
  title: string;
  type: string;
  sourceProcess: string;
  updatedAt: string;
  author: string;
  status: 'Validé' | 'En revue' | 'Brouillon';
  summary: string;
  contentPreview: string;
}

export type GlossaryLevel = 'L1' | 'L2' | 'L3' | 'L4';

export type GlossaryScope = 'Organisation' | 'Direction' | 'Équipe' | 'Espace';

export interface GlossaryTerm {
  id: string;
  term: string;
  definition: string;
  scope: GlossaryScope;
  directionName?: string;
  teamName?: string;
  spaceId?: string;
  level: GlossaryLevel;
  updatedAt: string;
}

export interface GlossaryPromotionRequest {
  id: string;
  term: string;
  definition: string;
  sourceLevel: GlossaryLevel;
  targetLevel: GlossaryLevel;
  sourceScopeLabel: string;
  targetScopeLabel: string;
  sourceSpaceName: string;
  sourceTeamName: string;
  targetDirectionName?: string;
  targetTeamName?: string;
  proposedBy: string;
  proposedAt: string;
  status: 'En attente' | 'Promu' | 'Refusé';
}

export interface ChatCitation {
  type: 'source' | 'glossary';
  label: string;
  detail: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  content: string;
  timestamp: string;
  thinkingSeconds?: number;
  agentSlug?: string;
  citations?: ChatCitation[];
  isStreaming?: boolean;
}

export interface ChatThread {
  id: string;
  spaceId: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface PlatformSettings {
  activeModelName: string;
  toolCallingEnabled: boolean;
  embeddingsConfigured: boolean;
}

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'info' | 'success' | 'warning';
}

export interface OrgTeam {
  id: string;
  name: string;
  lead: string;
  membersCount: number;
  spacesCount: number;
  monthlyBudgetEur: number;
  monthlySpendEur: number;
}

export type OrgUnitKind = 'Direction / BU' | 'Pôle / Sous-BU' | 'ÉQUIPE';

export interface OrgUnit {
  id: string;
  name: string;
  slug: string;
  kind: OrgUnitKind;
  parentId: string | null;
  leadName?: string;
  leadEmail?: string;
  membersCount: number;
  spacesCount: number;
  finopsActive: boolean;
  billingTeamName?: string;
}

export interface PlatformAccount {
  id: string;
  name: string;
  email: string;
  status: 'Actif' | 'Suspendu';
  roles: string[];
  attachmentLabel?: string;
}

export interface SecOpsException {
  id: string;
  scopeName: string;
  ruleType: 'Isolation de périmètre' | 'Restriction d’action' | 'Dérogation ciblée';
  summary: string;
  owner: string;
  expiresAt: string;
}
