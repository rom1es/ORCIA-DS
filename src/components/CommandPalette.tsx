import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Bot,
  Building2,
  CornerDownLeft,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  Lock,
  Shield,
  Wallet,
  Workflow,
} from 'lucide-react';
import { OrciaDialog, OrciaInput } from '../design-system';
import {
  Agent,
  PlatformSection,
  ProcessDef,
  Space,
  SpaceSection,
  UserRole,
} from '../types';

interface CommandPaletteProps {
  open: boolean;
  role: UserRole;
  spaces: Space[];
  agents: Agent[];
  processes: ProcessDef[];
  onClose: () => void;
  onNavigatePlatform: (section: PlatformSection) => void;
  onNavigateSpace: (spaceId: string, section: SpaceSection) => void;
  onUseAgentInSpace: (spaceId: string, agent: Agent) => void;
}

interface PaletteItem {
  id: string;
  group:
    | 'Espaces'
    | 'Écrans Plateforme'
    | 'Agents actifs'
    | 'Processus actifs'
    | 'Configuration';
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  role,
  spaces,
  agents,
  processes,
  onClose,
  onNavigatePlatform,
  onNavigateSpace,
  onUseAgentInSpace,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => {
        containerRef.current?.querySelector('input')?.focus();
      }, 30);
    }
  }, [open]);

  const allItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [];

    spaces.forEach((sp) => {
      items.push({
        id: `space-${sp.id}`,
        group: 'Espaces',
        label: sp.name,
        subtitle: sp.isPersonal
          ? 'Espace personnel · Assistant'
          : `${sp.billingTeam} · ${sp.activePackIds.length} pack(s) actif(s)`,
        icon: sp.isPersonal ? Lock : FolderKanban,
        onSelect: () => onNavigateSpace(sp.id, 'assistant'),
      });
    });

    const platformScreens: {
      id: PlatformSection;
      label: string;
      subtitle: string;
      icon: React.ComponentType<{ className?: string }>;
      adminOnly?: boolean;
    }[] = [
      {
        id: 'cockpit',
        label: 'Cockpit',
        subtitle: 'Hub de décision et revues en attente',
        icon: LayoutDashboard,
      },
      {
        id: 'organization',
        label: 'Mon Organisation',
        subtitle: 'Directions (BU), sous-BU, équipes et responsables',
        icon: Building2,
      },
      {
        id: 'glossary',
        label: 'Mon Glossaire',
        subtitle: 'Tous les glossaires accessibles filtrables par entité et promotions',
        icon: BookMarked,
      },
      {
        id: 'finops',
        label: 'FinOps',
        subtitle: 'Suivi budgétaire par équipe et espace',
        icon: Wallet,
      },
      {
        id: 'admin',
        label: 'Administration',
        subtitle: 'Modèles IA, Tool Calling, MCP et registre des packs',
        icon: Shield,
        adminOnly: true,
      },
      {
        id: 'help',
        label: 'Aide',
        subtitle: 'Documentation et raccourcis ORCIA',
        icon: HelpCircle,
      },
    ];

    platformScreens
      .filter((s) => !s.adminOnly || role === 'Administrateur de plateforme')
      .forEach((screen) => {
        items.push({
          id: `plat-${screen.id}`,
          group: 'Écrans Plateforme',
          label: screen.label,
          subtitle: screen.subtitle,
          icon: screen.icon,
          onSelect: () => onNavigatePlatform(screen.id),
        });
      });

    spaces.forEach((sp) => {
      agents
        .filter((ag) => sp.activePackIds.includes(ag.packId))
        .forEach((ag) => {
          items.push({
            id: `ag-${sp.id}-${ag.id}`,
            group: 'Agents actifs',
            label: `${ag.name} (@${ag.slug})`,
            subtitle: `Ouvrir dans ${sp.name} · Assistant`,
            icon: Bot,
            onSelect: () => onUseAgentInSpace(sp.id, ag),
          });
        });
    });

    const primaryTeamSpace = spaces.find((s) => !s.isPersonal) ?? spaces[0];
    if (primaryTeamSpace) {
      items.push({
        id: 'studio-reclamation-client',
        group: 'Configuration',
        label: 'Studio de Processus — Conception & Versionnement',
        subtitle: `${primaryTeamSpace.name} · Éditeur visuel, Zone d’essai & Publication`,
        icon: Workflow,
        onSelect: () => onNavigateSpace(primaryTeamSpace.id, 'process-studio'),
      });
    }

    spaces.forEach((sp) => {
      processes
        .filter((pr) => sp.activePackIds.includes(pr.packId))
        .forEach((pr) => {
          items.push({
            id: `pr-${sp.id}-${pr.id}`,
            group: 'Processus actifs',
            label: pr.name,
            subtitle: `${sp.name} · ${pr.outputType}`,
            icon: Workflow,
            onSelect: () => onNavigateSpace(sp.id, 'processes'),
          });
        });
    });

    return items;
  }, [
    spaces,
    role,
    agents,
    processes,
    onNavigatePlatform,
    onNavigateSpace,
    onUseAgentInSpace,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 14);
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [allItems, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filtered.length === 0 ? 0 : (prev + 1) % filtered.length
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filtered.length === 0
          ? 0
          : (prev - 1 + filtered.length) % filtered.length
      );
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      filtered[selectedIndex].onSelect();
      onClose();
    }
  };

  const groups = Array.from(new Set(filtered.map((item) => item.group)));

  return (
    <OrciaDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      title="Palette de commandes ORCIA"
      description="Rechercher un espace, un écran plateforme, un agent actif ou un processus."
      closeLabel="Fermer"
      testId="orcia-command-palette"
    >
      <div
        ref={containerRef}
        className="flex flex-col gap-3"
        onKeyDown={handleKeyDown}
      >
        <OrciaInput
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher un espace, un écran, un agent ou un processus…"
          aria-label="Rechercher dans ORCIA"
        />

        <div className="max-h-[50vh] overflow-y-auto pr-1 space-y-2">
          {filtered.length === 0 ? (
            <div
              className="py-8 text-center text-sm"
              style={{ color: 'var(--color-muted-foreground)' }}
            >
              Aucun résultat pour « {query} ».
            </div>
          ) : (
            groups.map((groupName) => (
              <div key={groupName}>
                <div
                  className="px-2 py-1 text-[11px] font-semibold"
                  style={{ color: 'var(--color-muted-foreground)' }}
                >
                  {groupName}
                </div>
                <div className="space-y-0.5">
                  {filtered
                    .filter((it) => it.group === groupName)
                    .map((item) => {
                      const idx = filtered.indexOf(item);
                      const isSelected = idx === selectedIndex;
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-active={isSelected ? 'true' : 'false'}
                          onMouseEnter={() => setSelectedIndex(idx)}
                          onClick={() => {
                            item.onSelect();
                            onClose();
                          }}
                          className="orcia-sidebar-nav-btn gap-3 px-3 py-2"
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium truncate">
                              {item.label}
                            </div>
                            <div
                              className="text-xs truncate"
                              style={{ color: 'var(--color-muted-foreground)' }}
                            >
                              {item.subtitle}
                            </div>
                          </div>
                          {isSelected && (
                            <CornerDownLeft className="w-3.5 h-3.5 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            ))
          )}
        </div>

        <div
          className="pt-2.5 border-t flex items-center justify-between text-[11px]"
          style={{
            borderColor: 'var(--color-border)',
            color: 'var(--color-muted-foreground)',
          }}
        >
          <div className="flex items-center gap-3">
            <span>↑↓ naviguer</span>
            <span>↵ ouvrir</span>
            <span>Échap fermer</span>
          </div>
          <span className="tabular-nums">{filtered.length} résultat(s)</span>
        </div>
      </div>
    </OrciaDialog>
  );
}
