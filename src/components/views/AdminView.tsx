import React, { useMemo, useState } from 'react';
import {
  OrciaAlertBanner,
  OrciaButton,
  OrciaDataCard,
  OrciaDialog,
  OrciaIcon,
  OrciaInput,
  OrciaIntegratedPageHeader,
  OrciaPasswordInput,
  OrciaSelect,
  OrciaSpinner,
  OrciaSwitch,
  OrciaTabStrip,
  OrciaTextarea,
  OrciaTooltip,
  StatusBadge,
} from '../../design-system';
import type { OrciaIconName } from '../../design-system';
import {
  OrciaOptionCard,
  OrciaOptionCardGroup,
} from '../../proposals/primitives/OrciaOptionCard';
import { PasswordResetIcon } from '../../proposals/icons/PasswordResetIcon';
import {
  Pack,
  PlatformAccount,
  PlatformSettings,
  SecOpsException,
  SourceType,
  Space,
} from '../../types';
import {
  INITIAL_PLATFORM_ACCOUNTS,
  INITIAL_SECOPS_EXCEPTIONS,
  PLATFORM_ROLES_MATRIX,
} from '../../data/mockData';

export interface AdminViewProps {
  settings: PlatformSettings;
  packs: Pack[];
  spaces: Space[];
  onUpdateSettings: (updates: Partial<PlatformSettings>) => void;
  onToggleGlobalPack: (packId: string) => void;
  onToggleSpacePack: (spaceId: string, packId: string) => void;
  onCreatePack?: (pack: Pack) => void;
  onMarkMcpTested: () => void;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'warning') => void;
}

type AdminTab = 'accounts' | 'auth' | 'models' | 'connectors' | 'packs';
type AccountFilter = 'all' | 'active' | 'suspended' | 'privileged';

type AuthLoginMode = 'local' | 'oidc';
type LocalMfaPolicy = 'disabled' | 'email_smtp' | 'totp';

type ModelProvider = 'anthropic' | 'openai' | 'mistral' | 'gemini' | 'ollama';
type ModelUsage = 'chat' | 'embeddings';
type CognitiveTier = 'simple' | 'standard' | 'deep' | 'auto';
type ReasoningEffort = 'fast' | 'balanced' | 'thorough';
type AuthMethod = 'api_key' | 'bearer' | 'none';
type ToolCallingMode = 'auto' | 'enabled' | 'disabled';

interface ConfiguredAiModel {
  id: string;
  label: string;
  provider: ModelProvider;
  usage: ModelUsage;
  tier?: CognitiveTier;
  effort: ReasoningEffort;
  modelId: string;
  fallbackModelId?: string;
  baseUrl: string;
  authMethod: AuthMethod;
  toolCalling: ToolCallingMode;
  status: 'connected' | 'untested';
  latencyMs?: number;
}

type EnterpriseConnectorType =
  | 'GitLab Entreprise'
  | 'GitHub Enterprise'
  | 'Jira Cloud'
  | 'Confluence'
  | 'Serveur E-mail (SMTP)';

type EnterpriseAuthMode = 'oauth2_delegated' | 'service_account' | 'api_token';

interface EnterpriseConnector {
  id: string;
  type: EnterpriseConnectorType;
  name: string;
  baseUrl: string;
  authMode: EnterpriseAuthMode;
  hasSecret: boolean;
  status: 'connected' | 'untested' | 'testing';
  latencyMs?: number;
}

interface ExternalMcpServer {
  id: string;
  name: string;
  endpoint: string;
  authorizedPlatform: boolean;
  status: 'ok' | 'untested' | 'testing';
  latencyMs?: number;
  detectedTools: string[];
}

interface PinnedMcpApp {
  id: string;
  uri: string;
  tools: string[];
  sha256Short: string;
  pinnedAt: string;
}

const PROVIDER_META: Record<
  ModelProvider,
  {
    label: string;
    defaultUrl: string;
    chatModels: string[];
    embeddingModels: string[];
    supportsEmbeddings: boolean;
  }
> = {
  anthropic: {
    label: 'Anthropic (Claude)',
    defaultUrl: 'https://api.anthropic.com/v1',
    chatModels: ['claude-3-7-sonnet-20250219', 'claude-3-5-haiku-20241022'],
    embeddingModels: [],
    supportsEmbeddings: false,
  },
  openai: {
    label: 'OpenAI',
    defaultUrl: 'https://api.openai.com/v1',
    chatModels: ['gpt-4.1', 'gpt-4.1-mini', 'o3-mini'],
    embeddingModels: ['text-embedding-3-large', 'text-embedding-3-small'],
    supportsEmbeddings: true,
  },
  mistral: {
    label: 'Mistral AI',
    defaultUrl: 'https://api.mistral.ai/v1',
    chatModels: ['mistral-large-latest', 'mistral-small-latest'],
    embeddingModels: ['mistral-embed'],
    supportsEmbeddings: true,
  },
  gemini: {
    label: 'Google Gemini',
    defaultUrl: 'https://generativelanguage.googleapis.com/v1beta',
    chatModels: ['gemini-2.5-pro', 'gemini-2.5-flash'],
    embeddingModels: ['gemini-embedding-001'],
    supportsEmbeddings: true,
  },
  ollama: {
    label: 'Ollama / vLLM (Local)',
    defaultUrl: 'http://ollama.interne:11434/v1',
    chatModels: ['llama3.3:70b', 'qwen2.5-coder:32b'],
    embeddingModels: ['nomic-embed-text', 'bge-m3'],
    supportsEmbeddings: true,
  },
};

const COGNITIVE_TIERS: {
  key: CognitiveTier;
  label: string;
  hint: string;
  icon: OrciaIconName;
}[] = [
  {
    key: 'simple',
    label: 'Simple',
    hint: 'Tri rapide, résumés courts et tâches légères',
    icon: 'lightning',
  },
  {
    key: 'standard',
    label: 'Standard',
    hint: 'Usage quotidien équilibré dans Mon Assistant',
    icon: 'sparkles',
  },
  {
    key: 'deep',
    label: 'Approfondi',
    hint: 'Architecture, revues complexes et workflows longs',
    icon: 'brain',
  },
  {
    key: 'auto',
    label: 'Automatique',
    hint: 'Sélection adaptative du modèle selon la demande',
    icon: 'slidersHorizontal',
  },
];

const INITIAL_CONFIGURED_MODELS: ConfiguredAiModel[] = [
  {
    id: 'mdl-gemini-std',
    label: 'Gemini 2.5 Pro (Standard)',
    provider: 'gemini',
    usage: 'chat',
    tier: 'standard',
    effort: 'balanced',
    modelId: 'gemini-2.5-pro',
    fallbackModelId: 'gemini-2.5-flash',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    authMethod: 'api_key',
    toolCalling: 'auto',
    status: 'connected',
    latencyMs: 142,
  },
  {
    id: 'mdl-claude-deep',
    label: 'Claude 3.7 Sonnet (Approfondi)',
    provider: 'anthropic',
    usage: 'chat',
    tier: 'deep',
    effort: 'thorough',
    modelId: 'claude-3-7-sonnet-20250219',
    baseUrl: 'https://api.anthropic.com/v1',
    authMethod: 'api_key',
    toolCalling: 'auto',
    status: 'connected',
    latencyMs: 218,
  },
  {
    id: 'mdl-gemini-fast',
    label: 'Gemini 2.5 Flash (Simple)',
    provider: 'gemini',
    usage: 'chat',
    tier: 'simple',
    effort: 'fast',
    modelId: 'gemini-2.5-flash',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    authMethod: 'api_key',
    toolCalling: 'auto',
    status: 'connected',
    latencyMs: 76,
  },
];

const INITIAL_ENTERPRISE_CONNECTORS: EnterpriseConnector[] = [
  {
    id: 'ent-gitlab',
    type: 'GitLab Entreprise',
    name: 'GitLab Core Groupe',
    baseUrl: 'https://gitlab.groupe-horizon.interne',
    authMode: 'oauth2_delegated',
    hasSecret: true,
    status: 'connected',
    latencyMs: 44,
  },
  {
    id: 'ent-jira',
    type: 'Jira Cloud',
    name: 'Jira Produit & Ingénierie',
    baseUrl: 'https://horizon.atlassian.net',
    authMode: 'service_account',
    hasSecret: true,
    status: 'connected',
    latencyMs: 68,
  },
];

const INITIAL_MCP_SERVERS: ExternalMcpServer[] = [
  {
    id: 'mcp-gitlab',
    name: 'Serveur MCP · GitLab Entreprise',
    endpoint: 'https://mcp.interne/gitlab/v1',
    authorizedPlatform: true,
    status: 'untested',
    detectedTools: ['read_merge_requests', 'get_file_tree', 'search_commits'],
  },
  {
    id: 'mcp-jira',
    name: 'Serveur MCP · Jira Cloud',
    endpoint: 'https://mcp.interne/jira/v1',
    authorizedPlatform: true,
    status: 'untested',
    detectedTools: ['search_issues', 'get_epic_roadmap', 'draft_comment'],
  },
  {
    id: 'mcp-confluence',
    name: 'Serveur MCP · Confluence',
    endpoint: 'https://mcp.interne/confluence/v1',
    authorizedPlatform: false,
    status: 'untested',
    detectedTools: ['search_pages', 'read_space_tree'],
  },
];

const INITIAL_PINNED_APPS: PinnedMcpApp[] = [
  {
    id: 'app-1',
    uri: 'ui://horizon/finops-audit-widget',
    tools: ['read_metrics', 'export_csv'],
    sha256Short: 'sha256:9f4a…c21e',
    pinnedAt: '12/11/2026',
  },
];

function getRoleBadgeTone(roleName: string): 'cobalt' | 'emerald' {
  if (
    roleName.includes('Administrateur') ||
    roleName.includes('Sécurité') ||
    roleName.includes('SecOps')
  ) {
    return 'cobalt';
  }
  return 'emerald';
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first) return 'OR';
  if (parts.length === 1 || !last) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

function getAuthModeLabel(mode: EnterpriseAuthMode): string {
  switch (mode) {
    case 'oauth2_delegated':
      return 'OAuth2 utilisateur (délégué)';
    case 'service_account':
      return 'Compte de service';
    case 'api_token':
      return 'Jeton API dédié';
  }
}

function getEffortLabel(effort: ReasoningEffort): string {
  switch (effort) {
    case 'fast':
      return 'Rapide';
    case 'balanced':
      return 'Équilibré';
    case 'thorough':
      return 'Approfondi';
  }
}

function getTierLabel(tier?: CognitiveTier): string {
  if (!tier) return 'Indexation';
  return COGNITIVE_TIERS.find((t) => t.key === tier)?.label ?? tier;
}

