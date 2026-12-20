import { useState } from 'react';
import {
  BookMarked,
  Building2,
  Check,
  CheckCircle2,
  Cpu,
  HelpCircle,
  Info,
  Keyboard,
  Package,
  Plug,
  Shield,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  GlossaryPromotionRequest,
  GlossaryTerm,
  OrgTeam,
  Pack,
  PlatformSettings,
  Space,
  UserRole,
} from '../../types';
import { OrciaSwitch } from '../../design-system';

/* ======================== MON ORGANISATION ======================== */

interface OrganizationViewProps {
  role: UserRole;
  teams: OrgTeam[];
  spaces: Space[];
  glossary: GlossaryTerm[];
  promotionQueue: GlossaryPromotionRequest[];
  onDecidePromotion: (
    requestId: string,
    decision: 'Promu L3' | 'Refusé'
  ) => void;
}

export function OrganizationView({
  role,
  teams,
  spaces,
  glossary,
  promotionQueue,
  onDecidePromotion,
}: OrganizationViewProps) {
  const canArbitrate =
    role === 'Administrateur de plateforme' || role === "Responsable d'Équipe";
  const orgTerms = glossary.filter(
    (g) => g.level === 'L1' || g.level === 'L2' || g.level === 'L3'
  );

  return (
    <div className="max-w-5xl mx-auto px-6 py-7 space-y-7">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
          Mon Organisation
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
          Équipes métier, glossaire d’organisation (L1–L3) et file de promotion des définitions locales.
        </p>
      </div>

      {/* Teams Overview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--color-foreground)]">Équipes</h2>
          <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums">
            {teams.length} équipes actives
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {teams.map((team) => {
            const teamSpacesCount = spaces.filter(
              (s) => !s.isPersonal && s.billingTeam === team.name
            ).length;
            return (
              <div
                key={team.id}
                className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-5 shadow-[var(--shadow-card)] space-y-3"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-[var(--color-badge-cobalt-bg)] text-[var(--color-primary-cobalt)] flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--color-foreground)] truncate">
                      {team.name}
                    </div>
                    <div className="text-xs text-[var(--color-muted-foreground)] truncate">
                      Responsable : {team.lead}
                    </div>
                  </div>
                </div>
                <div className="pt-3 border-t border-[var(--color-border)] flex items-center justify-between text-xs text-[var(--color-muted-foreground)] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                    {team.membersCount} membres
                  </span>
                  <span>{teamSpacesCount} espace(s)</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Promotion Queue L4 -> L3 */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-foreground)]">
              File de promotion du glossaire (L4 → L3)
            </h2>
            <p className="text-xs text-[var(--color-muted-foreground)] mt-0.5">
              Définitions issues d’un Espace proposées pour héritage au niveau Équipe
            </p>
          </div>
          <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums">
            {promotionQueue.filter((q) => q.status === 'En attente').length} en
            attente
          </span>
        </div>

        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] divide-y divide-[var(--color-border)]">
          {promotionQueue.map((req) => (
            <div
              key={req.id}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-[var(--color-foreground)]">
                    {req.term}
                  </span>
                  <span className="text-xs text-[var(--color-muted-foreground)]">
                    {req.sourceSpaceName} → {req.sourceTeamName}
                  </span>
                </div>
                <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                  {req.definition}
                </p>
                <div className="text-[11px] text-[var(--color-muted-foreground)]">
                  Proposé par {req.proposedBy} · {req.proposedAt}
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-2">
                {req.status === 'En attente' ? (
                  canArbitrate ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onDecidePromotion(req.id, 'Refusé')}
                        className="px-3 py-1.5 text-xs font-medium text-[var(--color-muted-foreground)] bg-[var(--color-surface-card)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors"
                      >
                        Refuser
                      </button>
                      <button
                        type="button"
                        onClick={() => onDecidePromotion(req.id, 'Promu L3')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] rounded-lg transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Promouvoir L3</span>
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-[var(--color-muted-foreground)]">
                      Arbitrage Responsable d’Équipe
                    </span>
                  )
                ) : (
                  <span
                    className={`px-2.5 py-0.5 text-xs font-medium rounded-md border ${
                      req.status === 'Promu L3'
                        ? 'bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)] border-[var(--color-gate-emerald)]/35'
                        : 'bg-[var(--color-surface-muted)] text-[var(--color-muted-foreground)] border-[var(--color-border)]'
                    }`}
                  >
                    {req.status}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Glossaire d'organisation (L1–L3) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--color-foreground)]">
            Glossaire d’organisation (L1–L3)
          </h2>
          <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums">
            {orgTerms.length} définitions partagées
          </span>
        </div>

        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] divide-y divide-[var(--color-border)]">
          {orgTerms.map((term) => (
            <div key={term.id} className="px-5 py-3.5 space-y-1">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BookMarked className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)]" />
                  <span className="text-sm font-semibold text-[var(--color-foreground)]">
                    {term.term}
                  </span>
                  <span className="text-xs text-[var(--color-muted-foreground)]">
                    · {term.level}
                    {term.teamName ? ` (${term.teamName})` : ' (Organisation)'}
                  </span>
                </div>
                <span className="text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                  {term.updatedAt}
                </span>
              </div>
              <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed pl-5.5">
                {term.definition}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ======================== FINOPS ======================== */

interface FinOpsViewProps {
  teams: OrgTeam[];
  spaces: Space[];
}

export function FinOpsView({ teams, spaces }: FinOpsViewProps) {
  const totalBudget = teams.reduce((acc, t) => acc + t.monthlyBudgetEur, 0);
  const totalSpend = teams.reduce((acc, t) => acc + t.monthlySpendEur, 0);
  const teamSpaces = spaces.filter((s) => !s.isPersonal);

  const spaceSpendMap: Record<string, { eur: number; runs: number }> = {
    'space-portail-client': { eur: 1640, runs: 312 },
    'space-socle-iam': { eur: 2890, runs: 498 },
    'space-rh-france': { eur: 615, runs: 118 },
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-7 space-y-7">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
          FinOps
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
          Consommation IA consolidée par équipe de facturation et par espace métier (mois en cours).
        </p>
      </div>

      {/* Explicit note excluding Personal Spaces */}
      <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-5 py-3.5 flex items-start gap-3">
        <Info className="w-4 h-4 text-[var(--color-primary-cobalt)] shrink-0 mt-0.5" />
        <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
          <strong>Périmètre budgétaire :</strong> les espaces personnels (tels que{' '}
          <em>Mon espace personnel</em>) sont strictement exclus des consolidations et refacturations d’équipe partagées.
        </p>
      </div>

      {/* Summary metrics strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-5 shadow-[var(--shadow-card)]">
          <div className="text-xs text-[var(--color-muted-foreground)]">Dépense mensuelle engagée</div>
          <div className="mt-1.5 text-2xl font-semibold text-[var(--color-foreground)] tabular-nums">
            {totalSpend.toLocaleString('fr-FR')} €
          </div>
          <div className="mt-1 text-xs text-[var(--color-muted-foreground)] tabular-nums">
            sur {totalBudget.toLocaleString('fr-FR')} € alloués
          </div>
        </div>
        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-5 shadow-[var(--shadow-card)]">
          <div className="text-xs text-[var(--color-muted-foreground)]">Taux de consommation</div>
          <div className="mt-1.5 text-2xl font-semibold text-[var(--color-foreground)] tabular-nums">
            {Math.round((totalSpend / totalBudget) * 100)} %
          </div>
          <div className="mt-1 text-xs text-[var(--color-gate-emerald)]">
            Trajectoire conforme au plafond mensuel
          </div>
        </div>
        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-5 shadow-[var(--shadow-card)]">
          <div className="text-xs text-[var(--color-muted-foreground)]">Espaces d'équipe suivis</div>
          <div className="mt-1.5 text-2xl font-semibold text-[var(--color-foreground)] tabular-nums">
            {teamSpaces.length}
          </div>
          <div className="mt-1 text-xs text-[var(--color-muted-foreground)]">
            Hors espaces personnels isolés
          </div>
        </div>
      </div>

      {/* Team Budgets */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-foreground)]">
          Consolidation par équipe de facturation
        </h2>
        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] divide-y divide-[var(--color-border)]">
          {teams.map((team) => {
            const pct = Math.min(
              100,
              Math.round((team.monthlySpendEur / team.monthlyBudgetEur) * 100)
            );
            return (
              <div key={team.id} className="px-5 py-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2 font-medium text-[var(--color-foreground)]">
                    <Wallet className="w-4 h-4 text-[var(--color-muted-foreground)]" />
                    <span>{team.name}</span>
                  </div>
                  <div className="text-xs text-[var(--color-muted-foreground)] tabular-nums">
                    <strong className="text-[var(--color-foreground)]">
                      {team.monthlySpendEur.toLocaleString('fr-FR')} €
                    </strong>{' '}
                    / {team.monthlyBudgetEur.toLocaleString('fr-FR')} € ({pct} %)
                  </div>
                </div>
                <div className="h-2 w-full bg-[var(--color-surface-muted)] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      pct >= 80 ? 'bg-[var(--color-arbitration-amber)]' : 'bg-[var(--color-primary-cobalt)]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Space Breakdown Table */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-foreground)]">
          Répartition par espace d’équipe
        </h2>
        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                  <th className="py-2.5 px-5">Espace</th>
                  <th className="py-2.5 px-4">Équipe de facturation</th>
                  <th className="py-2.5 px-4 text-right">Packs actifs</th>
                  <th className="py-2.5 px-4 text-right">Exécutions (30j)</th>
                  <th className="py-2.5 px-5 text-right">Coût estimé</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)] text-sm">
                {teamSpaces.map((sp) => {
                  const data = spaceSpendMap[sp.id] ?? { eur: 0, runs: 0 };
                  return (
                    <tr key={sp.id} className="hover:bg-[var(--color-surface-hover)]">
                      <td className="py-3 px-5 font-medium text-[var(--color-foreground)]">
                        {sp.name}
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--color-muted-foreground)]">
                        {sp.billingTeam}
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--color-muted-foreground)] text-right tabular-nums">
                        {sp.activePackIds.length}
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--color-muted-foreground)] text-right tabular-nums">
                        {data.runs}
                      </td>
                      <td className="py-3 px-5 text-xs font-semibold text-[var(--color-foreground)] text-right tabular-nums">
                        {data.eur.toLocaleString('fr-FR')} €
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ======================== ADMINISTRATION ======================== */

interface AdminViewProps {
  settings: PlatformSettings;
  packs: Pack[];
  onUpdateSettings: (updates: Partial<PlatformSettings>) => void;
  onToggleGlobalPack: (packId: string) => void;
  onMarkMcpTested: () => void;
}

export function AdminView({
  settings,
  packs,
  onUpdateSettings,
  onToggleGlobalPack,
  onMarkMcpTested,
}: AdminViewProps) {
  const [mcpResults, setMcpResults] = useState<
    Record<string, { status: 'ok' | 'testing'; latencyMs?: number }>
  >({});

  const connectors = [
    { id: 'mcp-gitlab', name: 'Serveur MCP · GitLab Entreprise', endpoint: 'mcp://gitlab.interne/v1' },
    { id: 'mcp-jira', name: 'Serveur MCP · Jira Cloud', endpoint: 'mcp://jira.interne/v1' },
    { id: 'mcp-confluence', name: 'Serveur MCP · Confluence', endpoint: 'mcp://confluence.interne/v1' },
  ];

  const runTest = (id: string) => {
    setMcpResults((prev) => ({ ...prev, [id]: { status: 'testing' } }));
    window.setTimeout(() => {
      const latency = 38 + Math.floor(Math.random() * 55);
      setMcpResults((prev) => ({
        ...prev,
        [id]: { status: 'ok', latencyMs: latency },
      }));
      onMarkMcpTested();
    }, 450);
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-7 space-y-7">
      <div>
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-primary-cobalt)] mb-1">
          <Shield className="w-3.5 h-3.5" />
          <span>Surface réservée — Administrateur de plateforme</span>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
          Administration
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
          Gouvernance des modèles IA, banc de test connecteurs MCP et registre global des packs.
        </p>
      </div>

      {/* Modèles IA */}
      <section className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[var(--color-primary-cobalt)]" />
            <h2 className="text-sm font-semibold text-[var(--color-foreground)]">Modèles IA</h2>
          </div>
          <span className="text-xs font-medium text-[var(--color-muted-foreground)]">
            Modèle principal : {settings.activeModelName}
          </span>
        </div>

        <div className="divide-y divide-[var(--color-border)]">
          {/* Interactive Tool Calling Toggle */}
          <div className="px-6 py-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-sm font-medium text-[var(--color-foreground)]">
                Prise en charge des outils (Tool Calling)
              </div>
              <p className="text-xs text-[var(--color-muted-foreground)]">
                Autorise les agents à invoquer les outils MCP et connecteurs d’espace. Met à jour en direct l’indicateur de capacité dans l’Assistant.
              </p>
            </div>
            <OrciaSwitch
              checked={settings.toolCallingEnabled}
              onCheckedChange={(checked) =>
                onUpdateSettings({ toolCallingEnabled: checked })
              }
              ariaLabel="Prise en charge des outils (Tool Calling)"
              testId="admin-switch-tool-calling"
            />
          </div>

          {/* Interactive Embeddings Toggle */}
          <div className="px-6 py-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-sm font-medium text-[var(--color-foreground)]">
                Indexation documentaire (Embeddings)
              </div>
              <p className="text-xs text-[var(--color-muted-foreground)]">
                Active la recherche sémantique sur les sources connectées et résout le prérequis inter-rôles affiché sur le Cockpit des équipes.
              </p>
            </div>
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
      </section>

      {/* Banc de test connecteurs & MCP */}
      <section className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center gap-2">
          <Plug className="w-4 h-4 text-[var(--color-primary-cobalt)]" />
          <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
            Banc de test connecteurs & MCP
          </h2>
        </div>

        <div className="divide-y divide-[var(--color-border)]">
          {connectors.map((conn) => {
            const res = mcpResults[conn.id];
            return (
              <div
                key={conn.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-medium text-[var(--color-foreground)]">
                    {conn.name}
                  </div>
                  <div className="text-xs font-mono text-[var(--color-muted-foreground)] mt-0.5">
                    {conn.endpoint}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {res?.status === 'ok' && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-gate-emerald)] tabular-nums">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Opérationnel ({res.latencyMs} ms)</span>
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={res?.status === 'testing'}
                    onClick={() => runTest(conn.id)}
                    className="px-3 py-1.5 text-xs font-medium text-[var(--color-foreground)] bg-[var(--color-surface-card)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors whitespace-nowrap"
                  >
                    {res?.status === 'testing'
                      ? 'Test en cours…'
                      : 'Tester la connexion'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Registre global des packs */}
      <section className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center gap-2">
          <Package className="w-4 h-4 text-[var(--color-primary-cobalt)]" />
          <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
            Registre global des packs
          </h2>
        </div>

        <div className="divide-y divide-[var(--color-border)]">
          {packs.map((pack) => (
            <div
              key={pack.id}
              className="px-6 py-4 flex items-center justify-between gap-4"
            >
              <div>
                <div className="text-sm font-medium text-[var(--color-foreground)]">
                  {pack.name}{' '}
                  <span className="text-xs font-normal text-[var(--color-muted-foreground)] tabular-nums">
                    v{pack.version}
                  </span>
                </div>
                <div className="text-xs text-[var(--color-muted-foreground)] mt-0.5">
                  {pack.category} · {pack.agentIds.length} agents ·{' '}
                  {pack.processIds.length} processus
                </div>
              </div>

              <button
                type="button"
                onClick={() => onToggleGlobalPack(pack.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  pack.globallyEnabled
                    ? 'bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)] border-[var(--color-gate-emerald)]/35 hover:bg-[var(--color-gate-emerald-bg)]'
                    : 'bg-[var(--color-surface-muted)] text-[var(--color-muted-foreground)] border-[var(--color-border)] hover:bg-[var(--color-border)]'
                }`}
              >
                {pack.globallyEnabled ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Publié au catalogue</span>
                  </>
                ) : (
                  <>
                    <X className="w-3.5 h-3.5" />
                    <span>Masqué</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ======================== AIDE (PLATFORM) ======================== */

interface HelpPlatformViewProps {
  onOpenCommandPalette: () => void;
  onToggleHelpDrawer: () => void;
}

export function HelpPlatformView({
  onOpenCommandPalette,
  onToggleHelpDrawer,
}: HelpPlatformViewProps) {
  return (
    <div className="max-w-4xl mx-auto px-6 py-7 space-y-7">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
          Centre d'aide ORCIA
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
          Repères d’utilisation de la navigation contextuelle, des rôles et des packs d’espace.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-5 space-y-2.5 shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-foreground)]">
            <HelpCircle className="w-4 h-4 text-[var(--color-primary-cobalt)]" />
            <span>Barre latérale contextuelle unique</span>
          </div>
          <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
            La barre gauche de 240 px s’adapte au contexte : en mode <strong>Plateforme</strong>, elle affiche vos surfaces transverses et la liste de vos espaces. En entrant dans un <strong>Espace</strong>, elle bascule proprement vers ses outils (Travail & Configuration) avec un sélecteur d’espace rapide en en-tête.
          </p>
        </div>

        <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-5 space-y-2.5 shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-foreground)]">
            <Keyboard className="w-4 h-4 text-[var(--color-primary-cobalt)]" />
            <span>Raccourcis clavier</span>
          </div>
          <ul className="text-xs text-[var(--color-muted-foreground)] space-y-2 pt-1">
            <li className="flex items-center justify-between">
              <span>Replier / déplier le menu latéral</span>
              <kbd className="px-2 py-0.5 font-mono text-[11px] bg-[var(--color-surface-base)] border border-[var(--color-border)] rounded">
                [
              </kbd>
            </li>
            <li className="flex items-center justify-between">
              <span>Ouvrir la recherche rapide (espaces, agents, processus)</span>
              <kbd className="px-2 py-0.5 font-mono text-[11px] bg-[var(--color-surface-base)] border border-[var(--color-border)] rounded">
                ⌘K
              </kbd>
            </li>
          </ul>
          <div className="pt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="px-3 py-1.5 text-xs font-medium text-[var(--color-primary-cobalt)] bg-[var(--color-badge-cobalt-bg)] hover:bg-[var(--color-badge-cobalt-bg)] rounded-lg transition-colors"
            >
              Tester ⌘K
            </button>
            <button
              type="button"
              onClick={onToggleHelpDrawer}
              className="px-3 py-1.5 text-xs font-medium text-[var(--color-foreground)] bg-[var(--color-surface-card)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors"
            >
              Basculer le tiroir d'aide
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
