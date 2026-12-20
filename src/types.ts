export type UserRole =
  | 'Administrateur de plateforme'
  | "Responsable d'Équipe"
  | 'Contributeur';

export type PlatformSection =
  | 'cockpit'
  | 'organization'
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
  | 'settings';

export type AppRoute =
  | { mode: 'platform'; section: PlatformSection }
  | { mode: 'space'; spaceId: string; section: SpaceSection };

export type SourceType = 'Dépôt Git' | 'Jira' | 'Confluence' | 'SharePoint';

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
  label: string;
  target: string;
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
  agentIds: string[];
  processIds: string[];
  version: string;
  globallyEnabled: boolean;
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

export type GlossaryScope = 'Organisation' | 'Équipe' | 'Espace';

export interface GlossaryTerm {
  id: string;
  term: string;
  definition: string;
  scope: GlossaryScope;
  teamName?: string;
  spaceId?: string;
  level: 'L1' | 'L2' | 'L3' | 'L4';
  updatedAt: string;
}

export interface GlossaryPromotionRequest {
  id: string;
  term: string;
  definition: string;
  sourceSpaceName: string;
  sourceTeamName: string;
  proposedBy: string;
  proposedAt: string;
  status: 'En attente' | 'Promu L3' | 'Refusé';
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