export function AdminView({
  settings,
  packs,
  spaces,
  onUpdateSettings,
  onToggleGlobalPack,
  onToggleSpacePack,
  onCreatePack,
  onMarkMcpTested,
  onNotify,
}: AdminViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('accounts');

  /* ---------------- TAB 1: ACCOUNTS & SECOPS ---------------- */
  const [accountSearch, setAccountSearch] = useState('');
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('all');
  const [accounts, setAccounts] = useState<PlatformAccount[]>(
    INITIAL_PLATFORM_ACCOUNTS
  );
  const [secOpsExceptions, setSecOpsExceptions] = useState<SecOpsException[]>(
    INITIAL_SECOPS_EXCEPTIONS
  );
  const [secOpsExpanded, setSecOpsExpanded] = useState(false);
  const [rolesMatrixOpen, setRolesMatrixOpen] = useState(false);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [accName, setAccName] = useState('');
  const [accEmail, setAccEmail] = useState('');
  const [accStatus, setAccStatus] = useState<'Actif' | 'Suspendu'>('Actif');
  const [accRoles, setAccRoles] = useState<string[]>(['Contributeur']);
  const [accAttachment, setAccAttachment] = useState('');

  const [resetTargetAccount, setResetTargetAccount] =
    useState<PlatformAccount | null>(null);

  const [secOpsModalOpen, setSecOpsModalOpen] = useState(false);
  const [secScopeName, setSecScopeName] = useState('Portail Client');
  const [secRuleType, setSecRuleType] = useState<SecOpsException['ruleType']>(
    'Isolation de périmètre'
  );
  const [secSummary, setSecSummary] = useState('');
  const [secExpiresAt, setSecExpiresAt] = useState('Permanent');

  /* ---------------- TAB 2: AUTHENTICATION ---------------- */
  const [savedAuthPolicy, setSavedAuthPolicy] = useState({
    loginMode: 'local' as AuthLoginMode,
    localMfa: 'totp' as LocalMfaPolicy,
    oidcIssuer: 'https://sso.groupe-horizon.fr/realms/orcia',
    oidcClientId: 'orcia-platform-web',
    oidcGroupSync: true,
    tokenRotation90d: true,
    nominativeGit: true,
  });
  const [authLoginMode, setAuthLoginMode] = useState<AuthLoginMode>('local');
  const [localMfaPolicy, setLocalMfaPolicy] = useState<LocalMfaPolicy>('totp');
  const [oidcIssuer, setOidcIssuer] = useState(
    'https://sso.groupe-horizon.fr/realms/orcia'
  );
  const [oidcClientId, setOidcClientId] = useState('orcia-platform-web');
  const [oidcGroupSync, setOidcGroupSync] = useState(true);
  const [tokenRotation90d, setTokenRotation90d] = useState(true);
  const [nominativeGit, setNominativeGit] = useState(true);
  const [oidcTesting, setOidcTesting] = useState(false);
  const [oidcVerified, setOidcVerified] = useState(false);

  const authIsDirty =
    authLoginMode !== savedAuthPolicy.loginMode ||
    localMfaPolicy !== savedAuthPolicy.localMfa ||
    oidcIssuer !== savedAuthPolicy.oidcIssuer ||
    oidcClientId !== savedAuthPolicy.oidcClientId ||
    oidcGroupSync !== savedAuthPolicy.oidcGroupSync ||
    tokenRotation90d !== savedAuthPolicy.tokenRotation90d ||
    nominativeGit !== savedAuthPolicy.nominativeGit;

  /* ---------------- TAB 3: AI MODELS ---------------- */
  const [models, setModels] = useState<ConfiguredAiModel[]>(
    INITIAL_CONFIGURED_MODELS
  );
  const [testingModelId, setTestingModelId] = useState<string | null>(null);
  const [quickConfigExpanded, setQuickConfigExpanded] = useState(false);
  const [defaultAutoTierModelId, setDefaultAutoTierModelId] = useState<string>(
    'mdl-gemini-std'
  );

  // Connect / Edit Model Dialog
  const [modelModalOpen, setModelModalOpen] = useState(false);
  const [editingModelId, setEditingModelId] = useState<string | null>(null);
  const [mProvider, setMProvider] = useState<ModelProvider>('anthropic');
  const [mUsage, setMUsage] = useState<ModelUsage>('chat');
  const [mTier, setMTier] = useState<CognitiveTier>('standard');
  const [mEffort, setMEffort] = useState<ReasoningEffort>('balanced');
  const [mLabel, setMLabel] = useState('');
  const [mModelId, setMModelId] = useState<string>(
    PROVIDER_META.anthropic.chatModels[0] ?? 'claude-3-7-sonnet-20250219'
  );
  const [mFallbackId, setMFallbackId] = useState('');
  const [mBaseUrl, setMBaseUrl] = useState(PROVIDER_META.anthropic.defaultUrl);
  const [mAuthMethod, setMAuthMethod] = useState<AuthMethod>('api_key');
  const [mApiKey, setMApiKey] = useState('');
  const [mToolCalling, setMToolCalling] = useState<ToolCallingMode>('auto');
  const [mAdvancedOpen, setMAdvancedOpen] = useState(false);
  const [mSavingAndTesting, setMSavingAndTesting] = useState(false);

  /* ---------------- TAB 4: CONNECTORS ---------------- */
  const [connectorSearch, setConnectorSearch] = useState('');
  const [enterpriseConnectors, setEnterpriseConnectors] = useState<
    EnterpriseConnector[]
  >(INITIAL_ENTERPRISE_CONNECTORS);
  const [connectorModalOpen, setConnectorModalOpen] = useState(false);
  const [editingConnectorId, setEditingConnectorId] = useState<string | null>(
    null
  );
  const [cType, setCType] = useState<EnterpriseConnectorType>(
    'GitLab Entreprise'
  );
  const [cName, setCName] = useState('');
  const [cBaseUrl, setCBaseUrl] = useState('');
  const [cAuthMode, setCAuthMode] =
    useState<EnterpriseAuthMode>('oauth2_delegated');
  const [cSecret, setCSecret] = useState('');

  // External MCP Servers
  const [mcpServers, setMcpServers] = useState<ExternalMcpServer[]>(
    INITIAL_MCP_SERVERS
  );
  const [newMcpUrl, setNewMcpUrl] = useState('');
  const [probingNewMcp, setProbingNewMcp] = useState(false);

  // MCP Apps (Advanced integrity pinning)
  const [mcpAppsExpanded, setMcpAppsExpanded] = useState(false);
  const [pinnedApps, setPinnedApps] = useState<PinnedMcpApp[]>(
    INITIAL_PINNED_APPS
  );
  const [newAppUri, setNewAppUri] = useState('');
  const [newAppTools, setNewAppTools] = useState('');

  /* ---------------- TAB 5: PACKS MÉTIERS ---------------- */
  const [packSearch, setPackSearch] = useState('');
  const [targetScopeId, setTargetScopeId] = useState<string>('platform');
  const [selectedPackDetail, setSelectedPackDetail] = useState<Pack | null>(
    null
  );
  const [importExportModalOpen, setImportExportModalOpen] = useState(false);
  const [exportSpaceId, setExportSpaceId] = useState<string>(
    spaces[0]?.id ?? 'space-personal'
  );
  const [importFileName, setImportFileName] = useState<string>(
    'pack-qualite-produit-v1.2.zip'
  );
  const [composeModalOpen, setComposeModalOpen] = useState(false);
  const [composeName, setComposeName] = useState('');
  const [composeCategory, setComposeCategory] = useState('Ingénierie logicielle');
  const [composeDescription, setComposeDescription] = useState('');
  const [composeSources, setComposeSources] = useState<SourceType[]>([
    'Dépôt Git',
  ]);

  /* ---------------- DERIVED COMPUTATIONS ---------------- */
  const hasSmtpConnector = useMemo(
    () =>
      enterpriseConnectors.some((c) => c.type === 'Serveur E-mail (SMTP)'),
    [enterpriseConnectors]
  );

  const filteredAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    return accounts.filter((a) => {
      if (accountFilter === 'active' && a.status !== 'Actif') return false;
      if (accountFilter === 'suspended' && a.status !== 'Suspendu') return false;
      if (
        accountFilter === 'privileged' &&
        !a.roles.some(
          (r) =>
            r.includes('Administrateur') ||
            r.includes('SecOps') ||
            r.includes('Direction')
        )
      ) {
        return false;
      }
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.roles.some((r) => r.toLowerCase().includes(q)) ||
        (a.attachmentLabel ?? '').toLowerCase().includes(q)
      );
    });
  }, [accounts, accountSearch, accountFilter]);

  const modelByTier = useMemo(() => {
    const map: Partial<Record<CognitiveTier, ConfiguredAiModel>> = {};
    models
      .filter((m) => m.usage === 'chat' && m.tier)
      .forEach((m) => {
        if (m.tier && !map[m.tier]) {
          map[m.tier] = m;
        }
      });
    if (!map.auto && defaultAutoTierModelId) {
      const autoModel = models.find((m) => m.id === defaultAutoTierModelId);
      if (autoModel) map.auto = autoModel;
    }
    return map;
  }, [models, defaultAutoTierModelId]);

  const filteredEnterpriseConnectors = useMemo(() => {
    const q = connectorSearch.trim().toLowerCase();
    if (!q) return enterpriseConnectors;
    return enterpriseConnectors.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.type.toLowerCase().includes(q) ||
        c.baseUrl.toLowerCase().includes(q)
    );
  }, [enterpriseConnectors, connectorSearch]);

  const filteredMcpServers = useMemo(() => {
    const q = connectorSearch.trim().toLowerCase();
    if (!q) return mcpServers;
    return mcpServers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.endpoint.toLowerCase().includes(q) ||
        s.detectedTools.some((t) => t.toLowerCase().includes(q))
    );
  }, [mcpServers, connectorSearch]);

  const filteredPacks = useMemo(() => {
    const q = packSearch.trim().toLowerCase();
    if (!q) return packs;
    return packs.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.version.toLowerCase().includes(q)
    );
  }, [packs, packSearch]);

  const activeTargetSpace = useMemo(
    () =>
      targetScopeId === 'platform'
        ? null
        : spaces.find((s) => s.id === targetScopeId) ?? null,
    [targetScopeId, spaces]
  );

  /* ---------------- HANDLERS: ACCOUNTS ---------------- */
  const openCreateAccountModal = () => {
    setEditingAccountId(null);
    setAccName('');
    setAccEmail('');
    setAccStatus('Actif');
    setAccRoles(['Contributeur']);
    setAccAttachment('Équipe : Équipe Produit Alpha');
    setAccountModalOpen(true);
  };

  const openEditAccountModal = (account: PlatformAccount) => {
    setEditingAccountId(account.id);
    setAccName(account.name);
    setAccEmail(account.email);
    setAccStatus(account.status);
    setAccRoles(account.roles);
    setAccAttachment(account.attachmentLabel ?? '');
    setAccountModalOpen(true);
  };

  const toggleRoleSelection = (roleName: string) => {
    setAccRoles((prev) =>
      prev.includes(roleName)
        ? prev.length > 1
          ? prev.filter((r) => r !== roleName)
          : prev
        : [...prev, roleName]
    );
  };

  const handleSaveAccount = () => {
    const cleanName = accName.trim();
    const cleanEmail = accEmail.trim();
    if (!cleanName || !cleanEmail) return;

    if (editingAccountId) {
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === editingAccountId
            ? {
                ...a,
                name: cleanName,
                email: cleanEmail,
                status: accStatus,
                roles: accRoles,
                attachmentLabel: accAttachment.trim() || undefined,
              }
            : a
        )
      );
      onNotify?.(`Compte « ${cleanName} » mis à jour.`, 'success');
    } else {
      const next: PlatformAccount = {
        id: `acc-${Date.now()}`,
        name: cleanName,
        email: cleanEmail,
        status: accStatus,
        roles: accRoles,
        attachmentLabel: accAttachment.trim() || undefined,
      };
      setAccounts((prev) => [next, ...prev]);
      onNotify?.(`Compte « ${cleanName} » créé.`, 'success');
    }
    setAccountModalOpen(false);
  };

  const handleConfirmResetPassword = () => {
    if (!resetTargetAccount) return;
    onNotify?.(
      `Lien de réinitialisation envoyé à ${resetTargetAccount.email}.`,
      'success'
    );
    setResetTargetAccount(null);
  };

  const handleDeleteAccount = (account: PlatformAccount) => {
    setAccounts((prev) => prev.filter((a) => a.id !== account.id));
    onNotify?.(`Compte « ${account.name} » retiré de l’annuaire.`, 'warning');
  };

  const handleAddSecOpsException = () => {
    if (!secSummary.trim()) return;
    const next: SecOpsException = {
      id: `sec-${Date.now()}`,
      scopeName: secScopeName,
      ruleType: secRuleType,
      summary: secSummary.trim(),
      owner: 'Camille Laurent',
      expiresAt: secExpiresAt.trim() || 'Permanent',
    };
    setSecOpsExceptions((prev) => [next, ...prev]);
    setSecSummary('');
    setSecExpiresAt('Permanent');
    setSecOpsModalOpen(false);
    setSecOpsExpanded(true);
    onNotify?.(
      `Règle SecOps ajoutée sur « ${next.scopeName} ».`,
      'success'
    );
  };

  /* ---------------- HANDLERS: AUTH ---------------- */
  const handleSaveAuthPolicy = () => {
    setSavedAuthPolicy({
      loginMode: authLoginMode,
      localMfa: localMfaPolicy,
      oidcIssuer,
      oidcClientId,
      oidcGroupSync,
      tokenRotation90d,
      nominativeGit,
    });
    onNotify?.(
      authLoginMode === 'oidc'
        ? 'Politique enregistrée : connexion SSO d’entreprise (OIDC) active.'
        : `Politique enregistrée : comptes locaux (${
            localMfaPolicy === 'totp'
              ? 'double authentification TOTP'
              : localMfaPolicy === 'email_smtp'
                ? 'code par e-mail SMTP'
                : 'mot de passe uniquement'
          }).`,
      'success'
    );
  };

  const handleResetAuthPolicy = () => {
    setAuthLoginMode(savedAuthPolicy.loginMode);
    setLocalMfaPolicy(savedAuthPolicy.localMfa);
    setOidcIssuer(savedAuthPolicy.oidcIssuer);
    setOidcClientId(savedAuthPolicy.oidcClientId);
    setOidcGroupSync(savedAuthPolicy.oidcGroupSync);
    setTokenRotation90d(savedAuthPolicy.tokenRotation90d);
    setNominativeGit(savedAuthPolicy.nominativeGit);
  };

  const handleTestOidcDiscovery = () => {
    if (!oidcIssuer.trim()) return;
    setOidcTesting(true);
    window.setTimeout(() => {
      setOidcTesting(false);
      setOidcVerified(true);
      onNotify?.(
        'Métadonnées OIDC (.well-known/openid-configuration) vérifiées avec succès.',
        'success'
      );
    }, 500);
  };

  /* ---------------- HANDLERS: AI MODELS ---------------- */
  const openConnectModelModal = (preset?: {
    tier?: CognitiveTier;
    usage?: ModelUsage;
    model?: ConfiguredAiModel;
  }) => {
    if (preset?.model) {
      const m = preset.model;
      setEditingModelId(m.id);
      setMProvider(m.provider);
      setMUsage(m.usage);
      setMTier(m.tier ?? 'standard');
      setMEffort(m.effort);
      setMLabel(m.label);
      setMModelId(m.modelId);
      setMFallbackId(m.fallbackModelId ?? '');
      setMBaseUrl(m.baseUrl);
      setMAuthMethod(m.authMethod);
      setMApiKey('');
      setMToolCalling(m.toolCalling);
      setMAdvancedOpen(false);
      setModelModalOpen(true);
      return;
    }

    const defaultProvider: ModelProvider =
      preset?.usage === 'embeddings' ? 'gemini' : 'anthropic';
    const usage: ModelUsage = preset?.usage ?? 'chat';
    const meta = PROVIDER_META[defaultProvider];
    const suggestedModel =
      usage === 'embeddings'
        ? (meta.embeddingModels[0] ?? '')
        : (meta.chatModels[0] ?? '');

    setEditingModelId(null);
    setMProvider(defaultProvider);
    setMUsage(usage);
    setMTier(preset?.tier ?? 'standard');
    setMEffort(
      preset?.tier === 'simple'
        ? 'fast'
        : preset?.tier === 'deep'
          ? 'thorough'
          : 'balanced'
    );
    setMLabel('');
    setMModelId(suggestedModel);
    setMFallbackId('');
    setMBaseUrl(meta.defaultUrl);
    setMAuthMethod('api_key');
    setMApiKey('');
    setMToolCalling('auto');
    setMAdvancedOpen(false);
    setModelModalOpen(true);
  };

  const handleSelectProvider = (provider: ModelProvider) => {
    const meta = PROVIDER_META[provider];
    setMProvider(provider);
    setMBaseUrl(meta.defaultUrl);
    setMAuthMethod(provider === 'ollama' ? 'none' : 'api_key');

    const effectiveUsage: ModelUsage =
      mUsage === 'embeddings' && !meta.supportsEmbeddings ? 'chat' : mUsage;
    setMUsage(effectiveUsage);
    setMModelId(
      effectiveUsage === 'embeddings'
        ? (meta.embeddingModels[0] ?? '')
        : (meta.chatModels[0] ?? '')
    );
  };

  const handleSelectUsage = (usage: ModelUsage) => {
    if (usage === 'embeddings' && !PROVIDER_META[mProvider].supportsEmbeddings) {
      return;
    }
    setMUsage(usage);
    const meta = PROVIDER_META[mProvider];
    setMModelId(
      usage === 'embeddings'
        ? (meta.embeddingModels[0] ?? '')
        : (meta.chatModels[0] ?? '')
    );
  };

  const commitModelSave = (tested: boolean) => {
    const cleanModelId = mModelId.trim();
    if (!cleanModelId) return;
    const cleanLabel =
      mLabel.trim() ||
      `${cleanModelId} (${mUsage === 'embeddings' ? 'Indexation' : getTierLabel(mTier)})`;
    const latency = tested ? 95 + Math.floor(Math.random() * 90) : undefined;

    if (editingModelId) {
      setModels((prev) =>
        prev.map((m) =>
          m.id === editingModelId
            ? {
                ...m,
                label: cleanLabel,
                provider: mProvider,
                usage: mUsage,
                tier: mUsage === 'chat' ? mTier : undefined,
                effort: mEffort,
                modelId: cleanModelId,
                fallbackModelId: mFallbackId.trim() || undefined,
                baseUrl: mBaseUrl.trim() || PROVIDER_META[mProvider].defaultUrl,
                authMethod: mAuthMethod,
                toolCalling: mToolCalling,
                status: tested ? 'connected' : m.status,
                latencyMs: latency ?? m.latencyMs,
              }
            : m
        )
      );
      onNotify?.(
        tested
          ? `Modèle « ${cleanLabel} » testé (${latency} ms) et mis à jour.`
          : `Modèle « ${cleanLabel} » mis à jour.`,
        'success'
      );
    } else {
      const created: ConfiguredAiModel = {
        id: `mdl-${Date.now()}`,
        label: cleanLabel,
        provider: mProvider,
        usage: mUsage,
        tier: mUsage === 'chat' ? mTier : undefined,
        effort: mEffort,
        modelId: cleanModelId,
        fallbackModelId: mFallbackId.trim() || undefined,
        baseUrl: mBaseUrl.trim() || PROVIDER_META[mProvider].defaultUrl,
        authMethod: mAuthMethod,
        toolCalling: mToolCalling,
        status: tested ? 'connected' : 'untested',
        latencyMs: latency,
      };
      setModels((prev) => [created, ...prev]);

      if (mUsage === 'embeddings' && !settings.embeddingsConfigured) {
        onUpdateSettings({ embeddingsConfigured: true });
      }
      if (mUsage === 'chat' && mTier === 'standard') {
        onUpdateSettings({ activeModelName: cleanLabel });
      }
      onNotify?.(
        tested
          ? `Modèle « ${cleanLabel} » vérifié (${latency} ms) et connecté.`
          : `Modèle « ${cleanLabel} » enregistré (non testé).`,
        'success'
      );
    }

    setModelModalOpen(false);
  };

  const handleSaveAndTestModel = () => {
    setMSavingAndTesting(true);
    window.setTimeout(() => {
      setMSavingAndTesting(false);
      commitModelSave(true);
    }, 520);
  };

  const handleTestExistingModel = (model: ConfiguredAiModel) => {
    setTestingModelId(model.id);
    window.setTimeout(() => {
      const latency = 85 + Math.floor(Math.random() * 110);
      setModels((prev) =>
        prev.map((m) =>
          m.id === model.id
            ? { ...m, status: 'connected', latencyMs: latency }
            : m
        )
      );
      setTestingModelId(null);
      onNotify?.(
        `Connectivité vérifiée pour « ${model.label} » (${latency} ms).`,
        'success'
      );
    }, 450);
  };

  const handleDeleteModel = (model: ConfiguredAiModel) => {
    const remaining = models.filter((m) => m.id !== model.id);
    setModels(remaining);
    if (
      model.usage === 'embeddings' &&
      !remaining.some((m) => m.usage === 'embeddings')
    ) {
      onUpdateSettings({ embeddingsConfigured: false });
    }
    onNotify?.(`Modèle « ${model.label} » déconnecté.`, 'info');
  };

  /* ---------------- HANDLERS: CONNECTORS ---------------- */
  const openAddConnectorModal = (presetType?: EnterpriseConnectorType) => {
    setEditingConnectorId(null);
    setCType(presetType ?? 'GitLab Entreprise');
    setCName('');
    setCBaseUrl(
      presetType === 'Serveur E-mail (SMTP)' ? 'smtp://mail.groupe-horizon.fr:587' : ''
    );
    setCAuthMode(
      presetType === 'Serveur E-mail (SMTP)' ? 'api_token' : 'oauth2_delegated'
    );
    setCSecret('');
    setConnectorModalOpen(true);
  };

  const openEditConnectorModal = (conn: EnterpriseConnector) => {
    setEditingConnectorId(conn.id);
    setCType(conn.type);
    setCName(conn.name);
    setCBaseUrl(conn.baseUrl);
    setCAuthMode(conn.authMode);
    setCSecret('');
    setConnectorModalOpen(true);
  };

  const handleSaveEnterpriseConnector = () => {
    const cleanName = cName.trim();
    const cleanUrl = cBaseUrl.trim();
    if (!cleanName || !cleanUrl) return;

    if (editingConnectorId) {
      setEnterpriseConnectors((prev) =>
        prev.map((c) =>
          c.id === editingConnectorId
            ? {
                ...c,
                type: cType,
                name: cleanName,
                baseUrl: cleanUrl,
                authMode: cAuthMode,
                hasSecret: c.hasSecret || cSecret.trim().length > 0,
              }
            : c
        )
      );
      onNotify?.(`Connecteur « ${cleanName} » mis à jour.`, 'success');
    } else {
      const created: EnterpriseConnector = {
        id: `ent-${Date.now()}`,
        type: cType,
        name: cleanName,
        baseUrl: cleanUrl,
        authMode: cAuthMode,
        hasSecret: cSecret.trim().length > 0,
        status: 'connected',
        latencyMs: 52,
      };
      setEnterpriseConnectors((prev) => [created, ...prev]);
      onNotify?.(`Connecteur « ${cleanName} » enregistré et prêt.`, 'success');
    }
    setConnectorModalOpen(false);
  };

  const handleTestEnterpriseConnector = (conn: EnterpriseConnector) => {
    setEnterpriseConnectors((prev) =>
      prev.map((c) => (c.id === conn.id ? { ...c, status: 'testing' } : c))
    );
    window.setTimeout(() => {
      const latency = 34 + Math.floor(Math.random() * 58);
      setEnterpriseConnectors((prev) =>
        prev.map((c) =>
          c.id === conn.id
            ? { ...c, status: 'connected', latencyMs: latency }
            : c
        )
      );
      onNotify?.(
        `Connecteur « ${conn.name} » opérationnel (${latency} ms).`,
        'success'
      );
    }, 420);
  };

  const handleDeleteEnterpriseConnector = (conn: EnterpriseConnector) => {
    setEnterpriseConnectors((prev) => prev.filter((c) => c.id !== conn.id));
    onNotify?.(`Connecteur « ${conn.name} » supprimé.`, 'warning');
  };

  const handleTestMcpServer = (serverId: string) => {
    setMcpServers((prev) =>
      prev.map((s) => (s.id === serverId ? { ...s, status: 'testing' } : s))
    );
    window.setTimeout(() => {
      const latency = 36 + Math.floor(Math.random() * 62);
      setMcpServers((prev) =>
        prev.map((s) =>
          s.id === serverId
            ? { ...s, status: 'ok', latencyMs: latency }
            : s
        )
      );
      onMarkMcpTested();
      onNotify?.(`Serveur MCP joignable (${latency} ms) — outils vérifiés.`, 'success');
    }, 450);
  };

  const handleProbeAndAddMcpServer = () => {
    const cleanUrl = newMcpUrl.trim();
    if (!cleanUrl) return;
    setProbingNewMcp(true);
    window.setTimeout(() => {
      const latency = 42 + Math.floor(Math.random() * 48);
      const hostLabel = cleanUrl
        .replace(/^https?:\/\//i, '')
        .replace(/^mcp:\/\//i, '')
        .split('/')[0];
      const created: ExternalMcpServer = {
        id: `mcp-${Date.now()}`,
        name: `Serveur MCP · ${hostLabel || 'Externe'}`,
        endpoint: cleanUrl,
        authorizedPlatform: true,
        status: 'ok',
        latencyMs: latency,
        detectedTools: ['list_resources', 'query_context', 'run_check'],
      };
      setMcpServers((prev) => [created, ...prev]);
      setNewMcpUrl('');
      setProbingNewMcp(false);
      onMarkMcpTested();
      onNotify?.(
        `Serveur MCP détecté (${created.detectedTools.length} outils · ${latency} ms) et ajouté.`,
        'success'
      );
    }, 520);
  };

  const handlePinMcpApp = () => {
    const cleanUri = newAppUri.trim();
    if (!cleanUri) return;
    const tools = newAppTools
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const shortHash = `sha256:${Math.random().toString(16).slice(2, 6)}…${Math.random()
      .toString(16)
      .slice(2, 6)}`;
    setPinnedApps((prev) => [
      {
        id: `app-${Date.now()}`,
        uri: cleanUri,
        tools: tools.length > 0 ? tools : ['read_only'],
        sha256Short: shortHash,
        pinnedAt: 'À l’instant',
      },
      ...prev,
    ]);
    setNewAppUri('');
    setNewAppTools('');
    onNotify?.(`Empreinte SHA-256 épinglée pour « ${cleanUri} ».`, 'success');
  };

  /* ---------------- HANDLERS: PACKS MÉTIERS ---------------- */
  const handleTogglePackForTargetScope = (pack: Pack) => {
    if (targetScopeId === 'platform') {
      onToggleGlobalPack(pack.id);
    } else {
      onToggleSpacePack(targetScopeId, pack.id);
    }
  };

  const handleExportSpacePack = () => {
    const sp = spaces.find((s) => s.id === exportSpaceId);
    onNotify?.(
      `Archive assainie générée pour « ${sp?.name ?? 'Espace'} » (.zip prêt au téléchargement).`,
      'success'
    );
    setImportExportModalOpen(false);
  };

  const handleImportPackArchive = () => {
    if (!importFileName.trim()) return;
    const baseName = importFileName
      .replace(/\.(zip|ya?ml)$/i, '')
      .replace(/[-_]+/g, ' ');
    const importedPack: Pack = {
      id: `pack-import-${Date.now()}`,
      name: `Pack ${baseName.charAt(0).toUpperCase()}${baseName.slice(1)}`,
      category: 'Import déclaratif',
      description: `Pack importé depuis l’archive ${importFileName} et validé par le contrôle d’intégrité.`,
      requiredSources: ['Confluence'],
      origin: 'Organisation',
      connectorMode: 'Connecteur optionnel libre',
      agentIds: ['agent-synthetiseur-doc'],
      processIds: ['proc-maj-doc'],
      version: '1.0.0',
      globallyEnabled: true,
    };
    onCreatePack?.(importedPack);
    onNotify?.(
      `Archive « ${importFileName} » importée et publiée au catalogue.`,
      'success'
    );
    setImportExportModalOpen(false);
  };

  const handleComposePack = () => {
    if (!composeName.trim() || !composeDescription.trim()) return;
    const created: Pack = {
      id: `pack-custom-${Date.now()}`,
      name: composeName.trim(),
      category: composeCategory,
      description: composeDescription.trim(),
      requiredSources: composeSources,
      origin: 'Organisation',
      connectorMode:
        composeSources.length > 0
          ? 'Connecteurs requis'
          : 'Connecteur optionnel libre',
      agentIds: ['agent-architecte-api'],
      processIds: ['proc-spec-fonctionnelle'],
      version: '1.0.0',
      globallyEnabled: true,
    };
    onCreatePack?.(created);
    setComposeName('');
    setComposeDescription('');
    setComposeSources(['Dépôt Git']);
    setComposeModalOpen(false);
    onNotify?.(`Pack « ${created.name} » composé et publié au catalogue.`, 'success');
  };

  /* ---------------- HEADER ACTIONS PER TAB (MAX 1 PRIMARY CTA) ---------------- */
  const headerSecondaryActions = useMemo(() => {
    if (activeTab === 'accounts') {
      return (
        <OrciaButton
          variant="secondary"
          size="sm"
          onClick={() => setRolesMatrixOpen(true)}
        >
          <OrciaIcon name="document" size={14} />
          <span>Matrice des 7 rôles</span>
        </OrciaButton>
      );
    }
    if (activeTab === 'packs') {
      return (
        <OrciaButton
          variant="secondary"
          size="sm"
          onClick={() => setImportExportModalOpen(true)}
        >
          <OrciaIcon name="folder" size={14} />
          <span>Importer / Exporter</span>
        </OrciaButton>
      );
    }
    return undefined;
  }, [activeTab]);

  const headerPrimaryAction = useMemo(() => {
    switch (activeTab) {
      case 'accounts':
        return (
          <OrciaButton
            variant="primary"
            size="sm"
            onClick={openCreateAccountModal}
          >
            <OrciaIcon name="userPlus" size={14} />
            <span>Nouveau compte</span>
          </OrciaButton>
        );
      case 'models':
        return (
          <OrciaButton
            variant="primary"
            size="sm"
            onClick={() => openConnectModelModal()}
          >
            <OrciaIcon name="plus" size={14} />
            <span>Connecter un modèle</span>
          </OrciaButton>
        );
      case 'connectors':
        return (
          <OrciaButton
            variant="primary"
            size="sm"
            onClick={() => openAddConnectorModal()}
          >
            <OrciaIcon name="plus" size={14} />
            <span>Ajouter un connecteur</span>
          </OrciaButton>
        );
      case 'packs':
        return (
          <OrciaButton
            variant="primary"
            size="sm"
            onClick={() => setComposeModalOpen(true)}
          >
            <OrciaIcon name="plus" size={14} />
            <span>Composer un pack</span>
          </OrciaButton>
        );
      case 'auth':
      default:
        return undefined;
    }
  }, [activeTab]);

  const totalConnectorsCount = enterpriseConnectors.length + mcpServers.length;

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      <OrciaIntegratedPageHeader
        icon="shield"
        title="Administration de la plateforme"
        subtitle="Gérez les comptes et habilitations, l’authentification, les modèles IA, les connecteurs externes et les packs métiers."
        contextBadge={<StatusBadge label="Administrateur" tone="cobalt" />}
        secondaryActions={headerSecondaryActions}
        primaryAction={headerPrimaryAction}
        tabs={
          <OrciaTabStrip<AdminTab>
            ariaLabel="Sections Administration"
            variant="underline"
            activeTabId={activeTab}
            onSelectTab={(tab) => setActiveTab(tab)}
            tabs={[
              {
                key: 'accounts',
                label: 'Comptes & Habilitations',
                icon: 'settings.iam',
                count: accounts.length,
              },
              {
                key: 'auth',
                label: 'Authentification',
                icon: 'settings.auth',
              },
              {
                key: 'models',
                label: 'Modèles IA',
                icon: 'settings.models',
                count: models.length,
              },
              {
                key: 'connectors',
                label: 'Connecteurs',
                icon: 'settings.connectors',
                count: totalConnectorsCount,
              },
              {
                key: 'packs',
                label: 'Packs Métiers',
                icon: 'settings.packs',
                count: packs.length,
              },
            ]}
          />
        }
      />

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto space-y-5">
          {/* ============================================================
              TAB 1 — COMPTES & HABILITATIONS
             ============================================================ */}
          {activeTab === 'accounts' && (
            <>
              <OrciaDataCard
                title="Annuaire des comptes & attribution des rôles"
                subtitle="Gérez les utilisateurs, leurs rôles officiels et leur rattachement aux directions ou équipes."
                icon="settings.iam"
                metaBadge={
                  <StatusBadge
                    label={`${filteredAccounts.length} / ${accounts.length}`}
                    tone="neutral"
                    monospace
                  />
                }
              >
                {/* Search + Quick Filter Pills */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-[var(--color-border)]">
                  <div className="relative flex-1 min-w-[240px] max-w-md">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-muted-foreground)] pointer-events-none">
                      <OrciaIcon name="search" size={14} />
                    </span>
                    <OrciaInput
                      value={accountSearch}
                      onChange={(e) => setAccountSearch(e.target.value)}
                      placeholder="Rechercher un nom, un e-mail, un rôle ou une équipe…"
                      className="w-full pl-9 pr-8 text-xs"
                    />
                    {accountSearch.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setAccountSearch('')}
                        aria-label="Effacer la recherche"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                      >
                        <OrciaIcon name="close" size={12} />
                      </button>
                    )}
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    role="group"
                    aria-label="Filtrer les comptes"
                  >
                    {(
                      [
                        { id: 'all', label: 'Tous' },
                        { id: 'active', label: 'Actifs' },
                        { id: 'suspended', label: 'Suspendus' },
                        { id: 'privileged', label: 'Admins & Direction' },
                      ] as const
                    ).map((f) => {
                      const active = accountFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setAccountFilter(f.id)}
                          className={`px-2.5 py-1 rounded-[var(--radius-sm)] text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-[var(--color-tab-active-bg)] text-[var(--color-tab-active-fg)] border-[var(--color-tab-active-border)]'
                              : 'bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border-[var(--color-border)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)]'
                          }`}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {filteredAccounts.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <p className="text-sm font-medium text-[var(--color-foreground)]">
                      Aucun compte ne correspond à ces critères
                    </p>
                    <p className="text-xs text-[var(--color-muted-foreground)]">
                      Ajustez votre recherche ou réinitialisez les filtres.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto -mx-5 px-5">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--color-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                          <th className="py-2.5 pr-4">Utilisateur</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Statut</th>
                          <th className="py-2.5 px-4">Rôles attribués</th>
                          <th className="py-2.5 px-4">Rattachement</th>
                          <th className="py-2.5 pl-4 text-right whitespace-nowrap">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)] text-xs">
                        {filteredAccounts.map((account) => (
                          <tr
                            key={account.id}
                            className="hover:bg-[var(--color-surface-hover)]/60 transition-colors"
                          >
                            <td className="py-3 pr-4">
                              <div className="flex items-center gap-2.5">
                                <span className="w-8 h-8 rounded-full bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)] border border-[var(--color-badge-cobalt-border)] text-[11px] font-semibold flex items-center justify-center shrink-0">
                                  {getInitials(account.name)}
                                </span>
                                <div className="min-w-0">
                                  <div className="font-semibold text-[var(--color-foreground)] truncate">
                                    {account.name}
                                  </div>
                                  <div className="font-mono text-[11px] text-[var(--color-muted-foreground)] truncate">
                                    {account.email}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <StatusBadge
                                label={account.status}
                                tone={
                                  account.status === 'Actif'
                                    ? 'emerald'
                                    : 'neutral'
                                }
                              />
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {account.roles.map((r) => (
                                  <StatusBadge
                                    key={r}
                                    label={r}
                                    tone={getRoleBadgeTone(r)}
                                  />
                                ))}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-[var(--color-muted-foreground)]">
                              {account.attachmentLabel ?? 'Plateforme entière'}
                            </td>
                            <td className="py-3 pl-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1">
                                <OrciaTooltip content="Réinitialiser le mot de passe">
                                  <button
                                    type="button"
                                    onClick={() => setResetTargetAccount(account)}
                                    aria-label={`Réinitialiser le mot de passe de ${account.name}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-primary-cobalt)] hover:border-[var(--color-primary-cobalt)]/50 transition-colors"
                                  >
                                    <PasswordResetIcon size={15} />
                                  </button>
                                </OrciaTooltip>
                                <OrciaTooltip content="Modifier le compte">
                                  <button
                                    type="button"
                                    onClick={() => openEditAccountModal(account)}
                                    aria-label={`Modifier ${account.name}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-foreground)] hover:border-[var(--color-border-focus)] transition-colors"
                                  >
                                    <OrciaIcon name="pen" size={14} />
                                  </button>
                                </OrciaTooltip>
                                <OrciaTooltip content="Supprimer le compte">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAccount(account)}
                                    aria-label={`Supprimer ${account.name}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-stale-crimson)] hover:border-[var(--color-stale-crimson)]/50 transition-colors"
                                  >
                                    <OrciaIcon name="trash" size={14} />
                                  </button>
                                </OrciaTooltip>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </OrciaDataCard>

              {/* Collapsible SecOps Exceptions Panel */}
              <section className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-[var(--radius-lg)] overflow-hidden shadow-[var(--shadow-card)]">
                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setSecOpsExpanded((prev) => !prev)}
                    className="flex items-start gap-2.5 text-left flex-1 min-w-[260px]"
                    aria-expanded={secOpsExpanded}
                  >
                    <span className="mt-0.5 text-[var(--color-muted-foreground)] shrink-0">
                      <OrciaIcon
                        name={secOpsExpanded ? 'chevronDown' : 'chevronRight'}
                        size={15}
                      />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--color-foreground)]">
                          Exceptions & isolation de périmètre
                        </span>
                        <StatusBadge label="Gouvernance SecOps" tone="amber" />
                        <StatusBadge
                          label={`${secOpsExceptions.length} règle${
                            secOpsExceptions.length > 1 ? 's' : ''
                          }`}
                          tone="cobalt"
                          monospace
                        />
                      </div>
                      <p className="text-xs text-[var(--color-muted-foreground)]">
                        Isolez un espace confidentiel, restreignez une action sensible ou accordez une dérogation temporaire.
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <OrciaButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setSecOpsModalOpen(true)}
                    >
                      <OrciaIcon name="plus" size={13} />
                      <span>Ajouter une règle</span>
                    </OrciaButton>
                    <OrciaButton
                      variant="ghost"
                      size="sm"
                      onClick={() => setSecOpsExpanded((prev) => !prev)}
                    >
                      {secOpsExpanded ? 'Replier' : 'Consulter'}
                    </OrciaButton>
                  </div>
                </div>

                {secOpsExpanded && (
                  <div className="border-t border-[var(--color-border)] overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                          <th className="py-2.5 px-5 whitespace-nowrap">Périmètre</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Nature</th>
                          <th className="py-2.5 px-4">Règle appliquée</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Responsable</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Échéance</th>
                          <th className="py-2.5 px-5 text-right whitespace-nowrap">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)] text-xs">
                        {secOpsExceptions.map((rule) => (
                          <tr
                            key={rule.id}
                            className="hover:bg-[var(--color-surface-hover)]/60 transition-colors"
                          >
                            <td className="py-3 px-5 whitespace-nowrap font-semibold text-[var(--color-foreground)]">
                              <div className="flex items-center gap-2">
                                <span className="text-[var(--color-arbitration-amber)]">
                                  <OrciaIcon name="shield" size={14} />
                                </span>
                                <span>{rule.scopeName}</span>
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <StatusBadge
                                label={rule.ruleType}
                                tone={
                                  rule.ruleType === 'Isolation de périmètre'
                                    ? 'amber'
                                    : rule.ruleType === 'Restriction d’action'
                                      ? 'crimson'
                                      : 'cobalt'
                                }
                              />
                            </td>
                            <td className="py-3 px-4 text-[var(--color-muted-foreground)] leading-relaxed">
                              {rule.summary}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                              {rule.owner}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                              {rule.expiresAt}
                            </td>
                            <td className="py-3 px-5 text-right whitespace-nowrap">
                              <OrciaTooltip content="Retirer cette règle">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSecOpsExceptions((prev) =>
                                      prev.filter((r) => r.id !== rule.id)
                                    );
                                    onNotify?.(
                                      `Règle SecOps retirée sur « ${rule.scopeName} ».`,
                                      'info'
                                    );
                                  }}
                                  aria-label={`Supprimer la règle sur ${rule.scopeName}`}
                                  className="w-7 h-7 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-stale-crimson)] hover:border-[var(--color-stale-crimson)]/50 transition-colors"
                                >
                                  <OrciaIcon name="trash" size={13} />
                                </button>
                              </OrciaTooltip>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {/* ============================================================
              TAB 2 — AUTHENTIFICATION
             ============================================================ */}
          {activeTab === 'auth' && (
            <div className="max-w-5xl space-y-5">
              <OrciaDataCard
                title="Politique de connexion de la plateforme"
                subtitle="Choisissez comment vos collaborateurs s’identifient sur ORCIA. Un seul mode principal est actif à la fois."
                icon="settings.auth"
                metaBadge={
                  <StatusBadge
                    label={
                      savedAuthPolicy.loginMode === 'oidc'
                        ? 'SSO OIDC actif'
                        : 'Comptes locaux actifs'
                    }
                    tone="emerald"
                  />
                }
                footer={
                  <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                    <div className="flex items-center gap-2 text-xs">
                      {authIsDirty ? (
                        <StatusBadge
                          label="Modifications non enregistrées"
                          tone="amber"
                        />
                      ) : (
                        <StatusBadge
                          label="Politique enregistrée et appliquée"
                          tone="emerald"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {authIsDirty && (
                        <OrciaButton
                          variant="secondary"
                          size="sm"
                          onClick={handleResetAuthPolicy}
                        >
                          Annuler les modifications
                        </OrciaButton>
                      )}
                      <OrciaButton
                        variant="primary"
                        size="sm"
                        disabled={!authIsDirty}
                        disabledReason="Aucune modification en attente d’enregistrement"
                        onClick={handleSaveAuthPolicy}
                      >
                        <OrciaIcon name="check" size={14} />
                        <span>Enregistrer la politique</span>
                      </OrciaButton>
                    </div>
                  </div>
                }
              >
                <div className="space-y-6">
                  {/* Step 1: Exclusive Login Mode */}
                  <div className="space-y-2.5">
                    <div
                      id="admin-auth-login-mode-label"
                      className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]"
                    >
                      1. Mode de connexion des utilisateurs
                    </div>
                    <OrciaOptionCardGroup<AuthLoginMode>
                      value={authLoginMode}
                      onValueChange={setAuthLoginMode}
                      ariaLabelledBy="admin-auth-login-mode-label"
                      testId="admin-auth-login-mode-group"
                      className="grid grid-cols-1 md:grid-cols-2 gap-3"
                    >
                      <OrciaOptionCard
                        value="local"
                        icon="lock"
                        title="Comptes locaux ORCIA"
                        description="Les utilisateurs se connectent avec leur adresse e-mail professionnelle et un mot de passe géré dans ORCIA. Le bouton SSO est masqué."
                      />
                      <OrciaOptionCard
                        value="oidc"
                        icon="shield"
                        title="SSO d’entreprise exclusif (OIDC)"
                        badge={<StatusBadge label="Recommandé" tone="emerald" />}
                        description="Connexion unique via votre fournisseur d’identité (Okta, Entra ID, Keycloak…). Le formulaire local et la 2FA locale sont automatiquement masqués."
                      />
                    </OrciaOptionCardGroup>
                  </div>

                  {/* Step 2: Conditional Section */}
                  {authLoginMode === 'local' ? (
                    <div className="space-y-3 pt-2 border-t border-[var(--color-border)]">
                      <div className="space-y-0.5">
                        <div
                          id="admin-auth-local-mfa-label"
                          className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]"
                        >
                          2. Vérification en deux étapes (code à 6 chiffres)
                        </div>
                        <p className="text-xs text-[var(--color-muted-foreground)]">
                          Appliquée à tous les comptes locaux après saisie du mot de passe.
                        </p>
                      </div>

                      <OrciaOptionCardGroup<LocalMfaPolicy>
                        value={localMfaPolicy}
                        onValueChange={setLocalMfaPolicy}
                        ariaLabelledBy="admin-auth-local-mfa-label"
                        testId="admin-auth-local-mfa-group"
                        className="grid grid-cols-1 md:grid-cols-3 gap-3"
                      >
                        <OrciaOptionCard
                          value="disabled"
                          title="Désactivé"
                          description="Connexion en une seule étape (e-mail + mot de passe uniquement)."
                        />
                        <OrciaOptionCard
                          value="email_smtp"
                          title="Code par e-mail (SMTP)"
                          description="Un code à usage unique valide 5 minutes est envoyé via votre serveur SMTP configuré."
                        />
                        <OrciaOptionCard
                          value="totp"
                          title="Application TOTP"
                          badge={<StatusBadge label="Recommandé" tone="cobalt" />}
                          description="Code rotatif 30s (Google Authenticator, FreeOTP…). Enrôlement guidé à la première connexion."
                        />
                      </OrciaOptionCardGroup>

                      {localMfaPolicy === 'email_smtp' && !hasSmtpConnector && (
                        <OrciaAlertBanner
                          tone="amber"
                          title="Connecteur SMTP requis"
                          action={
                            <OrciaButton
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setActiveTab('connectors');
                                openAddConnectorModal('Serveur E-mail (SMTP)');
                              }}
                            >
                              <span>Configurer SMTP</span>
                              <OrciaIcon name="arrowRight" size={13} />
                            </OrciaButton>
                          }
                        >
                          Aucun serveur d’envoi d’e-mails (SMTP) n’est encore configuré dans l’onglet Connecteurs. Ajoutez-en un avant d’activer les codes par e-mail.
                        </OrciaAlertBanner>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4 pt-2 border-t border-[var(--color-border)]">
                      <OrciaAlertBanner tone="cobalt">
                        En mode SSO exclusif, la double authentification (MFA) est directement gouvernée par votre fournisseur d’identité d’entreprise.
                      </OrciaAlertBanner>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="block space-y-1.5">
                          <span className="orcia-ds-label">
                            URL du fournisseur OIDC (Issuer)
                          </span>
                          <OrciaInput
                            value={oidcIssuer}
                            onChange={(e) => {
                              setOidcIssuer(e.target.value);
                              setOidcVerified(false);
                            }}
                            placeholder="https://sso.entreprise.fr/realms/orcia"
                            className="w-full font-mono text-xs"
                          />
                        </label>
                        <label className="block space-y-1.5">
                          <span className="orcia-ds-label">Identifiant client (Client ID)</span>
                          <OrciaInput
                            value={oidcClientId}
                            onChange={(e) => {
                              setOidcClientId(e.target.value);
                              setOidcVerified(false);
                            }}
                            placeholder="orcia-platform-web"
                            className="w-full font-mono text-xs"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[var(--radius-md)] bg-[var(--color-surface-base)] border border-[var(--color-border)]">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-[var(--color-foreground)]">
                            Synchroniser automatiquement les groupes OIDC
                          </div>
                          <p className="text-[11px] text-[var(--color-muted-foreground)]">
                            Met à jour l’appartenance aux directions et équipes à chaque connexion.
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          {oidcVerified && (
                            <StatusBadge label="Découverte OIDC OK" tone="emerald" />
                          )}
                          <OrciaButton
                            variant="secondary"
                            size="sm"
                            disabled={oidcTesting || !oidcIssuer.trim()}
                            onClick={handleTestOidcDiscovery}
                          >
                            {oidcTesting ? (
                              <OrciaSpinner size="sm" />
                            ) : (
                              <OrciaIcon name="plug" size={13} />
                            )}
                            <span>Tester la découverte OIDC</span>
                          </OrciaButton>
                          <OrciaSwitch
                            checked={oidcGroupSync}
                            onCheckedChange={setOidcGroupSync}
                            ariaLabel="Synchroniser les groupes OIDC"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Step 3: Session & Source Access Hygiene */}
                  <div className="space-y-2.5 pt-2 border-t border-[var(--color-border)]">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      3. Protection des jetons & accès aux sources
                    </div>
                    <div className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-base)]">
                      <div className="px-4 py-3 flex items-center justify-between gap-4">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-[var(--color-foreground)]">
                            Rotation automatique des jetons d’accès (90 jours)
                          </div>
                          <p className="text-[11px] text-[var(--color-muted-foreground)]">
                            Met en pause les sondes de synchronisation lorsqu’un jeton référent arrive à échéance.
                          </p>
                        </div>
                        <OrciaSwitch
                          checked={tokenRotation90d}
                          onCheckedChange={setTokenRotation90d}
                          ariaLabel="Rotation automatique des jetons 90 jours"
                        />
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between gap-4">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-[var(--color-foreground)]">
                            Attribution nominative GitHub / GitLab
                          </div>
                          <p className="text-[11px] text-[var(--color-muted-foreground)]">
                            Applique les droits personnels de l’utilisateur connecté sur les dépôts rattachés dans Mes Sources.
                          </p>
                        </div>
                        <OrciaSwitch
                          checked={nominativeGit}
                          onCheckedChange={setNominativeGit}
                          ariaLabel="Attribution nominative GitHub / GitLab"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </OrciaDataCard>
            </div>
          )}

          {/* ============================================================
              TAB 3 — MODÈLES IA
             ============================================================ */}
          {activeTab === 'models' && (
            <>
              {/* 4 Cognitive Tiers Interactive Coverage Grid */}
              <OrciaDataCard
                title="Couverture des 4 paliers cognitifs"
                subtitle="Assignez un modèle à chaque niveau de réflexion. Cliquez sur un palier pour le configurer ou le modifier."
                icon="brain"
                metaBadge={
                  <StatusBadge
                    label={`${
                      COGNITIVE_TIERS.filter((t) => Boolean(modelByTier[t.key]))
                        .length
                    } / 4 couverts`}
                    tone={
                      COGNITIVE_TIERS.every((t) => Boolean(modelByTier[t.key]))
                        ? 'emerald'
                        : 'cobalt'
                    }
                    monospace
                  />
                }
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {COGNITIVE_TIERS.map((tier) => {
                    const assigned = modelByTier[tier.key];
                    return (
                      <button
                        key={tier.key}
                        type="button"
                        onClick={() =>
                          assigned
                            ? openConnectModelModal({ model: assigned })
                            : openConnectModelModal({
                                tier: tier.key,
                                usage: 'chat',
                              })
                        }
                        className={`text-left p-3.5 rounded-[var(--radius-md)] border transition-all hover:border-[var(--color-primary-cobalt)]/60 ${
                          assigned
                            ? 'bg-[var(--color-surface-card)] border-[var(--color-border)]'
                            : 'bg-[var(--color-surface-base)] border-dashed border-[var(--color-border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-[var(--radius-sm)] bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)] flex items-center justify-center shrink-0">
                              <OrciaIcon name={tier.icon} size={14} />
                            </span>
                            <span className="text-xs font-semibold text-[var(--color-foreground)]">
                              {tier.label}
                            </span>
                          </div>
                          <StatusBadge
                            label={assigned ? 'Actif' : 'À définir'}
                            tone={assigned ? 'emerald' : 'neutral'}
                          />
                        </div>
                        <p className="text-[11px] text-[var(--color-muted-foreground)] leading-snug mb-2.5">
                          {tier.hint}
                        </p>
                        {assigned ? (
                          <div className="text-[11px] font-mono text-[var(--color-foreground)] truncate pt-2 border-t border-[var(--color-border)]">
                            {assigned.modelId}
                          </div>
                        ) : (
                          <div className="text-[11px] font-medium text-[var(--color-primary-cobalt)] pt-2 border-t border-[var(--color-border)]">
                            + Assigner un modèle
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </OrciaDataCard>

              {/* Live Platform Capabilities Sync (Tool Calling & Embeddings) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-[var(--radius-lg)] bg-[var(--color-surface-card)] border border-[var(--color-border)] shadow-[var(--shadow-card)] flex items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--color-primary-cobalt)]">
                        <OrciaIcon name="tools" size={15} />
                      </span>
                      <span className="text-xs font-semibold text-[var(--color-foreground)]">
                        Appels d’outils (Tool Calling)
                      </span>
                      <StatusBadge
                        label={settings.toolCallingEnabled ? 'Actif' : 'Désactivé'}
                        tone={settings.toolCallingEnabled ? 'emerald' : 'neutral'}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--color-muted-foreground)] leading-relaxed">
                      Autorise Mon Assistant et les agents à appeler les connecteurs MCP. Met à jour l’indicateur d’espace en direct.
                    </p>
                  </div>
                  <OrciaSwitch
                    checked={settings.toolCallingEnabled}
                    onCheckedChange={(checked) =>
                      onUpdateSettings({ toolCallingEnabled: checked })
                    }
                    ariaLabel="Appels d’outils (Tool Calling)"
                    testId="admin-switch-tool-calling"
                  />
                </div>

                <div className="p-4 rounded-[var(--radius-lg)] bg-[var(--color-surface-card)] border border-[var(--color-border)] shadow-[var(--shadow-card)] flex items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--color-primary-cobalt)]">
                        <OrciaIcon name="search" size={15} />
                      </span>
                      <span className="text-xs font-semibold text-[var(--color-foreground)]">
                        Indexation documentaire (Embeddings)
                      </span>
                      <StatusBadge
                        label={
                          settings.embeddingsConfigured ? 'Actif' : 'Non configuré'
                        }
                        tone={settings.embeddingsConfigured ? 'emerald' : 'amber'}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--color-muted-foreground)] leading-relaxed">
                      Active la recherche sémantique sur vos sources et lève le prérequis affiché sur le Cockpit.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!settings.embeddingsConfigured && (
                      <OrciaButton
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          openConnectModelModal({ usage: 'embeddings' })
                        }
                      >
                        Connecter
                      </OrciaButton>
                    )}
                    <OrciaSwitch
                      checked={settings.embeddingsConfigured}
                      onCheckedChange={(checked) =>
                        onUpdateSettings({ embeddingsConfigured: checked })
                      }
                      ariaLabel="Indexation documentaire (Embeddings)"
                      testId="admin-switch-embeddings"
                    />
                  </div>
                </div>
              </div>

              {/* Connected Models Directory */}
              <OrciaDataCard
                title="Modèles IA & fournisseurs connectés"
                subtitle="Supervisez la connectivité et chiffrez vos clés d’API (AES-256 côté serveur)."
                icon="settings.models"
                metaBadge={
                  <StatusBadge
                    label={`${models.length} modèle${models.length > 1 ? 's' : ''}`}
                    tone="neutral"
                    monospace
                  />
                }
              >
                {models.length === 0 ? (
                  <div className="py-12 px-6 text-center rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-base)] space-y-2">
                    <div className="mx-auto w-10 h-10 rounded-full bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)] flex items-center justify-center">
                      <OrciaIcon name="settings.models" size={18} />
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--color-foreground)]">
                      Aucun modèle IA configuré
                    </h3>
                    <p className="text-xs text-[var(--color-muted-foreground)] max-w-md mx-auto">
                      Utilisez le bouton « Connecter un modèle » en haut à droite pour relier Anthropic, OpenAI, Mistral, Google Gemini ou un serveur local Ollama / vLLM.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto -mx-5 px-5">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--color-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                          <th className="py-2.5 pr-4">Modèle & fournisseur</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Usage</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">
                            Palier & effort
                          </th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Statut</th>
                          <th className="py-2.5 pl-4 text-right whitespace-nowrap">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)] text-xs">
                        {models.map((mdl) => {
                          const isTesting = testingModelId === mdl.id;
                          return (
                            <tr
                              key={mdl.id}
                              className="hover:bg-[var(--color-surface-hover)]/60 transition-colors"
                            >
                              <td className="py-3 pr-4">
                                <div className="font-semibold text-[var(--color-foreground)]">
                                  {mdl.label}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[var(--color-muted-foreground)]">
                                  <span>{PROVIDER_META[mdl.provider].label}</span>
                                  <span>·</span>
                                  <span className="font-mono">{mdl.modelId}</span>
                                </div>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <StatusBadge
                                  label={
                                    mdl.usage === 'embeddings'
                                      ? 'Indexation'
                                      : 'Dialogue'
                                  }
                                  tone={
                                    mdl.usage === 'embeddings' ? 'cyan' : 'cobalt'
                                  }
                                />
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <StatusBadge
                                    label={getTierLabel(mdl.tier)}
                                    tone="neutral"
                                  />
                                  {mdl.usage === 'chat' && (
                                    <span className="text-[11px] text-[var(--color-muted-foreground)]">
                                      · {getEffortLabel(mdl.effort)}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                {isTesting ? (
                                  <StatusBadge
                                    label="Test en cours…"
                                    tone="cobalt"
                                  />
                                ) : mdl.status === 'connected' ? (
                                  <StatusBadge
                                    label={`Opérationnel · ${mdl.latencyMs ?? 120} ms`}
                                    tone="emerald"
                                    monospace
                                  />
                                ) : (
                                  <StatusBadge label="Non testé" tone="amber" />
                                )}
                              </td>
                              <td className="py-3 pl-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <OrciaTooltip content="Tester la connexion">
                                    <button
                                      type="button"
                                      disabled={isTesting}
                                      onClick={() => handleTestExistingModel(mdl)}
                                      aria-label={`Tester ${mdl.label}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-primary-cobalt)] hover:border-[var(--color-primary-cobalt)]/50 disabled:opacity-50 transition-colors"
                                    >
                                      <OrciaIcon name="regenerate" size={14} />
                                    </button>
                                  </OrciaTooltip>
                                  <OrciaTooltip content="Modifier le modèle">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openConnectModelModal({ model: mdl })
                                      }
                                      aria-label={`Modifier ${mdl.label}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-foreground)] hover:border-[var(--color-border-focus)] transition-colors"
                                    >
                                      <OrciaIcon name="pen" size={14} />
                                    </button>
                                  </OrciaTooltip>
                                  <OrciaTooltip content="Déconnecter le modèle">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteModel(mdl)}
                                      aria-label={`Supprimer ${mdl.label}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-stale-crimson)] hover:border-[var(--color-stale-crimson)]/50 transition-colors"
                                    >
                                      <OrciaIcon name="trash" size={14} />
                                    </button>
                                  </OrciaTooltip>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Collapsible Quick Default Routing */}
                <div className="mt-4 pt-3 border-t border-[var(--color-border)]">
                  <button
                    type="button"
                    onClick={() => setQuickConfigExpanded((prev) => !prev)}
                    className="flex items-center gap-2 text-xs font-medium text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] transition-colors"
                    aria-expanded={quickConfigExpanded}
                  >
                    <OrciaIcon
                      name={quickConfigExpanded ? 'chevronDown' : 'chevronRight'}
                      size={13}
                    />
                    <span>Routage rapide par défaut (mode Automatique)</span>
                  </button>

                  {quickConfigExpanded && (
                    <div className="mt-3 p-3.5 rounded-[var(--radius-md)] bg-[var(--color-surface-base)] border border-[var(--color-border)] flex flex-wrap items-end gap-3">
                      <label className="flex-1 min-w-[220px] space-y-1">
                        <span className="orcia-ds-label">
                          Modèle utilisé par le palier Automatique
                        </span>
                        <OrciaSelect
                          value={defaultAutoTierModelId}
                          onChange={(e) => {
                            setDefaultAutoTierModelId(e.target.value);
                            const chosen = models.find(
                              (m) => m.id === e.target.value
                            );
                            if (chosen) {
                              onUpdateSettings({
                                activeModelName: chosen.label,
                              });
                              onNotify?.(
                                `Palier Automatique routé vers « ${chosen.label} ».`,
                                'success'
                              );
                            }
                          }}
                          className="w-full text-xs"
                        >
                          {models
                            .filter((m) => m.usage === 'chat')
                            .map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.label} ({m.modelId})
                              </option>
                            ))}
                        </OrciaSelect>
                      </label>
                    </div>
                  )}
                </div>
              </OrciaDataCard>
            </>
          )}

          {/* ============================================================
              TAB 4 — CONNECTEURS
             ============================================================ */}
          {activeTab === 'connectors' && (
            <>
              {/* Unified search bar for connectors */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[240px] max-w-md">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-muted-foreground)] pointer-events-none">
                    <OrciaIcon name="search" size={14} />
                  </span>
                  <OrciaInput
                    value={connectorSearch}
                    onChange={(e) => setConnectorSearch(e.target.value)}
                    placeholder="Rechercher un connecteur, un outil ou une URL…"
                    className="w-full pl-9 pr-8 text-xs"
                  />
                  {connectorSearch.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setConnectorSearch('')}
                      aria-label="Effacer la recherche"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                    >
                      <OrciaIcon name="close" size={12} />
                    </button>
                  )}
                </div>
                <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums">
                  {filteredEnterpriseConnectors.length} connecteur
                  {filteredEnterpriseConnectors.length > 1 ? 's' : ''} d’entreprise ·{' '}
                  {filteredMcpServers.length} serveur
                  {filteredMcpServers.length > 1 ? 's' : ''} MCP
                </span>
              </div>

              {/* Card 1: Enterprise Connectors (Clean table + modal creation) */}
              <OrciaDataCard
                title="Connecteurs d’entreprise"
                subtitle="Déclarez une seule fois vos instances GitLab, GitHub, Jira, Confluence ou SMTP pour les rendre disponibles à tous les espaces."
                icon="settings.connectors"
                metaBadge={
                  <StatusBadge label="Socle partagé" tone="cobalt" />
                }
              >
                {filteredEnterpriseConnectors.length === 0 ? (
                  <div className="py-10 text-center space-y-2 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-base)]">
                    <p className="text-sm font-medium text-[var(--color-foreground)]">
                      Aucun connecteur d’entreprise trouvé
                    </p>
                    <p className="text-xs text-[var(--color-muted-foreground)]">
                      Cliquez sur « Ajouter un connecteur » en haut à droite pour configurer un premier service.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto -mx-5 px-5">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--color-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                          <th className="py-2.5 pr-4">Connecteur</th>
                          <th className="py-2.5 px-3">Adresse (URL)</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">
                            Authentification
                          </th>
                          <th className="py-2.5 px-3 whitespace-nowrap">État</th>
                          <th className="py-2.5 pl-4 text-right whitespace-nowrap">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)] text-xs">
                        {filteredEnterpriseConnectors.map((conn) => {
                          const isTesting = conn.status === 'testing';
                          return (
                            <tr
                              key={conn.id}
                              className="hover:bg-[var(--color-surface-hover)]/60 transition-colors"
                            >
                              <td className="py-3 pr-4">
                                <div className="font-semibold text-[var(--color-foreground)]">
                                  {conn.name}
                                </div>
                                <div className="text-[11px] text-[var(--color-muted-foreground)]">
                                  {conn.type}
                                </div>
                              </td>
                              <td className="py-3 px-3 font-mono text-[11px] text-[var(--color-muted-foreground)]">
                                {conn.baseUrl}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <StatusBadge
                                  label={getAuthModeLabel(conn.authMode)}
                                  tone="neutral"
                                />
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                {isTesting ? (
                                  <StatusBadge
                                    label="Test en cours…"
                                    tone="cobalt"
                                  />
                                ) : conn.status === 'connected' ? (
                                  <StatusBadge
                                    label={`Connecté · ${conn.latencyMs ?? 45} ms`}
                                    tone="emerald"
                                    monospace
                                  />
                                ) : (
                                  <StatusBadge label="Non testé" tone="neutral" />
                                )}
                              </td>
                              <td className="py-3 pl-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <OrciaTooltip content="Tester la connexion">
                                    <button
                                      type="button"
                                      disabled={isTesting}
                                      onClick={() =>
                                        handleTestEnterpriseConnector(conn)
                                      }
                                      aria-label={`Tester ${conn.name}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-primary-cobalt)] hover:border-[var(--color-primary-cobalt)]/50 disabled:opacity-50 transition-colors"
                                    >
                                      <OrciaIcon name="regenerate" size={14} />
                                    </button>
                                  </OrciaTooltip>
                                  <OrciaTooltip content="Modifier le connecteur">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openEditConnectorModal(conn)
                                      }
                                      aria-label={`Modifier ${conn.name}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-foreground)] hover:border-[var(--color-border-focus)] transition-colors"
                                    >
                                      <OrciaIcon name="pen" size={14} />
                                    </button>
                                  </OrciaTooltip>
                                  <OrciaTooltip content="Supprimer le connecteur">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteEnterpriseConnector(conn)
                                      }
                                      aria-label={`Supprimer ${conn.name}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-stale-crimson)] hover:border-[var(--color-stale-crimson)]/50 transition-colors"
                                    >
                                      <OrciaIcon name="trash" size={14} />
                                    </button>
                                  </OrciaTooltip>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </OrciaDataCard>

              {/* Card 2: External MCP Servers & Tool Detection Bench */}
              <OrciaDataCard
                title="Serveurs d’outils externes (MCP)"
                subtitle="Testez un point de terminaison MCP, inspectez les actions exposées et autorisez son usage dans les assistants et éditeurs IDE."
                icon="plug"
              >
                <div className="space-y-4">
                  {/* Integrated MCP Probe Bar (replaces floating uncarded input) */}
                  <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--color-surface-base)] border border-[var(--color-border)] flex flex-wrap items-end gap-3">
                    <label className="flex-1 min-w-[260px] space-y-1">
                      <span className="orcia-ds-label">
                        URL d’un nouveau serveur MCP à tester
                      </span>
                      <OrciaInput
                        value={newMcpUrl}
                        onChange={(e) => setNewMcpUrl(e.target.value)}
                        placeholder="https://mcp.entreprise.fr/v1"
                        className="w-full font-mono text-xs"
                      />
                    </label>
                    <OrciaButton
                      variant="secondary"
                      size="sm"
                      disabled={!newMcpUrl.trim() || probingNewMcp}
                      disabledReason="Saisissez une URL MCP pour lancer la détection"
                      onClick={handleProbeAndAddMcpServer}
                    >
                      {probingNewMcp ? (
                        <OrciaSpinner size="sm" />
                      ) : (
                        <OrciaIcon name="plug" size={14} />
                      )}
                      <span>Tester et détecter les outils</span>
                    </OrciaButton>
                  </div>

                  {/* Configured MCP Servers Table */}
                  <div className="overflow-x-auto -mx-5 px-5">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--color-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                          <th className="py-2.5 pr-4">Serveur MCP</th>
                          <th className="py-2.5 px-3">Outils détectés</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">
                            Connectivité
                          </th>
                          <th className="py-2.5 px-3 whitespace-nowrap">
                            Autorisé sur la plateforme
                          </th>
                          <th className="py-2.5 pl-4 text-right whitespace-nowrap">
                            Tester
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)] text-xs">
                        {filteredMcpServers.map((srv) => {
                          const isTesting = srv.status === 'testing';
                          return (
                            <tr
                              key={srv.id}
                              className="hover:bg-[var(--color-surface-hover)]/60 transition-colors"
                            >
                              <td className="py-3 pr-4">
                                <div className="font-semibold text-[var(--color-foreground)]">
                                  {srv.name}
                                </div>
                                <div className="font-mono text-[11px] text-[var(--color-muted-foreground)]">
                                  {srv.endpoint}
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex flex-wrap gap-1">
                                  {srv.detectedTools.map((tool) => (
                                    <StatusBadge
                                      key={tool}
                                      label={tool}
                                      tone="neutral"
                                      monospace
                                    />
                                  ))}
                                </div>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                {isTesting ? (
                                  <StatusBadge
                                    label="Test en cours…"
                                    tone="cobalt"
                                  />
                                ) : srv.status === 'ok' ? (
                                  <StatusBadge
                                    label={`Opérationnel · ${srv.latencyMs} ms`}
                                    tone="emerald"
                                    monospace
                                  />
                                ) : (
                                  <StatusBadge label="Non testé" tone="neutral" />
                                )}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <OrciaSwitch
                                  checked={srv.authorizedPlatform}
                                  onCheckedChange={(checked) => {
                                    setMcpServers((prev) =>
                                      prev.map((s) =>
                                        s.id === srv.id
                                          ? { ...s, authorizedPlatform: checked }
                                          : s
                                      )
                                    );
                                    onNotify?.(
                                      checked
                                        ? `${srv.name} autorisé sur la plateforme.`
                                        : `${srv.name} mis en pause.`,
                                      'info'
                                    );
                                  }}
                                  ariaLabel={`Autoriser ${srv.name} sur la plateforme`}
                                />
                              </td>
                              <td className="py-3 pl-4 text-right whitespace-nowrap">
                                <OrciaTooltip content="Tester la joignabilité et rafraîchir les outils">
                                  <button
                                    type="button"
                                    disabled={isTesting}
                                    onClick={() => handleTestMcpServer(srv.id)}
                                    aria-label={`Tester ${srv.name}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-primary-cobalt)] hover:border-[var(--color-primary-cobalt)]/50 disabled:opacity-50 transition-colors"
                                  >
                                    <OrciaIcon name="regenerate" size={14} />
                                  </button>
                                </OrciaTooltip>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </OrciaDataCard>

              {/* Card 3: Collapsible Advanced MCP Apps Integrity Pinning */}
              <section className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-[var(--radius-lg)] overflow-hidden shadow-[var(--shadow-card)]">
                <button
                  type="button"
                  onClick={() => setMcpAppsExpanded((prev) => !prev)}
                  className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[var(--color-surface-hover)]/50 transition-colors"
                  aria-expanded={mcpAppsExpanded}
                >
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 text-[var(--color-muted-foreground)] shrink-0">
                      <OrciaIcon
                        name={mcpAppsExpanded ? 'chevronDown' : 'chevronRight'}
                        size={15}
                      />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--color-foreground)]">
                          Applications intégrées (MCP Apps · ui://)
                        </span>
                        <StatusBadge label="Sécurité avancée" tone="cobalt" />
                        <StatusBadge
                          label={`${pinnedApps.length} épinglée${
                            pinnedApps.length > 1 ? 's' : ''
                          }`}
                          tone="neutral"
                          monospace
                        />
                      </div>
                      <p className="text-xs text-[var(--color-muted-foreground)]">
                        Vérifiez et figez l’empreinte d’intégrité (SHA-256) d’une interface MCP avant d’autoriser son affichage sécurisé.
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[var(--color-primary-cobalt)]">
                    {mcpAppsExpanded ? 'Replier' : 'Configurer'}
                  </span>
                </button>

                {mcpAppsExpanded && (
                  <div className="px-5 pb-5 pt-4 border-t border-[var(--color-border)] space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      <label className="md:col-span-5 space-y-1">
                        <span className="orcia-ds-label">
                          Adresse de l’application (URI ui://)
                        </span>
                        <OrciaInput
                          value={newAppUri}
                          onChange={(e) => setNewAppUri(e.target.value)}
                          placeholder="ui://entreprise/tableau-de-bord"
                          className="w-full font-mono text-xs"
                        />
                      </label>
                      <label className="md:col-span-5 space-y-1">
                        <span className="orcia-ds-label">
                          Outils autorisés (séparés par des virgules)
                        </span>
                        <OrciaInput
                          value={newAppTools}
                          onChange={(e) => setNewAppTools(e.target.value)}
                          placeholder="read_metrics, export_csv"
                          className="w-full font-mono text-xs"
                        />
                      </label>
                      <div className="md:col-span-2">
                        <OrciaButton
                          variant="secondary"
                          size="sm"
                          className="w-full justify-center"
                          disabled={!newAppUri.trim()}
                          onClick={handlePinMcpApp}
                        >
                          Épingler
                        </OrciaButton>
                      </div>
                    </div>

                    {pinnedApps.length > 0 && (
                      <div className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
                        {pinnedApps.map((app) => (
                          <div
                            key={app.id}
                            className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono font-semibold text-[var(--color-foreground)]">
                                  {app.uri}
                                </span>
                                <StatusBadge
                                  label={app.sha256Short}
                                  tone="emerald"
                                  monospace
                                />
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--color-muted-foreground)]">
                                <span>Outils :</span>
                                {app.tools.map((t) => (
                                  <StatusBadge
                                    key={t}
                                    label={t}
                                    tone="neutral"
                                    monospace
                                  />
                                ))}
                                <span>· Épinglée {app.pinnedAt}</span>
                              </div>
                            </div>
                            <OrciaTooltip content="Retirer l’empreinte">
                              <button
                                type="button"
                                onClick={() => {
                                  setPinnedApps((prev) =>
                                    prev.filter((a) => a.id !== app.id)
                                  );
                                  onNotify?.(
                                    `Application « ${app.uri} » retirée.`,
                                    'info'
                                  );
                                }}
                                aria-label={`Retirer ${app.uri}`}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-stale-crimson)]"
                              >
                                <OrciaIcon name="trash" size={13} />
                              </button>
                            </OrciaTooltip>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            </>
          )}

          {/* ============================================================
              TAB 5 — PACKS MÉTIERS
             ============================================================ */}
          {activeTab === 'packs' && (
            <>
              <OrciaDataCard
                title="Catalogue & déploiement des packs métiers"
                subtitle="Choisissez un périmètre cible (plateforme entière ou espace précis) pour activer, publier ou inspecter chaque pack."
                icon="settings.packs"
                metaBadge={
                  <StatusBadge
                    label={`${filteredPacks.length} pack${
                      filteredPacks.length > 1 ? 's' : ''
                    }`}
                    tone="neutral"
                    monospace
                  />
                }
              >
                {/* Unified Toolbar: Search + Target Scope Selector */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-[var(--color-border)]">
                  <div className="relative flex-1 min-w-[220px] max-w-md">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-muted-foreground)] pointer-events-none">
                      <OrciaIcon name="search" size={14} />
                    </span>
                    <OrciaInput
                      value={packSearch}
                      onChange={(e) => setPackSearch(e.target.value)}
                      placeholder="Rechercher un pack, une version ou une catégorie…"
                      className="w-full pl-9 pr-8 text-xs"
                    />
                    {packSearch.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPackSearch('')}
                        aria-label="Effacer la recherche"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                      >
                        <OrciaIcon name="close" size={12} />
                      </button>
                    )}
                  </div>

                  <label className="flex items-center gap-2 text-xs">
                    <span className="font-medium text-[var(--color-muted-foreground)] whitespace-nowrap">
                      Périmètre cible :
                    </span>
                    <OrciaSelect
                      value={targetScopeId}
                      onChange={(e) => setTargetScopeId(e.target.value)}
                      className="min-w-[230px] text-xs"
                    >
                      <option value="platform">
                        Plateforme entière (catalogue global)
                      </option>
                      {spaces.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          Espace : {sp.name}
                        </option>
                      ))}
                    </OrciaSelect>
                  </label>
                </div>

                {filteredPacks.length === 0 ? (
                  <div className="py-10 text-center text-sm text-[var(--color-muted-foreground)]">
                    Aucun pack ne correspond à votre recherche.
                  </div>
                ) : (
                  <div className="overflow-x-auto -mx-5 px-5">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--color-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                          <th className="py-2.5 pr-4">Pack métier</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Contenu</th>
                          <th className="py-2.5 px-3">Espaces actifs</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">
                            {activeTargetSpace
                              ? `Actif dans « ${activeTargetSpace.name} »`
                              : 'Publié au catalogue'}
                          </th>
                          <th className="py-2.5 pl-4 text-right whitespace-nowrap">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)] text-xs">
                        {filteredPacks.map((pack) => {
                          const activeSpaces = spaces.filter((s) =>
                            s.activePackIds.includes(pack.id)
                          );
                          const isChecked = activeTargetSpace
                            ? activeTargetSpace.activePackIds.includes(pack.id)
                            : pack.globallyEnabled;

                          return (
                            <tr
                              key={pack.id}
                              className="hover:bg-[var(--color-surface-hover)]/60 transition-colors"
                            >
                              <td className="py-3.5 pr-4 max-w-md">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[var(--color-primary-cobalt)] shrink-0">
                                    <OrciaIcon name="pack" size={15} />
                                  </span>
                                  <span className="font-semibold text-[var(--color-foreground)]">
                                    {pack.name}
                                  </span>
                                  <StatusBadge
                                    label={`v${pack.version}`}
                                    tone="cyan"
                                    monospace
                                  />
                                  {pack.origin && (
                                    <StatusBadge
                                      label={pack.origin}
                                      tone="neutral"
                                    />
                                  )}
                                </div>
                                <p className="text-[11px] text-[var(--color-muted-foreground)] mt-1 leading-relaxed">
                                  {pack.description}
                                </p>
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                                {pack.processIds.length} processus ·{' '}
                                {pack.agentIds.length} agents
                              </td>
                              <td className="py-3.5 px-3">
                                {activeSpaces.length === 0 ? (
                                  <span className="text-[11px] text-[var(--color-muted-foreground)]">
                                    Aucun espace
                                  </span>
                                ) : (
                                  <div className="flex flex-wrap gap-1">
                                    {activeSpaces.map((sp) => (
                                      <StatusBadge
                                        key={sp.id}
                                        label={sp.name}
                                        tone="cobalt"
                                      />
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <div className="flex items-center gap-2.5">
                                  <OrciaSwitch
                                    checked={isChecked}
                                    onCheckedChange={() =>
                                      handleTogglePackForTargetScope(pack)
                                    }
                                    ariaLabel={
                                      activeTargetSpace
                                        ? `Activer ${pack.name} dans ${activeTargetSpace.name}`
                                        : `Publier ${pack.name} au catalogue`
                                    }
                                  />
                                  <StatusBadge
                                    label={
                                      activeTargetSpace
                                        ? isChecked
                                          ? 'Activé'
                                          : 'Inactif'
                                        : isChecked
                                          ? 'Publié'
                                          : 'Masqué'
                                    }
                                    tone={isChecked ? 'emerald' : 'neutral'}
                                  />
                                </div>
                              </td>
                              <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <OrciaTooltip content="Consulter le manifeste & les détails">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedPackDetail(pack)}
                                      aria-label={`Détails de ${pack.name}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-foreground)] hover:border-[var(--color-border-focus)] transition-colors"
                                    >
                                      <OrciaIcon name="infoSymbol" size={14} />
                                    </button>
                                  </OrciaTooltip>
                                  <OrciaTooltip content="Exporter le pack (.zip)">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onNotify?.(
                                          `Archive ${pack.id}-v${pack.version}.zip exportée.`,
                                          'success'
                                        )
                                      }
                                      aria-label={`Exporter ${pack.name}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-base)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-primary-cobalt)] hover:border-[var(--color-primary-cobalt)]/50 transition-colors"
                                    >
                                      <OrciaIcon name="document" size={14} />
                                    </button>
                                  </OrciaTooltip>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </OrciaDataCard>
            </>
          )}
        </div>
      </div>

      {/* ============================================================
          DIALOGS & MODALS (RGAA / ORCIA-DS)
         ============================================================ */}

      {/* 7 Roles Matrix Dialog */}
      <OrciaDialog
        open={rolesMatrixOpen}
        onOpenChange={setRolesMatrixOpen}
        title="Matrice des 7 rôles officiels ORCIA"
        description="Référentiel des habilitations par rôle et périmètre d’application."
        contentClassName="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="border border-[var(--color-border)] rounded-[var(--radius-md)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Rôle</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Périmètre</th>
                    <th className="py-2.5 px-3.5">Permissions clés</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {PLATFORM_ROLES_MATRIX.map((entry) => (
                    <tr key={entry.role}>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <StatusBadge
                          label={entry.role}
                          tone={getRoleBadgeTone(entry.role)}
                        />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-[var(--color-muted-foreground)]">
                        {entry.scope}
                      </td>
                      <td className="py-2.5 px-3.5 text-[var(--color-foreground)] leading-relaxed">
                        {entry.permissions}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-[var(--color-border)]">
            <OrciaButton
              variant="primary"
              size="sm"
              onClick={() => setRolesMatrixOpen(false)}
            >
              Fermer
            </OrciaButton>
          </div>
        </div>
      </OrciaDialog>

      {/* Create / Edit Account Dialog */}
      <OrciaDialog
        open={accountModalOpen}
        onOpenChange={setAccountModalOpen}
        title={
          editingAccountId ? 'Modifier le compte' : 'Nouveau compte utilisateur'
        }
        description="Attribuez un ou plusieurs rôles officiels et précisez le rattachement organisationnel."
        contentClassName="max-w-lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="orcia-ds-label">Nom complet</span>
              <OrciaInput
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="ex. Marc Delacroix"
                className="w-full text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="orcia-ds-label">Adresse e-mail</span>
              <OrciaInput
                type="email"
                value={accEmail}
                onChange={(e) => setAccEmail(e.target.value)}
                placeholder="marc.delacroix@groupe-horizon.fr"
                className="w-full font-mono text-xs"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="orcia-ds-label">Statut du compte</span>
              <OrciaSelect
                value={accStatus}
                onChange={(e) =>
                  setAccStatus(e.target.value as 'Actif' | 'Suspendu')
                }
                className="w-full text-xs"
              >
                <option value="Actif">Actif</option>
                <option value="Suspendu">Suspendu</option>
              </OrciaSelect>
            </label>
            <label className="block space-y-1">
              <span className="orcia-ds-label">Rattachement</span>
              <OrciaInput
                value={accAttachment}
                onChange={(e) => setAccAttachment(e.target.value)}
                placeholder="ex. Équipe : Équipe Produit Alpha"
                className="w-full text-xs"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="orcia-ds-label">Rôles attribués</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PLATFORM_ROLES_MATRIX.map((r) => {
                const checked = accRoles.includes(r.role);
                return (
                  <label
                    key={r.role}
                    className={`flex items-center gap-2 px-3 py-2 rounded-[var(--radius-sm)] border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[var(--color-badge-cobalt-bg)] border-[var(--color-primary-cobalt)]/50 text-[var(--color-foreground)]'
                        : 'bg-[var(--color-surface-base)] border-[var(--color-border)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRoleSelection(r.role)}
                      className="rounded border-[var(--color-border)]"
                    />
                    <span className="truncate">{r.role}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
            <OrciaButton
              variant="secondary"
              size="sm"
              onClick={() => setAccountModalOpen(false)}
            >
              Annuler
            </OrciaButton>
            <OrciaButton
              variant="primary"
              size="sm"
              disabled={!accName.trim() || !accEmail.trim()}
              onClick={handleSaveAccount}
            >
              {editingAccountId ? 'Enregistrer' : 'Créer le compte'}
            </OrciaButton>
          </div>
        </div>
      </OrciaDialog>

      {/* Password Reset Confirmation Dialog */}
      <OrciaDialog
        open={Boolean(resetTargetAccount)}
        onOpenChange={(open) => {
          if (!open) setResetTargetAccount(null);
        }}
        title="Réinitialiser le mot de passe"
        description="Un lien sécurisé à usage unique (valide 30 minutes) sera envoyé au collaborateur."
        contentClassName="max-w-md"
      >
        {resetTargetAccount && (
          <div className="space-y-4">
            <OrciaAlertBanner tone="cobalt">
              Compte concerné : <strong>{resetTargetAccount.name}</strong> (
              <span className="font-mono">{resetTargetAccount.email}</span>).
            </OrciaAlertBanner>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
              <OrciaButton
                variant="secondary"
                size="sm"
                onClick={() => setResetTargetAccount(null)}
              >
                Annuler
              </OrciaButton>
              <OrciaButton
                variant="primary"
                size="sm"
                onClick={handleConfirmResetPassword}
              >
                Envoyer le lien
              </OrciaButton>
            </div>
          </div>
        )}
      </OrciaDialog>

      {/* Add SecOps Exception Dialog */}
      <OrciaDialog
        open={secOpsModalOpen}
        onOpenChange={setSecOpsModalOpen}
        title="Nouvelle règle d’exception SecOps"
        description="Définissez le périmètre, la nature du contrôle et son échéance."
        contentClassName="max-w-lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="orcia-ds-label">Périmètre concerné</span>
              <OrciaSelect
                value={secScopeName}
                onChange={(e) => setSecScopeName(e.target.value)}
                className="w-full text-xs"
              >
                {spaces.map((sp) => (
                  <option key={sp.id} value={sp.name}>
                    {sp.name}
                  </option>
                ))}
                <option value="Plateforme entière">Plateforme entière</option>
              </OrciaSelect>
            </label>
            <label className="block space-y-1">
              <span className="orcia-ds-label">Nature de la règle</span>
              <OrciaSelect
                value={secRuleType}
                onChange={(e) =>
                  setSecRuleType(e.target.value as SecOpsException['ruleType'])
                }
                className="w-full text-xs"
              >
                <option value="Isolation de périmètre">
                  Isolation de périmètre
                </option>
                <option value="Restriction d’action">
                  Restriction d’action
                </option>
                <option value="Dérogation ciblée">Dérogation ciblée</option>
              </OrciaSelect>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="orcia-ds-label">Description de la règle</span>
            <OrciaTextarea
              rows={3}
              value={secSummary}
              onChange={(e) => setSecSummary(e.target.value)}
              placeholder="Ex. Exiger une double validation avant toute publication externe depuis cet espace."
              className="w-full text-xs"
            />
          </label>

          <label className="block space-y-1">
            <span className="orcia-ds-label">Échéance</span>
            <OrciaInput
              value={secExpiresAt}
              onChange={(e) => setSecExpiresAt(e.target.value)}
              placeholder="Permanent ou JJ/MM/AAAA"
              className="w-full text-xs"
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
            <OrciaButton
              variant="secondary"
              size="sm"
              onClick={() => setSecOpsModalOpen(false)}
            >
              Annuler
            </OrciaButton>
            <OrciaButton
              variant="primary"
              size="sm"
              disabled={!secSummary.trim()}
              onClick={handleAddSecOpsException}
            >
              Enregistrer la règle
            </OrciaButton>
          </div>
        </div>
      </OrciaDialog>

      {/* Connect / Edit AI Model Dialog (Redesigned with Progressive Disclosure) */}
      <OrciaDialog
        open={modelModalOpen}
        onOpenChange={setModelModalOpen}
        title={
          editingModelId
            ? 'Modifier le modèle IA'
            : 'Connecter un nouveau modèle IA'
        }
        description="Les clés d’accès sont chiffrées côté serveur (AES-256) et ne sont jamais réaffichées en clair."
        contentClassName="max-w-2xl"
      >
        <div className="space-y-4">
          {/* Step 1: Provider */}
          <div className="space-y-1.5">
            <span className="orcia-ds-label">Fournisseur</span>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(PROVIDER_META) as ModelProvider[]).map((key) => {
                const selected = mProvider === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectProvider(key)}
                    className={`px-3 py-1.5 rounded-[var(--radius-sm)] text-xs font-medium border transition-colors ${
                      selected
                        ? 'bg-[var(--color-tab-active-bg)] text-[var(--color-tab-active-fg)] border-[var(--color-tab-active-border)]'
                        : 'bg-[var(--color-surface-base)] text-[var(--color-foreground)] border-[var(--color-border)] hover:bg-[var(--color-surface-hover)]'
                    }`}
                  >
                    {PROVIDER_META[key].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Usage (Chat vs Embeddings) */}
          <div className="space-y-1.5">
            <span className="orcia-ds-label">Usage du modèle</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSelectUsage('chat')}
                className={`px-3 py-2 rounded-[var(--radius-sm)] border text-left text-xs transition-colors ${
                  mUsage === 'chat'
                    ? 'bg-[var(--color-action-primary-subtle)] border-[var(--color-primary-cobalt)] text-[var(--color-foreground)] font-semibold'
                    : 'bg-[var(--color-surface-base)] border-[var(--color-border)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                }`}
              >
                Dialogue & rédaction assistée
              </button>
              <button
                type="button"
                disabled={!PROVIDER_META[mProvider].supportsEmbeddings}
                onClick={() => handleSelectUsage('embeddings')}
                className={`px-3 py-2 rounded-[var(--radius-sm)] border text-left text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                  mUsage === 'embeddings'
                    ? 'bg-[var(--color-action-primary-subtle)] border-[var(--color-primary-cobalt)] text-[var(--color-foreground)] font-semibold'
                    : 'bg-[var(--color-surface-base)] border-[var(--color-border)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                }`}
              >
                Indexation documentaire (Embeddings)
              </button>
            </div>
            {!PROVIDER_META[mProvider].supportsEmbeddings && (
              <p className="text-[11px] text-[var(--color-muted-foreground)]">
                Anthropic ne propose pas de service d’indexation documentaire. Choisissez OpenAI, Mistral, Google Gemini ou Ollama pour les embeddings.
              </p>
            )}
          </div>

          {/* Step 3: Core Model Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="orcia-ds-label">Identifiant du modèle</span>
              <OrciaSelect
                value={mModelId}
                onChange={(e) => setMModelId(e.target.value)}
                className="w-full font-mono text-xs"
              >
                {(mUsage === 'embeddings'
                  ? PROVIDER_META[mProvider].embeddingModels
                  : PROVIDER_META[mProvider].chatModels
                ).map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </OrciaSelect>
            </label>

            <label className="block space-y-1">
              <span className="orcia-ds-label">Libellé affiché (optionnel)</span>
              <OrciaInput
                value={mLabel}
                onChange={(e) => setMLabel(e.target.value)}
                placeholder="Ex. Claude 3.7 Sonnet (Équipe Produit)"
                className="w-full text-xs"
              />
            </label>
          </div>

          {mUsage === 'chat' && (
            <div className="space-y-1">
              <span className="orcia-ds-label">Palier cognitif desservi</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {COGNITIVE_TIERS.map((t) => {
                  const active = mTier === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setMTier(t.key)}
                      className={`px-2.5 py-2 rounded-[var(--radius-sm)] border text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[var(--color-action-primary-subtle)] border-[var(--color-primary-cobalt)] text-[var(--color-foreground)]'
                          : 'bg-[var(--color-surface-base)] border-[var(--color-border)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {mAuthMethod !== 'none' && (
            <div className="space-y-1">
              <label htmlFor="admin-model-api-key" className="orcia-ds-label">
                Clé d’API secrète
              </label>
              <OrciaPasswordInput
                id="admin-model-api-key"
                value={mApiKey}
                onChange={setMApiKey}
                placeholder={
                  editingModelId
                    ? 'Laisser vide pour conserver la clé chiffrée actuelle'
                    : 'Saisir la clé d’API secrète…'
                }
                showPasswordLabel="Afficher la clé d’API"
                hidePasswordLabel="Masquer la clé d’API"
                inputClassName="text-xs font-mono"
              />
            </div>
          )}

          {/* Progressive Disclosure: Advanced Settings */}
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-base)] overflow-hidden">
            <button
              type="button"
              onClick={() => setMAdvancedOpen((prev) => !prev)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)]/60 transition-colors"
              aria-expanded={mAdvancedOpen}
            >
              <span className="flex items-center gap-2">
                <OrciaIcon
                  name={mAdvancedOpen ? 'chevronDown' : 'chevronRight'}
                  size={13}
                />
                <span>
                  Paramètres avancés (URL personnalisée, secours, effort, outils)
                </span>
              </span>
              <span className="text-[11px] text-[var(--color-muted-foreground)]">
                Optionnel
              </span>
            </button>

            {mAdvancedOpen && (
              <div className="p-3.5 pt-3 border-t border-[var(--color-border)] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="orcia-ds-label">Niveau d’effort</span>
                    <OrciaSelect
                      value={mEffort}
                      onChange={(e) =>
                        setMEffort(e.target.value as ReasoningEffort)
                      }
                      className="w-full text-xs"
                    >
                      <option value="fast">Rapide (faible latence)</option>
                      <option value="balanced">Équilibré (par défaut)</option>
                      <option value="thorough">
                        Approfondi (raisonnement étendu)
                      </option>
                    </OrciaSelect>
                  </label>

                  <label className="block space-y-1">
                    <span className="orcia-ds-label">
                      Modèle de secours (optionnel)
                    </span>
                    <OrciaInput
                      value={mFallbackId}
                      onChange={(e) => setMFallbackId(e.target.value)}
                      placeholder="Ex. gemini-2.5-flash"
                      className="w-full font-mono text-xs"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="orcia-ds-label">
                      Adresse du service (Base URL)
                    </span>
                    <OrciaInput
                      value={mBaseUrl}
                      onChange={(e) => setMBaseUrl(e.target.value)}
                      className="w-full font-mono text-xs"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="orcia-ds-label">Mode d’authentification</span>
                    <OrciaSelect
                      value={mAuthMethod}
                      onChange={(e) =>
                        setMAuthMethod(e.target.value as AuthMethod)
                      }
                      className="w-full text-xs"
                    >
                      <option value="api_key">Clé d’API (jeton secret)</option>
                      <option value="bearer">Jeton Bearer / Passerelle</option>
                      <option value="none">
                        Sans authentification (serveur local)
                      </option>
                    </OrciaSelect>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="orcia-ds-label">
                    Appels d’outils (connecteurs & workflows)
                  </span>
                  <OrciaSelect
                    value={mToolCalling}
                    onChange={(e) =>
                      setMToolCalling(e.target.value as ToolCallingMode)
                    }
                    className="w-full text-xs"
                  >
                    <option value="auto">Détection automatique (recommandé)</option>
                    <option value="enabled">Forcer l’activation</option>
                    <option value="disabled">Désactiver pour ce modèle</option>
                  </OrciaSelect>
                </label>
              </div>
            )}
          </div>

          {/* Fixed CTA Hierarchy: Test & Save is primary! */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--color-border)]">
            <OrciaButton
              variant="ghost"
              size="sm"
              onClick={() => setModelModalOpen(false)}
            >
              Annuler
            </OrciaButton>
            <div className="flex items-center gap-2">
              <OrciaButton
                variant="secondary"
                size="sm"
                disabled={!mModelId.trim() || mSavingAndTesting}
                onClick={() => commitModelSave(false)}
              >
                Enregistrer sans tester
              </OrciaButton>
              <OrciaButton
                variant="primary"
                size="sm"
                disabled={!mModelId.trim() || mSavingAndTesting}
                onClick={handleSaveAndTestModel}
              >
                {mSavingAndTesting ? (
                  <OrciaSpinner size="sm" />
                ) : (
                  <OrciaIcon name="check" size={14} />
                )}
                <span>Tester et enregistrer</span>
              </OrciaButton>
            </div>
          </div>
        </div>
      </OrciaDialog>

      {/* Add / Edit Enterprise Connector Dialog */}
      <OrciaDialog
        open={connectorModalOpen}
        onOpenChange={setConnectorModalOpen}
        title={
          editingConnectorId
            ? 'Modifier le connecteur d’entreprise'
            : 'Ajouter un connecteur d’entreprise'
        }
        description="Les connecteurs du socle sont partagés en lecture aux espaces autorisés sans dupliquer les secrets."
        contentClassName="max-w-lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="orcia-ds-label">Type de service</span>
              <OrciaSelect
                value={cType}
                onChange={(e) =>
                  setCType(e.target.value as EnterpriseConnectorType)
                }
                className="w-full text-xs"
              >
                <option value="GitLab Entreprise">GitLab Entreprise</option>
                <option value="GitHub Enterprise">GitHub Enterprise</option>
                <option value="Jira Cloud">Jira Cloud</option>
                <option value="Confluence">Confluence</option>
                <option value="Serveur E-mail (SMTP)">
                  Serveur E-mail (SMTP)
                </option>
              </OrciaSelect>
            </label>

            <label className="block space-y-1">
              <span className="orcia-ds-label">Nom usuel</span>
              <OrciaInput
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="Ex. GitLab Core"
                className="w-full text-xs"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="orcia-ds-label">Adresse de base (URL)</span>
            <OrciaInput
              value={cBaseUrl}
              onChange={(e) => setCBaseUrl(e.target.value)}
              placeholder="https://gitlab.entreprise.interne"
              className="w-full font-mono text-xs"
            />
          </label>

          <label className="block space-y-1">
            <span className="orcia-ds-label">Mode d’authentification</span>
            <OrciaSelect
              value={cAuthMode}
              onChange={(e) =>
                setCAuthMode(e.target.value as EnterpriseAuthMode)
              }
              className="w-full text-xs"
            >
              <option value="oauth2_delegated">
                Connexion déléguée (OAuth2 utilisateur)
              </option>
              <option value="service_account">
                Compte de service d’entreprise
              </option>
              <option value="api_token">Jeton API dédié</option>
            </OrciaSelect>
          </label>

          <div className="space-y-1">
            <label htmlFor="admin-conn-secret" className="orcia-ds-label">
              Secret d’administration (optionnel, chiffré côté serveur)
            </label>
            <OrciaPasswordInput
              id="admin-conn-secret"
              value={cSecret}
              onChange={setCSecret}
              placeholder="Saisir le secret client ou jeton…"
              showPasswordLabel="Afficher le secret"
              hidePasswordLabel="Masquer le secret"
              inputClassName="text-xs font-mono"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
            <OrciaButton
              variant="secondary"
              size="sm"
              onClick={() => setConnectorModalOpen(false)}
            >
              Annuler
            </OrciaButton>
            <OrciaButton
              variant="primary"
              size="sm"
              disabled={!cName.trim() || !cBaseUrl.trim()}
              onClick={handleSaveEnterpriseConnector}
            >
              {editingConnectorId ? 'Enregistrer' : 'Enregistrer le connecteur'}
            </OrciaButton>
          </div>
        </div>
      </OrciaDialog>

      {/* Pack Details & Technical Manifest Dialog */}
      <OrciaDialog
        open={Boolean(selectedPackDetail)}
        onOpenChange={(open) => {
          if (!open) setSelectedPackDetail(null);
        }}
        title={selectedPackDetail?.name ?? 'Détails du pack'}
        description={selectedPackDetail?.description}
        contentClassName="max-w-lg"
      >
        {selectedPackDetail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-[var(--radius-md)] bg-[var(--color-surface-base)] border border-[var(--color-border)]">
              <div>
                <div className="text-[11px] text-[var(--color-muted-foreground)]">
                  Version & origine
                </div>
                <div className="font-semibold text-[var(--color-foreground)] mt-0.5">
                  v{selectedPackDetail.version} ·{' '}
                  {selectedPackDetail.origin ?? 'Organisation'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--color-muted-foreground)]">
                  Empreinte du manifeste
                </div>
                <div className="font-mono text-[var(--color-foreground)] mt-0.5">
                  {selectedPackDetail.id.slice(-10)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--color-muted-foreground)]">
                  Catégorie
                </div>
                <div className="font-medium text-[var(--color-foreground)] mt-0.5">
                  {selectedPackDetail.category}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--color-muted-foreground)]">
                  Contenu inclus
                </div>
                <div className="font-medium text-[var(--color-foreground)] mt-0.5">
                  {selectedPackDetail.processIds.length} processus ·{' '}
                  {selectedPackDetail.agentIds.length} agents
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="orcia-ds-label">Sources attendues</div>
              <div className="flex flex-wrap gap-1.5">
                {selectedPackDetail.requiredSources.length === 0 ? (
                  <span className="text-[var(--color-muted-foreground)]">
                    Aucune source obligatoire
                  </span>
                ) : (
                  selectedPackDetail.requiredSources.map((src) => (
                    <StatusBadge key={src} label={src} tone="cobalt" />
                  ))
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[var(--color-border)]">
              <OrciaButton
                variant="primary"
                size="sm"
                onClick={() => setSelectedPackDetail(null)}
              >
                Fermer
              </OrciaButton>
            </div>
          </div>
        )}
      </OrciaDialog>

      {/* Import / Export Pack Dialog */}
      <OrciaDialog
        open={importExportModalOpen}
        onOpenChange={setImportExportModalOpen}
        title="Importer ou exporter un pack métier"
        description="Échangez des packs déclaratifs (.zip / YAML) assainis sans aucun secret d’environnement."
        contentClassName="max-w-lg"
      >
        <div className="space-y-5">
          <div className="p-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-base)] space-y-3">
            <div className="text-xs font-semibold text-[var(--color-foreground)]">
              Importer un pack dans le catalogue
            </div>
            <label className="block space-y-1">
              <span className="orcia-ds-label">
                Fichier d’archive (.zip ou manifeste .yaml)
              </span>
              <OrciaInput
                value={importFileName}
                onChange={(e) => setImportFileName(e.target.value)}
                placeholder="ex. pack-qualite-v1.2.zip"
                className="w-full font-mono text-xs"
              />
            </label>
            <div className="flex justify-end">
              <OrciaButton
                variant="primary"
                size="sm"
                disabled={!importFileName.trim()}
                onClick={handleImportPackArchive}
              >
                Importer et publier
              </OrciaButton>
            </div>
          </div>

          <div className="p-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-base)] space-y-3">
            <div className="text-xs font-semibold text-[var(--color-foreground)]">
              Exporter un espace en archive Pack (.zip)
            </div>
            <label className="block space-y-1">
              <span className="orcia-ds-label">Espace source à empaqueter</span>
              <OrciaSelect
                value={exportSpaceId}
                onChange={(e) => setExportSpaceId(e.target.value)}
                className="w-full text-xs"
              >
                {spaces.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.name}
                  </option>
                ))}
              </OrciaSelect>
            </label>
            <div className="flex justify-end">
              <OrciaButton
                variant="secondary"
                size="sm"
                onClick={handleExportSpacePack}
              >
                Exporter l’archive assainie (.zip)
              </OrciaButton>
            </div>
          </div>
        </div>
      </OrciaDialog>

      {/* Compose Custom Pack Dialog */}
      <OrciaDialog
        open={composeModalOpen}
        onOpenChange={setComposeModalOpen}
        title="Composer un nouveau pack métier"
        description="Créez un pack déclaratif réutilisable sur vos équipes et espaces."
        contentClassName="max-w-lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="orcia-ds-label">Nom du pack</span>
              <OrciaInput
                value={composeName}
                onChange={(e) => setComposeName(e.target.value)}
                placeholder="Ex. Pack Qualité & Recette"
                className="w-full text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="orcia-ds-label">Catégorie</span>
              <OrciaSelect
                value={composeCategory}
                onChange={(e) => setComposeCategory(e.target.value)}
                className="w-full text-xs"
              >
                <option value="Ingénierie logicielle">
                  Ingénierie logicielle
                </option>
                <option value="Produit & Connaissance">
                  Produit & Connaissance
                </option>
                <option value="Risques & Gouvernance">
                  Risques & Gouvernance
                </option>
                <option value="Opérations & Support">
                  Opérations & Support
                </option>
              </OrciaSelect>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="orcia-ds-label">Description métier</span>
            <OrciaTextarea
              rows={3}
              value={composeDescription}
              onChange={(e) => setComposeDescription(e.target.value)}
              placeholder="Décrivez les cas d’usage couverts par les agents et processus de ce pack."
              className="w-full text-xs"
            />
          </label>

          <div className="space-y-1.5">
            <span className="orcia-ds-label">Sources recommandées</span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  'Dépôt Git',
                  'Jira',
                  'Confluence',
                  'SharePoint',
                  'Schéma SQL',
                ] as SourceType[]
              ).map((src) => {
                const selected = composeSources.includes(src);
                return (
                  <button
                    key={src}
                    type="button"
                    onClick={() =>
                      setComposeSources((prev) =>
                        prev.includes(src)
                          ? prev.filter((s) => s !== src)
                          : [...prev, src]
                      )
                    }
                    className={`px-2.5 py-1.5 rounded-[var(--radius-sm)] text-xs border transition-colors ${
                      selected
                        ? 'bg-[var(--color-badge-cobalt-bg)] border-[var(--color-primary-cobalt)] text-[var(--color-foreground)] font-medium'
                        : 'bg-[var(--color-surface-base)] border-[var(--color-border)] text-[var(--color-muted-foreground)]'
                    }`}
                  >
                    {src}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
            <OrciaButton
              variant="secondary"
              size="sm"
              onClick={() => setComposeModalOpen(false)}
            >
              Annuler
            </OrciaButton>
            <OrciaButton
              variant="primary"
              size="sm"
              disabled={!composeName.trim() || !composeDescription.trim()}
              onClick={handleComposePack}
            >
              Publier le pack
            </OrciaButton>
          </div>
        </div>
      </OrciaDialog>
    </div>
  );
}
