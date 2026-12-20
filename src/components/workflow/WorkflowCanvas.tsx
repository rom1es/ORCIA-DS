import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Ban,
  Bot,
  CheckCircle2,
  Clock,
  Cog,
  Eye,
  LayoutGrid,
  Lightbulb,
  Maximize2,
  Plus,
  Repeat,
  RotateCcw,
  Scale,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  LoopInnerKind,
  PortId,
  ProcessStepExecutionDetail,
  SimTraceEvent,
  StepExecutionStatus,
  WorkflowBrickKind,
  WorkflowEdge,
  WorkflowNode,
  WorkflowSelection,
  WorkflowTemplate,
} from '../../types/workflowStudio';
import {
  getNodeDimensions,
  getOutputPortsForKind,
  hasSuboptimalOrderInLoop,
  WORKFLOW_TEMPLATES,
} from '../../data/workflowStudioData';
import { WorkflowPortAnchor } from '../../proposals/primitives/WorkflowPortAnchor';

type ConnectingState =
  | {
      origin: 'output';
      sourceId: string;
      sourcePort: PortId;
      portLabel: string;
      mouseWorldX: number;
      mouseWorldY: number;
      startClientX: number;
      startClientY: number;
      pointerDown: boolean;
      hasDragged: boolean;
    }
  | {
      origin: 'input';
      targetId: string;
      portLabel: string;
      mouseWorldX: number;
      mouseWorldY: number;
      startClientX: number;
      startClientY: number;
      pointerDown: boolean;
      hasDragged: boolean;
    };

interface WorkflowCanvasProps {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  selection: WorkflowSelection;
  onSelect: (sel: WorkflowSelection) => void;
  onAddNode: (kind: WorkflowBrickKind, pos?: { x: number; y: number }) => void;
  onMoveNode: (nodeId: string, x: number, y: number) => void;
  onDeleteNode: (nodeId: string) => void;
  onConnect: (sourceId: string, sourcePort: PortId, targetId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onAutoLayout: (measuredHeights?: Record<string, number>) => void;
  onLoadTemplate: (template: WorkflowTemplate) => void;
  /** Zone d'essai inner controls */
  onAddLoopItem: (loopNodeId: string, kind: LoopInnerKind) => void;
  onMoveLoopItem: (loopNodeId: string, itemId: string, dir: 'up' | 'down') => void;
  onDeleteLoopItem: (loopNodeId: string, itemId: string) => void;
  onOptimizeLoopOrder: (loopNodeId: string) => void;
  onToggleLoopStrategy: (loopNodeId: string) => void;
  /** Live simulation overlay */
  simActiveNodeId: string | null;
  simActiveInnerItemId: string | null;
  simActiveEdgeId: string | null;
  simAttemptByLoop: Record<string, number>;
  simIsRunning: boolean;
  simVisibleEvents: SimTraceEvent[];
  /** Optional read-only execution detail mode */
  readOnly?: boolean;
  stepDetails?: Record<string, ProcessStepExecutionDetail>;
  onQuickStepAction?: (
    nodeId: string,
    action: 'inspect' | 'approve' | 'retry'
  ) => void;
}

function getExecutionStatusMeta(status: StepExecutionStatus) {
  switch (status) {
    case 'completed':
      return {
        label: 'Passée',
        cardClass:
          'border-2 border-[var(--color-gate-emerald)] bg-[var(--color-surface-card)]',
        bannerClass:
          'bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)] border-b border-[var(--color-gate-emerald)]/25',
      };
    case 'running':
      return {
        label: 'En cours',
        cardClass:
          'border-2 border-[var(--color-primary-cobalt)] ring-2 ring-[var(--color-primary-cobalt)]/20 bg-[var(--color-surface-card)] shadow-md',
        bannerClass:
          'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)] border-b border-[var(--color-badge-cobalt-border)]',
      };
    case 'waiting':
      return {
        label: 'En attente',
        cardClass:
          'border-2 border-[var(--color-arbitration-amber)] ring-2 ring-[var(--color-arbitration-amber)]/20 bg-[var(--color-surface-card)] shadow-sm',
        bannerClass:
          'bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)] border-b border-[var(--color-arbitration-amber)]/30',
      };
    case 'error':
      return {
        label: 'En erreur',
        cardClass:
          'border-2 border-[var(--color-stale-crimson)] ring-2 ring-[var(--color-stale-crimson)]/20 bg-[var(--color-surface-card)] shadow-sm',
        bannerClass:
          'bg-[var(--color-stale-bg)] text-[var(--color-stale-crimson)] border-b border-[var(--color-stale-crimson)]/30',
      };
    case 'cancelled':
      return {
        label: 'Annulée',
        cardClass:
          'border-2 border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-card)] opacity-85',
        bannerClass:
          'bg-[var(--color-surface-muted)] text-[var(--color-muted-foreground)] border-b border-[var(--color-border)]',
      };
    case 'pending':
      return {
        label: 'À venir',
        cardClass:
          'border border-[var(--color-border)] bg-[var(--color-surface-card)] opacity-80',
        bannerClass:
          'bg-[var(--color-surface-muted)] text-[var(--color-muted-foreground)] border-b border-[var(--color-border)]',
      };
  }
}

function getBrickStyle(kind: WorkflowBrickKind) {
  switch (kind) {
    case 'Action fixe':
      return {
        icon: Cog,
        iconBg: 'bg-[var(--color-surface-muted)] text-[var(--color-foreground)]',
        labelColor: 'text-[var(--color-muted-foreground)]',
        accent: 'var(--color-muted-foreground)',
      };
    case 'Action IA':
      return {
        icon: Bot,
        iconBg: 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)]',
        labelColor: 'text-[var(--color-badge-cobalt-fg)]',
        accent: 'var(--color-primary-cobalt)',
      };
    case 'Règle fixe':
      return {
        icon: ShieldCheck,
        iconBg: 'bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)]',
        labelColor: 'text-[var(--color-gate-emerald)]',
        accent: 'var(--color-gate-emerald)',
      };
    case 'Jugement IA':
      return {
        icon: Scale,
        iconBg: 'bg-[var(--color-human-led-bg)] text-[var(--color-primary-dark)]',
        labelColor: 'text-[var(--color-primary-dark)]',
        accent: 'var(--color-primary-dark)',
      };
    case 'Action humaine':
      return {
        icon: UserRound,
        iconBg: 'bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)]',
        labelColor: 'text-[var(--color-arbitration-amber)]',
        accent: 'var(--color-arbitration-amber)',
      };
    case "Zone d'essai":
      return {
        icon: Repeat,
        iconBg: 'bg-[var(--color-human-led-bg)] text-[var(--color-primary-dark)]',
        labelColor: 'text-[var(--color-primary-dark)]',
        accent: 'var(--color-primary-dark)',
      };
  }
}

function getEdgeStroke(port: PortId, isSelected: boolean, isActiveSim: boolean) {
  if (isActiveSim) return 'var(--color-primary-cobalt)';
  if (isSelected) return 'var(--color-action-primary-hover)';
  switch (port) {
    case 'pass':
    case 'loop_valid':
      return 'var(--color-gate-emerald)';
    case 'fail':
    case 'loop_limit':
      return 'var(--color-arbitration-amber)';
    case 'error':
      return 'var(--color-stale-crimson)';
    default:
      return 'var(--color-muted-foreground)';
  }
}

export function WorkflowCanvas({
  nodes,
  edges,
  selection,
  onSelect,
  onAddNode,
  onMoveNode,
  onDeleteNode,
  onConnect,
  onDeleteEdge,
  onAutoLayout,
  onLoadTemplate,
  onAddLoopItem,
  onMoveLoopItem,
  onDeleteLoopItem,
  onOptimizeLoopOrder,
  onToggleLoopStrategy,
  simActiveNodeId,
  simActiveInnerItemId,
  simActiveEdgeId,
  simAttemptByLoop,
  simIsRunning,
  simVisibleEvents,
  readOnly = false,
  stepDetails,
  onQuickStepAction,
}: WorkflowCanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null);

  const [zoom, setZoom] = useState(0.88);
  const [pan, setPan] = useState({ x: 30, y: 20 });
  const pendingCenterRef = useRef<boolean>(true);

  // Node drag state
  const [dragging, setDragging] = useState<{
    nodeId: string;
    startMouseX: number;
    startMouseY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  // Background pan state
  const [panning, setPanning] = useState<{
    startMouseX: number;
    startMouseY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  // Interactive port-to-port wiring state (supports both click-to-connect and drag-to-connect, bidirectionally)
  const [connecting, setConnecting] = useState<ConnectingState | null>(null);

  // DOM refs for pixel-exact anchor coordinates (so Bezier wires hit the exact center of each circular anchor)
  const nodeElRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const portElRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [portOffsets, setPortOffsets] = useState<Record<string, { dx: number; dy: number }>>({});

  const registerNodeRef = useCallback((nodeId: string, el: HTMLDivElement | null) => {
    if (el) {
      nodeElRefs.current.set(nodeId, el);
    } else {
      nodeElRefs.current.delete(nodeId);
    }
  }, []);

  const registerPortRef = useCallback((key: string, el: HTMLButtonElement | null) => {
    if (el) {
      portElRefs.current.set(key, el);
    } else {
      portElRefs.current.delete(key);
    }
  }, []);

  const measureAnchorOffsets = useCallback(() => {
    const next: Record<string, { dx: number; dy: number }> = {};
    portElRefs.current.forEach((anchorEl, key) => {
      const sepIdx = key.indexOf(':');
      if (sepIdx === -1) return;
      const nodeId = key.slice(0, sepIdx);
      const nodeEl = nodeElRefs.current.get(nodeId);
      if (!nodeEl) return;
      const nodeRect = nodeEl.getBoundingClientRect();
      const anchorRect = anchorEl.getBoundingClientRect();
      if (nodeRect.width === 0 || zoom === 0) return;
      next[key] = {
        dx: (anchorRect.left + anchorRect.width / 2 - nodeRect.left) / zoom,
        dy: (anchorRect.top + anchorRect.height / 2 - nodeRect.top) / zoom,
      };
    });
    setPortOffsets((prev) => {
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(next);
      if (
        prevKeys.length === nextKeys.length &&
        nextKeys.every((k) => {
          const a = prev[k];
          const b = next[k];
          return (
            !!a &&
            !!b &&
            Math.abs(a.dx - b.dx) < 0.5 &&
            Math.abs(a.dy - b.dy) < 0.5
          );
        })
      ) {
        return prev;
      }
      return next;
    });
  }, [zoom]);

  useLayoutEffect(() => {
    measureAnchorOffsets();
    const rafId = window.requestAnimationFrame(measureAnchorOffsets);
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => measureAnchorOffsets())
        : null;
    if (ro) {
      nodeElRefs.current.forEach((el) => ro.observe(el));
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [nodes, edges, zoom, measureAnchorOffsets]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const connectedOutputPorts = useMemo(() => {
    const set = new Set<string>();
    edges.forEach((e) => set.add(`${e.sourceId}:${e.sourcePort}`));
    return set;
  }, [edges]);

  const connectedInputNodes = useMemo(() => {
    const set = new Set<string>();
    edges.forEach((e) => set.add(e.targetId));
    return set;
  }, [edges]);

  // Latest sim event per node or inner item
  const latestEventByNode = useMemo(() => {
    const map: Record<string, SimTraceEvent> = {};
    simVisibleEvents.forEach((ev) => {
      map[ev.nodeId] = ev;
      if (ev.innerItemId) {
        map[`inner:${ev.innerItemId}`] = ev;
      }
    });
    return map;
  }, [simVisibleEvents]);

  const toWorldCoords = useCallback(
    (clientX: number, clientY: number) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan, zoom]
  );

  // Keyboard shortcuts: Escape cancels wiring, Delete/Backspace removes selected edge
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape' && connecting) {
        setConnecting(null);
        return;
      }
      if (!isInput && (e.key === 'Delete' || e.key === 'Backspace')) {
        if (selection.type === 'edge') {
          e.preventDefault();
          onDeleteEdge(selection.edgeId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [connecting, selection, onDeleteEdge]);

  // Global mouse move/up for dragging, panning, and live wire preview
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (dragging) {
        const dx = (e.clientX - dragging.startMouseX) / zoom;
        const dy = (e.clientY - dragging.startMouseY) / zoom;
        const moved = dragging.moved || Math.hypot(dx, dy) > 3;
        if (moved && !dragging.moved) {
          setDragging((prev) => (prev ? { ...prev, moved: true } : null));
        }
        onMoveNode(
          dragging.nodeId,
          Math.max(16, Math.round(dragging.origX + dx)),
          Math.max(16, Math.round(dragging.origY + dy))
        );
      } else if (panning) {
        const dx = e.clientX - panning.startMouseX;
        const dy = e.clientY - panning.startMouseY;
        setPan({
          x: panning.origPanX + dx,
          y: panning.origPanY + dy,
        });
      } else if (connecting) {
        const world = toWorldCoords(e.clientX, e.clientY);
        setConnecting((prev) => {
          if (!prev) return null;
          const draggedNow =
            prev.hasDragged ||
            (prev.pointerDown &&
              Math.hypot(
                e.clientX - prev.startClientX,
                e.clientY - prev.startClientY
              ) > 5);
          return {
            ...prev,
            mouseWorldX: world.x,
            mouseWorldY: world.y,
            hasDragged: draggedNow,
          };
        });
      }
    };

    const handleMouseUp = () => {
      if (dragging) setDragging(null);
      if (panning) setPanning(null);
      if (connecting) {
        setConnecting((prev) => {
          if (!prev) return null;
          // If user dragged onto empty space and released, cancel cleanly
          if (prev.pointerDown && prev.hasDragged) {
            return null;
          }
          // If user simply clicked an anchor (no drag), keep wiring active in click-to-connect mode
          if (prev.pointerDown && !prev.hasDragged) {
            return { ...prev, pointerDown: false };
          }
          return prev;
        });
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragging, panning, connecting, zoom, onMoveNode, toWorldCoords]);

  const getOutputPortCoords = useCallback(
    (node: WorkflowNode, portId: PortId) => {
      const measured = portOffsets[`${node.id}:out:${portId}`];
      if (measured) {
        return {
          x: node.x + measured.dx,
          y: node.y + measured.dy,
        };
      }
      const dims = getNodeDimensions(node, { readOnly });
      const ports = getOutputPortsForKind(node.kind);
      const idx = Math.max(
        0,
        ports.findIndex((p) => p.id === portId)
      );
      const count = ports.length;
      const ratio = count === 1 ? 0.5 : idx === 0 ? 0.27 : 0.73;
      return {
        x: node.x + dims.width * ratio,
        y: node.y + dims.height,
      };
    },
    [portOffsets, readOnly]
  );

  const getInputPortCoords = useCallback(
    (node: WorkflowNode) => {
      const measured = portOffsets[`${node.id}:in`];
      if (measured) {
        return {
          x: node.x + measured.dx,
          y: node.y + measured.dy,
        };
      }
      const dims = getNodeDimensions(node, { readOnly });
      return {
        x: node.x + dims.width / 2,
        y: node.y,
      };
    },
    [portOffsets, readOnly]
  );

  const buildBezierPath = (
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ) => {
    const dy = Math.max(48, Math.abs(y2 - y1) * 0.55);
    const c1y = y1 + dy;
    const c2y = y2 - dy;
    const path = `M ${x1} ${y1} C ${x1} ${c1y}, ${x2} ${c2y}, ${x2} ${y2}`;
    // Midpoint at t=0.5 for label placement
    const midX = 0.125 * x1 + 0.375 * x1 + 0.375 * x2 + 0.125 * x2;
    const midY = 0.125 * y1 + 0.375 * c1y + 0.375 * c2y + 0.125 * y2;
    return { path, midX, midY };
  };

  const measureNodeHeights = useCallback((): Record<string, number> => {
    const heights: Record<string, number> = {};
    if (zoom === 0) return heights;
    nodeElRefs.current.forEach((el, nodeId) => {
      const rect = el.getBoundingClientRect();
      if (rect.height > 0) {
        heights[nodeId] = Math.ceil(rect.height / zoom);
      }
    });
    return heights;
  }, [zoom]);

  const handleCenterView = useCallback(() => {
    if (nodes.length === 0) {
      setPan({ x: 30, y: 20 });
      setZoom(0.95);
      return;
    }
    const targetZoom = 0.88;
    const minX = Math.min(...nodes.map((n) => n.x));
    const maxX = Math.max(
      ...nodes.map((n) => n.x + getNodeDimensions(n, { readOnly }).width)
    );
    const minY = Math.min(...nodes.map((n) => n.y));
    const graphWidth = (maxX - minX) * targetZoom;
    const viewportWidth = viewportRef.current?.clientWidth ?? 0;

    const centeredX =
      viewportWidth > graphWidth + 64
        ? Math.round((viewportWidth - graphWidth) / 2 - minX * targetZoom)
        : Math.round(48 - minX * targetZoom);

    setZoom(targetZoom);
    setPan({
      x: centeredX,
      y: Math.round(28 - minY * targetZoom),
    });
  }, [nodes, readOnly]);

  // Center graph after initial mount or after clicking Auto-aligner (using fresh post-layout node coordinates)
  useEffect(() => {
    if (pendingCenterRef.current && nodes.length > 0) {
      pendingCenterRef.current = false;
      handleCenterView();
    }
  }, [nodes, handleCenterView]);

  const handleAddFromPalette = (kind: WorkflowBrickKind) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) {
      onAddNode(kind);
      return;
    }
    const centerWorld = toWorldCoords(
      rect.left + rect.width * 0.48,
      rect.top + rect.height * 0.35
    );
    const jitter = (nodes.length % 4) * 28;
    onAddNode(kind, {
      x: Math.max(40, Math.round(centerWorld.x - 135 + jitter)),
      y: Math.max(36, Math.round(centerWorld.y - 60 + jitter)),
    });
  };

  const handleOutputAnchorMouseDown = (
    e: React.MouseEvent,
    node: WorkflowNode,
    portId: PortId,
    portLabel: string
  ) => {
    e.stopPropagation();
    e.preventDefault();

    // If user started wiring from a target input anchor, clicking this output completes the link
    if (connecting?.origin === 'input') {
      if (connecting.targetId !== node.id) {
        onConnect(node.id, portId, connecting.targetId);
      }
      setConnecting(null);
      return;
    }

    // Clicking the same active output anchor again cancels click-to-connect mode
    if (
      connecting?.origin === 'output' &&
      connecting.sourceId === node.id &&
      connecting.sourcePort === portId &&
      !connecting.pointerDown
    ) {
      setConnecting(null);
      return;
    }

    const world = toWorldCoords(e.clientX, e.clientY);
    setConnecting({
      origin: 'output',
      sourceId: node.id,
      sourcePort: portId,
      portLabel,
      mouseWorldX: world.x,
      mouseWorldY: world.y,
      startClientX: e.clientX,
      startClientY: e.clientY,
      pointerDown: true,
      hasDragged: false,
    });
  };

  const handleOutputAnchorMouseUp = (
    e: React.MouseEvent,
    node: WorkflowNode,
    portId: PortId
  ) => {
    // Complete drag-to-connect when dragging from an input anchor onto an output choice/anchor
    if (
      connecting?.origin === 'input' &&
      connecting.pointerDown &&
      connecting.hasDragged &&
      connecting.targetId !== node.id
    ) {
      e.stopPropagation();
      onConnect(node.id, portId, connecting.targetId);
      setConnecting(null);
    }
  };

  const handleInputAnchorMouseDown = (
    e: React.MouseEvent,
    node: WorkflowNode
  ) => {
    e.stopPropagation();
    e.preventDefault();

    // If user started wiring from an output choice/anchor, clicking this input completes the link
    if (connecting?.origin === 'output') {
      if (connecting.sourceId !== node.id) {
        onConnect(connecting.sourceId, connecting.sourcePort, node.id);
      }
      setConnecting(null);
      return;
    }

    // Clicking the same active input anchor again cancels click-to-connect mode
    if (
      connecting?.origin === 'input' &&
      connecting.targetId === node.id &&
      !connecting.pointerDown
    ) {
      setConnecting(null);
      return;
    }

    const world = toWorldCoords(e.clientX, e.clientY);
    setConnecting({
      origin: 'input',
      targetId: node.id,
      portLabel: node.title,
      mouseWorldX: world.x,
      mouseWorldY: world.y,
      startClientX: e.clientX,
      startClientY: e.clientY,
      pointerDown: true,
      hasDragged: false,
    });
  };

  const handleInputTargetMouseUp = (
    e: React.MouseEvent,
    targetNodeId: string
  ) => {
    // Complete drag-to-connect when dragging from an output anchor onto a target node or input anchor
    if (
      connecting?.origin === 'output' &&
      connecting.pointerDown &&
      connecting.hasDragged &&
      connecting.sourceId !== targetNodeId
    ) {
      e.stopPropagation();
      onConnect(connecting.sourceId, connecting.sourcePort, targetNodeId);
      setConnecting(null);
    }
  };

  const paletteBricks: { kind: WorkflowBrickKind; short: string }[] = [
    { kind: 'Action fixe', short: 'Action fixe' },
    { kind: 'Action IA', short: 'Action IA' },
    { kind: 'Règle fixe', short: 'Règle fixe' },
    { kind: 'Jugement IA', short: 'Jugement IA' },
    { kind: 'Action humaine', short: 'Action humaine' },
    { kind: "Zone d'essai", short: "Zone d'essai" },
  ];

  // Live preview wire coordinates (supports output -> cursor and cursor -> input)
  const livePreviewCurve = useMemo(() => {
    if (!connecting) return null;
    if (connecting.origin === 'output') {
      const srcNode = nodeMap.get(connecting.sourceId);
      if (!srcNode) return null;
      const start = getOutputPortCoords(srcNode, connecting.sourcePort);
      return buildBezierPath(
        start.x,
        start.y,
        connecting.mouseWorldX,
        connecting.mouseWorldY
      );
    }
    const tgtNode = nodeMap.get(connecting.targetId);
    if (!tgtNode) return null;
    const end = getInputPortCoords(tgtNode);
    return buildBezierPath(
      connecting.mouseWorldX,
      connecting.mouseWorldY,
      end.x,
      end.y
    );
  }, [connecting, nodeMap, getOutputPortCoords, getInputPortCoords]);

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)] select-none">
      {/* COMPACT SINGLE-ROW BRICK PALETTE OR READ-ONLY EXECUTION LEGEND */}
      <div className="px-3 py-1.5 bg-[var(--color-surface-card)] border-b border-[var(--color-border)] flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        {readOnly ? (
          <div className="flex items-center gap-3 flex-nowrap text-[11px] font-medium text-[var(--color-muted-foreground)] whitespace-nowrap">
            <span className="font-semibold text-[var(--color-foreground)]">
              Lecture seule (blocs déplaçables) · États :
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-gate-emerald)]" />
              Passée
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-primary-cobalt)]" />
              En cours
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-arbitration-amber)]" />
              En attente
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-stale-crimson)]" />
              En erreur
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-border-strong)]" />
              À venir / Annulée
            </span>
          </div>
        ) : (
          /* Single-row Add Brick Buttons */
          <div className="flex items-center gap-1.5 flex-nowrap">
            <span className="text-[11px] font-semibold text-[var(--color-muted-foreground)] mr-0.5 whitespace-nowrap">
              Ajouter :
            </span>
            {paletteBricks.map(({ kind, short }) => {
              const st = getBrickStyle(kind);
              const Icon = st.icon;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => handleAddFromPalette(kind)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    kind === "Zone d'essai"
                      ? 'bg-[var(--color-human-led-bg)] text-[var(--color-primary-dark)] border-[var(--color-primary-dark)]/30 hover:opacity-90'
                      : 'bg-[var(--color-surface-card)] text-[var(--color-foreground)] border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] hover:border-[var(--color-border-strong)]'
                  }`}
                >
                  <Plus className="w-3 h-3 opacity-60" />
                  <Icon className={`w-3.5 h-3.5 ${st.labelColor}`} />
                  <span>{short}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 2D INTERACTIVE VIEWPORT */}
      <div
        ref={viewportRef}
        onMouseDown={(e) => {
          if (connecting) {
            setConnecting(null);
            return;
          }
          setPanning({
            startMouseX: e.clientX,
            startMouseY: e.clientY,
            origPanX: pan.x,
            origPanY: pan.y,
          });
        }}
        className={`relative flex-1 min-h-0 overflow-hidden ${
          panning ? 'cursor-grabbing' : connecting ? 'cursor-crosshair' : 'cursor-grab'
        }`}
        style={{
          backgroundImage: 'radial-gradient(var(--color-border-strong) 1px, transparent 1px)',
          backgroundSize: `${Math.round(22 * zoom)}px ${Math.round(22 * zoom)}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        {/* Active Wiring Hint Banner */}
        {connecting && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 bg-[var(--color-foreground)] text-[var(--color-surface-card)] text-xs px-4 py-2 rounded-xl shadow-lg">
            <span>
              {connecting.origin === 'output' ? (
                <>
                  Cliquez ou relâchez sur le point d’ancrage d’une autre étape pour relier{' '}
                  <strong>« {connecting.portLabel} »</strong>
                </>
              ) : (
                <>
                  Cliquez ou relâchez sur un point d’ancrage de sortie pour alimenter{' '}
                  <strong>« {connecting.portLabel} »</strong>
                </>
              )}
            </span>
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setConnecting(null);
              }}
              className="opacity-80 hover:opacity-100 underline text-[11px]"
            >
              Annuler (Échap)
            </button>
          </div>
        )}

        {/* BLANK CANVAS ONBOARDING OVERLAY */}
        {nodes.length === 0 && (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="absolute inset-0 z-20 flex items-center justify-center p-6 pointer-events-none"
          >
            <div className="pointer-events-auto max-w-xl w-full bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-2xl p-7 shadow-sm space-y-6 text-center">
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-[var(--color-foreground)]">
                  Canevas vierge prêt à concevoir
                </h2>
                <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed max-w-md mx-auto">
                  Ajoutez librement vos étapes, vos contrôles fixes ou IA, vos branches d’erreur et vos Zones d’essai bornées — ou démarrez depuis un modèle métier.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                  Démarrer avec une première brique
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {paletteBricks.map(({ kind, short }) => {
                    const st = getBrickStyle(kind);
                    const Icon = st.icon;
                    return (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => onAddNode(kind, { x: 340, y: 60 })}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--color-surface-base)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:border-[var(--color-badge-cobalt-border)] hover:bg-[var(--color-badge-cobalt-bg)] transition-colors"
                      >
                        <Icon className={`w-3.5 h-3.5 ${st.labelColor}`} />
                        <span>{short}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--color-border)] space-y-2.5 text-left">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)] text-center">
                  Ou charger un modèle prêt à l'emploi
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {WORKFLOW_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onLoadTemplate(tpl)}
                      className="text-left p-3 rounded-xl border border-[var(--color-border)] hover:border-[var(--color-primary-cobalt)] hover:bg-[var(--color-badge-cobalt-bg)] transition-colors space-y-1"
                    >
                      <div className="text-[10px] font-semibold text-[var(--color-badge-cobalt-fg)]">
                        {tpl.category}
                      </div>
                      <div className="text-xs font-semibold text-[var(--color-foreground)] leading-snug">
                        {tpl.name}
                      </div>
                      <p className="text-[11px] text-[var(--color-muted-foreground)] line-clamp-2 leading-snug">
                        {tpl.subtitle}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TRANSFORMED 2D WORLD LAYER */}
        <div
          className="absolute inset-0 origin-top-left"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          {/* SVG WIRES LAYER */}
          <svg
            className="absolute top-0 left-0 overflow-visible pointer-events-none"
            width="1"
            height="1"
          >
            <defs>
              {[
                { id: 'arrow-slate', color: 'var(--color-muted-foreground)' },
                { id: 'arrow-blue', color: 'var(--color-primary-cobalt)' },
                { id: 'arrow-emerald', color: 'var(--color-gate-emerald)' },
                { id: 'arrow-amber', color: 'var(--color-arbitration-amber)' },
                { id: 'arrow-crimson', color: 'var(--color-stale-crimson)' },
              ].map((m) => (
                <marker
                  key={m.id}
                  id={m.id}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={m.color} />
                </marker>
              ))}
            </defs>

            {edges.map((edge) => {
              const src = nodeMap.get(edge.sourceId);
              const tgt = nodeMap.get(edge.targetId);
              if (!src || !tgt) return null;
              const start = getOutputPortCoords(src, edge.sourcePort);
              const end = getInputPortCoords(tgt);
              const { path, midX, midY } = buildBezierPath(
                start.x,
                start.y,
                end.x,
                end.y
              );

              const isSelected =
                !readOnly &&
                selection.type === 'edge' &&
                selection.edgeId === edge.id;
              const isActiveSim = simActiveEdgeId === edge.id;
              const srcStepStatus = readOnly ? stepDetails?.[src.id]?.status : undefined;
              const tgtStepStatus = readOnly ? stepDetails?.[tgt.id]?.status : undefined;
              const isTraveledEdge =
                readOnly &&
                srcStepStatus === 'completed' &&
                tgtStepStatus !== undefined &&
                tgtStepStatus !== 'pending';
              const stroke = isTraveledEdge
                ? tgtStepStatus === 'error'
                  ? 'var(--color-stale-crimson)'
                  : tgtStepStatus === 'waiting'
                    ? 'var(--color-arbitration-amber)'
                    : tgtStepStatus === 'running'
                      ? 'var(--color-primary-cobalt)'
                      : 'var(--color-gate-emerald)'
                : getEdgeStroke(edge.sourcePort, isSelected, isActiveSim);
              const markerId =
                isTraveledEdge && tgtStepStatus === 'error'
                  ? 'arrow-crimson'
                  : isTraveledEdge && tgtStepStatus === 'waiting'
                    ? 'arrow-amber'
                    : isTraveledEdge && tgtStepStatus === 'running'
                      ? 'arrow-blue'
                      : isTraveledEdge
                        ? 'arrow-emerald'
                        : isActiveSim || isSelected
                          ? 'arrow-blue'
                          : edge.sourcePort === 'pass' || edge.sourcePort === 'loop_valid'
                            ? 'arrow-emerald'
                            : edge.sourcePort === 'fail' || edge.sourcePort === 'loop_limit'
                              ? 'arrow-amber'
                              : edge.sourcePort === 'error'
                                ? 'arrow-crimson'
                                : 'arrow-slate';

              return (
                <g key={edge.id} className="pointer-events-auto">
                  {/* Wide transparent hit area for easy clicking */}
                  {!readOnly && (
                    <path
                      d={path}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={18}
                      className="cursor-pointer"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect({ type: 'edge', edgeId: edge.id });
                      }}
                    />
                  )}
                  <path
                    d={path}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isSelected || isActiveSim || isTraveledEdge ? 3 : 2}
                    strokeDasharray={
                      edge.sourcePort === 'error' ? '6 4' : undefined
                    }
                    markerEnd={`url(#${markerId})`}
                    className="pointer-events-none transition-colors"
                  />

                  {/* Mid-wire label or selected delete badge */}
                  {(edge.label || isSelected) && (
                    <foreignObject
                      x={midX - 80}
                      y={midY - 14}
                      width={160}
                      height={28}
                      className="overflow-visible pointer-events-auto"
                    >
                      <div className="flex items-center justify-center">
                        <div
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            if (readOnly) return;
                            e.stopPropagation();
                            onSelect({ type: 'edge', edgeId: edge.id });
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border shadow-xs whitespace-nowrap ${
                            readOnly ? 'cursor-default' : 'cursor-pointer'
                          } ${
                            isSelected
                              ? 'bg-[var(--color-primary-cobalt)] text-white border-[var(--color-primary-cobalt)]'
                              : edge.sourcePort === 'error'
                                ? 'bg-[var(--color-stale-bg)] text-[var(--color-stale-crimson)] border-[var(--color-stale-crimson)]/35'
                                : edge.sourcePort === 'fail' ||
                                    edge.sourcePort === 'loop_limit'
                                  ? 'bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)] border-[var(--color-arbitration-amber)]/35'
                                  : edge.sourcePort === 'pass' ||
                                      edge.sourcePort === 'loop_valid'
                                    ? 'bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)] border-[var(--color-gate-emerald)]/35'
                                    : 'bg-[var(--color-surface-card)] text-[var(--color-muted-foreground)] border-[var(--color-border)]'
                          }`}
                        >
                          <span>{edge.label || 'Lien'}</span>
                          {!readOnly && isSelected && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteEdge(edge.id);
                              }}
                              title="Supprimer ce lien"
                              className="ml-0.5 hover:opacity-75"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </foreignObject>
                  )}
                </g>
              );
            })}
          </svg>

          {/* NODES LAYER */}
          {nodes.map((node) => {
            const dims = getNodeDimensions(node, { readOnly });
            const style = getBrickStyle(node.kind);
            const Icon = style.icon;
            const ports = getOutputPortsForKind(node.kind);

            const isNodeSelected =
              selection.type === 'node' && selection.nodeId === node.id;
            const isActiveSim = simActiveNodeId === node.id;
            const latestEv = latestEventByNode[node.id];
            const isValidInputTarget =
              connecting?.origin === 'output' && connecting.sourceId !== node.id;
            const isInputOrigin =
              connecting?.origin === 'input' && connecting.targetId === node.id;
            const isValidOutputHost =
              connecting?.origin === 'input' && connecting.targetId !== node.id;
            const hasIncomingEdge = connectedInputNodes.has(node.id);

            const isLoop = node.kind === "Zone d'essai" && !!node.loopData;
            const orangeConnected = isLoop
              ? edges.some(
                  (e) =>
                    e.sourceId === node.id && e.sourcePort === 'loop_limit'
                )
              : true;
            const suboptimalOrder =
              !readOnly && isLoop && hasSuboptimalOrderInLoop(node);
            const liveAttempt = simAttemptByLoop[node.id];
            const execDetail = readOnly ? stepDetails?.[node.id] : undefined;
            const execMeta = execDetail
              ? getExecutionStatusMeta(execDetail.status)
              : null;

            return (
              <div
                key={node.id}
                ref={(el) => registerNodeRef(node.id, el)}
                style={{
                  left: node.x,
                  top: node.y,
                  width: dims.width,
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  if (readOnly) {
                    onSelect({ type: 'node', nodeId: node.id });
                    setDragging({
                      nodeId: node.id,
                      startMouseX: e.clientX,
                      startMouseY: e.clientY,
                      origX: node.x,
                      origY: node.y,
                      moved: false,
                    });
                    return;
                  }
                  if (connecting?.origin === 'output') {
                    if (connecting.sourceId !== node.id) {
                      onConnect(connecting.sourceId, connecting.sourcePort, node.id);
                    }
                    setConnecting(null);
                    return;
                  }
                  if (connecting?.origin === 'input') {
                    if (connecting.targetId === node.id) {
                      setConnecting(null);
                    }
                    return;
                  }
                  onSelect({ type: 'node', nodeId: node.id });
                  setDragging({
                    nodeId: node.id,
                    startMouseX: e.clientX,
                    startMouseY: e.clientY,
                    origX: node.x,
                    origY: node.y,
                    moved: false,
                  });
                }}
                onMouseUp={(e) => {
                  if (!readOnly) handleInputTargetMouseUp(e, node.id);
                }}
                className={`absolute rounded-xl transition-shadow ${
                  readOnly && execMeta
                    ? `${execMeta.cardClass} ${
                        isNodeSelected
                          ? 'ring-2 ring-[var(--color-primary-cobalt)] shadow-lg'
                          : ''
                      }`
                    : isLoop
                      ? `border-2 border-dashed bg-[var(--color-surface-base)] ${
                          isActiveSim
                            ? 'border-[var(--color-primary-cobalt)] ring-2 ring-[var(--color-primary-cobalt)]/25 shadow-md'
                            : isNodeSelected
                              ? 'border-[var(--color-primary-cobalt)] ring-2 ring-[var(--color-primary-cobalt)]/15 shadow-sm'
                              : 'border-[var(--color-primary-dark)]/45 hover:border-[var(--color-primary-dark)]/70 shadow-xs'
                        }`
                      : `bg-[var(--color-surface-card)] border ${
                          isActiveSim
                            ? 'border-[var(--color-primary-cobalt)] ring-2 ring-[var(--color-primary-cobalt)]/25 shadow-md'
                            : isNodeSelected
                              ? 'border-[var(--color-primary-cobalt)] ring-2 ring-[var(--color-primary-cobalt)]/15 shadow-sm'
                              : latestEv?.outcome === 'failed'
                                ? 'border-[var(--color-stale-crimson)]/60 shadow-xs'
                                : latestEv?.outcome === 'passed'
                                  ? 'border-[var(--color-gate-emerald)]/60 shadow-xs'
                                  : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)] shadow-[var(--shadow-card)]'
                        }`
                } ${
                  !readOnly && isValidInputTarget
                    ? 'ring-2 ring-[var(--color-primary-cobalt)]/50 border-[var(--color-primary-cobalt)] cursor-pointer'
                    : 'cursor-move'
                }`}
              >
                {/* TOP INPUT PORT ANCHOR HANDLE */}
                <WorkflowPortAnchor
                  anchorRef={(el) => registerPortRef(`${node.id}:in`, el)}
                  tone="neutral"
                  connected={hasIncomingEdge}
                  active={!readOnly && isInputOrigin}
                  validTarget={!readOnly && isValidInputTarget}
                  ariaLabel={`Point d'ancrage d'entrée de ${node.title}`}
                  title={
                    readOnly
                      ? `Entrée de « ${node.title} »`
                      : isValidInputTarget
                        ? `Relier vers « ${node.title} »`
                        : `Point d'ancrage d'entrée — cliquer ou glisser depuis une sortie pour relier « ${node.title} »`
                  }
                  className={`absolute -top-2 left-1/2 -translate-x-1/2 z-20 ${
                    readOnly ? 'pointer-events-none' : ''
                  }`}
                  onMouseDown={(e) => {
                    if (!readOnly) handleInputAnchorMouseDown(e, node);
                  }}
                  onMouseUp={(e) => {
                    if (!readOnly) handleInputTargetMouseUp(e, node.id);
                  }}
                  onClick={(e) => e.stopPropagation()}
                />

                {/* READ-ONLY EXECUTION STATUS STRIP */}
                {readOnly && execMeta && execDetail && (
                  <div
                    className={`px-3 py-1 rounded-t-[10px] flex items-center justify-between gap-2 text-[10px] font-semibold ${execMeta.bannerClass}`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {execDetail.status === 'completed' && (
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                      )}
                      {execDetail.status === 'running' && (
                        <span className="w-2 h-2 rounded-full bg-[var(--color-primary-cobalt)] animate-pulse" />
                      )}
                      {execDetail.status === 'waiting' && (
                        <Clock className="w-3 h-3 shrink-0" />
                      )}
                      {execDetail.status === 'error' && (
                        <XCircle className="w-3 h-3 shrink-0" />
                      )}
                      {execDetail.status === 'cancelled' && (
                        <Ban className="w-3 h-3 shrink-0" />
                      )}
                      <span>{execMeta.label}</span>
                    </span>
                    {execDetail.duration && (
                      <span className="tabular-nums opacity-85">
                        {execDetail.duration}
                      </span>
                    )}
                  </div>
                )}

                {isLoop && node.loopData ? (
                  /* ==================== ZONE D'ESSAI CONTAINER NODE ==================== */
                  <div className="flex flex-col">
                    {/* Loop Header */}
                    <div
                      className={`px-3.5 py-2.5 border-b border-[var(--color-primary-dark)]/25 bg-[var(--color-surface-card)] ${
                        readOnly && execMeta ? '' : 'rounded-t-xl'
                      } flex items-center justify-between gap-2`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-md bg-[var(--color-human-led-bg)] text-[var(--color-primary-dark)] flex items-center justify-center shrink-0">
                          <Repeat className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--color-foreground)] truncate">
                            {node.title}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded tabular-nums ${
                                liveAttempt
                                  ? 'bg-[var(--color-primary-cobalt)] text-white'
                                  : 'bg-[var(--color-human-led-bg)] text-[var(--color-primary-dark)]'
                              }`}
                            >
                              {execDetail?.attemptLabel
                                ? execDetail.attemptLabel
                                : liveAttempt
                                  ? `Essai ${liveAttempt}/${node.loopData.maxAttempts}`
                                  : `↻ Max ${node.loopData.maxAttempts} essais`}
                            </span>
                            {!readOnly && (
                              <button
                                type="button"
                                onMouseDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleLoopStrategy(node.id);
                                }}
                                className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--color-surface-muted)] text-[var(--color-muted-foreground)] hover:bg-[var(--color-human-led-bg)] hover:text-[var(--color-primary-dark)] transition-colors"
                                title="Basculer Arrêt rapide / Agrégation"
                              >
                                {node.loopData.strategy}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {!readOnly && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteNode(node.id);
                          }}
                          title="Supprimer cette Zone d'essai"
                          className="p-1 text-[var(--color-muted-foreground)] hover:text-[var(--color-stale-crimson)] rounded hover:bg-[var(--color-stale-bg)] transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* FinOps Gate Order Suggestion */}
                    {suboptimalOrder && (
                      <div
                        onMouseDown={(e) => e.stopPropagation()}
                        className="mx-3 mt-2.5 rounded-lg bg-[var(--color-arbitration-bg)] border border-[var(--color-arbitration-amber)]/35 px-2.5 py-2 flex items-center justify-between gap-2 text-[10px] text-[var(--color-help-example-text)]"
                      >
                        <div className="flex items-start gap-1.5 leading-snug">
                          <Lightbulb className="w-3.5 h-3.5 text-[var(--color-arbitration-amber)] shrink-0 mt-0.5" />
                          <span>
                            Placez vos règles fixes avant le jugement IA pour économiser des appels IA.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOptimizeLoopOrder(node.id);
                          }}
                          className="shrink-0 px-2 py-1 rounded bg-[var(--color-surface-card)] border border-[var(--color-arbitration-amber)]/40 font-semibold text-[var(--color-arbitration-amber)] hover:opacity-90"
                        >
                          Optimiser
                        </button>
                      </div>
                    )}

                    {/* Variable Internal Steps & Gates List */}
                    <div className="p-3 space-y-2">
                      {node.loopData.items.length === 0 ? (
                        <div className="text-[11px] text-[var(--color-muted-foreground)] text-center py-3 border border-dashed border-[var(--color-border)] rounded-lg bg-[var(--color-surface-card)]">
                          Ajoutez une action ou un contrôle ci-dessous
                        </div>
                      ) : (
                        node.loopData.items.map((item, idx) => {
                          const itemSt = getBrickStyle(item.kind);
                          const ItemIcon = itemSt.icon;
                          const isItemSelected =
                            selection.type === 'loop-item' &&
                            selection.nodeId === node.id &&
                            selection.itemId === item.id;
                          const isItemActiveSim =
                            simActiveInnerItemId === item.id;
                          const itemEv = latestEventByNode[`inner:${item.id}`];

                          return (
                            <div
                              key={item.id}
                              onMouseDown={(e) => {
                                if (isValidInputTarget) return;
                                e.stopPropagation();
                              }}
                              onClick={(e) => {
                                if (isValidInputTarget) return;
                                e.stopPropagation();
                                onSelect({
                                  type: 'loop-item',
                                  nodeId: node.id,
                                  itemId: item.id,
                                });
                              }}
                              className={`bg-[var(--color-surface-card)] rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                isItemActiveSim
                                  ? 'border-[var(--color-primary-cobalt)] ring-2 ring-[var(--color-primary-cobalt)]/20'
                                  : isItemSelected
                                    ? 'border-[var(--color-primary-cobalt)] bg-[var(--color-badge-cobalt-bg)]'
                                    : itemEv?.outcome === 'failed'
                                      ? 'border-[var(--color-stale-crimson)]/60'
                                      : itemEv?.outcome === 'passed'
                                        ? 'border-[var(--color-gate-emerald)]/60'
                                        : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)]'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${itemSt.iconBg}`}
                                >
                                  <ItemIcon className="w-3.5 h-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`text-[10px] font-semibold ${itemSt.labelColor}`}
                                    >
                                      {item.kind}
                                    </span>
                                    {itemEv?.outcome === 'passed' && (
                                      <CheckCircle2 className="w-3 h-3 text-[var(--color-gate-emerald)]" />
                                    )}
                                    {itemEv?.outcome === 'failed' && (
                                      <XCircle className="w-3 h-3 text-[var(--color-stale-crimson)]" />
                                    )}
                                  </div>
                                  <div className="text-xs font-medium text-[var(--color-foreground)] truncate">
                                    {item.title}
                                  </div>
                                </div>
                              </div>

                              {!readOnly && (
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onMoveLoopItem(node.id, item.id, 'up');
                                    }}
                                    className="p-0.5 text-[var(--color-muted-foreground)] hover:text-[var(--color-primary-cobalt)] disabled:opacity-25"
                                    title="Monter"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      idx === node.loopData!.items.length - 1
                                    }
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onMoveLoopItem(node.id, item.id, 'down');
                                    }}
                                    className="p-0.5 text-[var(--color-muted-foreground)] hover:text-[var(--color-primary-cobalt)] disabled:opacity-25"
                                    title="Descendre"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDeleteLoopItem(node.id, item.id);
                                    }}
                                    className="p-0.5 text-[var(--color-muted-foreground)] hover:text-[var(--color-stale-crimson)]"
                                    title="Retirer de la boucle"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}

                      {/* Quick-add variable gates/actions inside the Zone d'essai */}
                      {!readOnly && (
                        <div
                          onMouseDown={(e) => e.stopPropagation()}
                          className="flex items-center gap-1 pt-1 flex-wrap"
                        >
                          {(
                            ['Action IA', 'Règle fixe', 'Jugement IA'] as LoopInnerKind[]
                          ).map((k) => (
                            <button
                              key={k}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onAddLoopItem(node.id, k);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium bg-[var(--color-surface-card)] border border-[var(--color-border)] text-[var(--color-muted-foreground)] hover:border-[var(--color-primary-dark)]/40 hover:text-[var(--color-primary-dark)] transition-colors"
                            >
                              <Plus className="w-2.5 h-2.5" />
                              <span>{k}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {readOnly && (
                        <div
                          onMouseDown={(e) => e.stopPropagation()}
                          className="flex items-center gap-1.5 pt-1 flex-wrap"
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelect({ type: 'node', nodeId: node.id });
                              onQuickStepAction?.(node.id, 'inspect');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-[var(--color-surface-card)] border border-[var(--color-border)] text-[var(--color-foreground)] hover:border-[var(--color-primary-cobalt)] hover:text-[var(--color-primary-cobalt)] transition-colors"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Détail d’exécution</span>
                          </button>
                          {execDetail?.status === 'error' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onQuickStepAction?.(node.id, 'retry');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-[var(--color-stale-bg)] border border-[var(--color-stale-crimson)]/40 text-[var(--color-stale-crimson)] hover:opacity-90"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Relancer</span>
                            </button>
                          )}
                        </div>
                      )}

                      {!readOnly && !orangeConnected && (
                        <div className="rounded-lg bg-[var(--color-arbitration-bg)] border border-[var(--color-arbitration-amber)]/45 px-2.5 py-1.5 flex items-center gap-1.5 text-[10px] font-medium text-[var(--color-help-example-text)]">
                          <AlertTriangle className="w-3.5 h-3.5 text-[var(--color-arbitration-amber)] shrink-0" />
                          <span>
                            Reliez la sortie orange « Limite atteinte » pour publier.
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Loop Mandatory Output Ports with circular anchor dots */}
                    <div className="px-3 pt-2 pb-3 border-t border-[var(--color-primary-dark)]/25 bg-[var(--color-surface-card)] rounded-b-xl grid grid-cols-2 gap-2">
                      {ports.map((port) => {
                        const isOrange = port.id === 'loop_limit';
                        const isMissing = isOrange && !orangeConnected;
                        const isPortConnected = connectedOutputPorts.has(
                          `${node.id}:${port.id}`
                        );
                        const isPortActive =
                          connecting?.origin === 'output' &&
                          connecting.sourceId === node.id &&
                          connecting.sourcePort === port.id;

                        return (
                          <div key={port.id} className="relative flex flex-col">
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                if (!readOnly) {
                                  handleOutputAnchorMouseDown(
                                    e,
                                    node,
                                    port.id,
                                    port.label
                                  );
                                }
                              }}
                              onMouseUp={(e) => {
                                if (!readOnly) {
                                  handleOutputAnchorMouseUp(e, node, port.id);
                                }
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (readOnly) {
                                  onSelect({ type: 'node', nodeId: node.id });
                                }
                              }}
                              className={`w-full flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-all ${
                                readOnly ? 'cursor-default' : 'cursor-crosshair'
                              } ${
                                isPortActive
                                  ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)] border-[var(--color-primary-cobalt)] ring-2 ring-[var(--color-primary-cobalt)]/25'
                                  : !readOnly && isValidOutputHost
                                    ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)] border-[var(--color-primary-cobalt)] hover:opacity-95'
                                    : port.id === 'loop_valid'
                                      ? 'bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)] border-[var(--color-gate-emerald)]/35'
                                      : isMissing && !readOnly
                                        ? 'bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)] border-[var(--color-arbitration-amber)]'
                                        : 'bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)] border-[var(--color-arbitration-amber)]/35'
                              }`}
                              title={
                                readOnly
                                  ? `Sortie « ${port.label} »`
                                  : `Cliquer ou glisser depuis « ${port.label} » pour relier cette sortie`
                              }
                            >
                              <span className="truncate">{port.label}</span>
                            </button>

                            {/* Circular Output Anchor Dot centered under the choice */}
                            <WorkflowPortAnchor
                              anchorRef={(el) =>
                                registerPortRef(`${node.id}:out:${port.id}`, el)
                              }
                              tone={port.tone}
                              connected={isPortConnected}
                              active={!readOnly && isPortActive}
                              validTarget={!readOnly && isValidOutputHost}
                              ariaLabel={`Point d'ancrage de sortie « ${port.label} » de ${node.title}`}
                              title={
                                readOnly
                                  ? `Sortie « ${port.label} »`
                                  : `Ancrage « ${port.label} » — cliquer ou glisser pour relier`
                              }
                              className={`absolute -bottom-[19px] left-1/2 -translate-x-1/2 z-20 ${
                                readOnly ? 'pointer-events-none' : ''
                              }`}
                              onMouseDown={(e) => {
                                if (!readOnly) {
                                  handleOutputAnchorMouseDown(
                                    e,
                                    node,
                                    port.id,
                                    port.label
                                  );
                                }
                              }}
                              onMouseUp={(e) => {
                                if (!readOnly) {
                                  handleOutputAnchorMouseUp(e, node, port.id);
                                }
                              }}
                              onClick={(e) => e.stopPropagation()}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* ==================== STANDARD BRICK NODE ==================== */
                  <div className="flex flex-col">
                    <div className="p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${style.iconBg}`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`text-[10px] font-semibold ${style.labelColor}`}
                              >
                                {node.kind}
                              </span>
                              {isActiveSim && simIsRunning && (
                                <span className="text-[10px] font-semibold text-[var(--color-badge-cobalt-fg)]">
                                  · En cours
                                </span>
                              )}
                              {!isActiveSim && latestEv?.outcome === 'passed' && (
                                <CheckCircle2 className="w-3 h-3 text-[var(--color-gate-emerald)]" />
                              )}
                              {!isActiveSim && latestEv?.outcome === 'failed' && (
                                <XCircle className="w-3 h-3 text-[var(--color-stale-crimson)]" />
                              )}
                              {!isActiveSim &&
                                latestEv?.outcome === 'escalated' && (
                                  <AlertTriangle className="w-3 h-3 text-[var(--color-arbitration-amber)]" />
                                )}
                            </div>
                            <h3 className="text-xs font-semibold text-[var(--color-foreground)] truncate">
                              {node.title}
                            </h3>
                          </div>
                        </div>

                        {!readOnly && (
                          <button
                            type="button"
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteNode(node.id);
                            }}
                            title="Supprimer cette étape"
                            className="p-1 text-[var(--color-muted-foreground)] hover:text-[var(--color-stale-crimson)] rounded hover:bg-[var(--color-stale-bg)] transition-colors shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <p className="text-[11px] text-[var(--color-muted-foreground)] line-clamp-2 leading-snug">
                        {readOnly && execDetail ? execDetail.summary : node.summary}
                      </p>

                      {/* Read-only quick actions directly on the step card */}
                      {readOnly && (
                        <div
                          onMouseDown={(e) => e.stopPropagation()}
                          className="flex items-center gap-1.5 pt-1 flex-wrap"
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelect({ type: 'node', nodeId: node.id });
                              onQuickStepAction?.(node.id, 'inspect');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-[var(--color-surface-base)] border border-[var(--color-border)] text-[var(--color-foreground)] hover:border-[var(--color-primary-cobalt)] hover:text-[var(--color-primary-cobalt)] transition-colors"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Détail</span>
                          </button>

                          {execDetail?.status === 'waiting' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelect({ type: 'node', nodeId: node.id });
                                onQuickStepAction?.(node.id, 'approve');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-[var(--color-arbitration-bg)] border border-[var(--color-arbitration-amber)]/45 text-[var(--color-arbitration-amber)] hover:opacity-90 transition-opacity"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Valider</span>
                            </button>
                          )}

                          {execDetail?.status === 'error' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelect({ type: 'node', nodeId: node.id });
                                onQuickStepAction?.(node.id, 'retry');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-[var(--color-stale-bg)] border border-[var(--color-stale-crimson)]/45 text-[var(--color-stale-crimson)] hover:opacity-90 transition-opacity"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Relancer</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Explicit Output Port Buttons (Succès/Validé + Erreur/Refus) with circular anchor dots */}
                    <div className="px-2.5 pt-1.5 pb-2.5 border-t border-[var(--color-border)] bg-[var(--color-surface-base)] rounded-b-xl grid grid-cols-2 gap-1.5">
                      {ports.map((port) => {
                        const isPortConnected = connectedOutputPorts.has(
                          `${node.id}:${port.id}`
                        );
                        const isPortActive =
                          connecting?.origin === 'output' &&
                          connecting.sourceId === node.id &&
                          connecting.sourcePort === port.id;

                        return (
                          <div key={port.id} className="relative flex flex-col">
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                if (!readOnly) {
                                  handleOutputAnchorMouseDown(
                                    e,
                                    node,
                                    port.id,
                                    port.label
                                  );
                                }
                              }}
                              onMouseUp={(e) => {
                                if (!readOnly) {
                                  handleOutputAnchorMouseUp(e, node, port.id);
                                }
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (readOnly) {
                                  onSelect({ type: 'node', nodeId: node.id });
                                }
                              }}
                              className={`w-full py-1 px-1.5 rounded-md text-[10px] font-semibold border text-center transition-all truncate ${
                                readOnly ? 'cursor-default' : 'cursor-crosshair'
                              } ${
                                isPortActive
                                  ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)] border-[var(--color-primary-cobalt)] ring-2 ring-[var(--color-primary-cobalt)]/25'
                                  : !readOnly && isValidOutputHost
                                    ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)] border-[var(--color-primary-cobalt)] hover:opacity-95'
                                    : port.tone === 'emerald'
                                      ? 'bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)] border-[var(--color-gate-emerald)]/35'
                                      : port.tone === 'amber'
                                        ? 'bg-[var(--color-arbitration-bg)] text-[var(--color-arbitration-amber)] border-[var(--color-arbitration-amber)]/35'
                                        : port.tone === 'crimson'
                                          ? 'bg-[var(--color-surface-card)] text-[var(--color-stale-crimson)] border-[var(--color-stale-crimson)]/35'
                                          : 'bg-[var(--color-surface-card)] text-[var(--color-foreground)] border-[var(--color-border)]'
                              }`}
                              title={
                                readOnly
                                  ? `Sortie « ${port.label} »`
                                  : `Cliquer ou glisser depuis « ${port.label} » pour relier`
                              }
                            >
                              {port.label}
                            </button>

                            {/* Circular Output Anchor Dot centered under the choice */}
                            <WorkflowPortAnchor
                              anchorRef={(el) =>
                                registerPortRef(`${node.id}:out:${port.id}`, el)
                              }
                              tone={port.tone}
                              connected={isPortConnected}
                              active={!readOnly && isPortActive}
                              validTarget={!readOnly && isValidOutputHost}
                              ariaLabel={`Point d'ancrage de sortie « ${port.label} » de ${node.title}`}
                              title={
                                readOnly
                                  ? `Sortie « ${port.label} »`
                                  : `Ancrage « ${port.label} » — cliquer ou glisser pour relier`
                              }
                              className={`absolute -bottom-[17px] left-1/2 -translate-x-1/2 z-20 ${
                                readOnly ? 'pointer-events-none' : ''
                              }`}
                              onMouseDown={(e) => {
                                if (!readOnly) {
                                  handleOutputAnchorMouseDown(
                                    e,
                                    node,
                                    port.id,
                                    port.label
                                  );
                                }
                              }}
                              onMouseUp={(e) => {
                                if (!readOnly) {
                                  handleOutputAnchorMouseUp(e, node, port.id);
                                }
                              }}
                              onClick={(e) => e.stopPropagation()}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* TOP-LAYER LIVE WIRING PREVIEW SVG (always visible above cards while connecting) */}
          {livePreviewCurve && (
            <svg
              className="absolute top-0 left-0 overflow-visible pointer-events-none z-30"
              width="1"
              height="1"
            >
              <defs>
                <marker
                  id="arrow-preview-blue"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path
                    d="M 0 1.5 L 9 5 L 0 8.5 z"
                    fill="var(--color-primary-cobalt)"
                  />
                </marker>
              </defs>
              <path
                d={livePreviewCurve.path}
                fill="none"
                stroke="var(--color-primary-cobalt)"
                strokeWidth={2.5}
                strokeDasharray="6 4"
                markerEnd="url(#arrow-preview-blue)"
              />
            </svg>
          )}
        </div>

        {/* FLOATING IN-CANVAS AUTO-ALIGN & ZOOM CONTROLS */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-3 z-20 inline-flex items-center gap-1.5 p-1 rounded-xl bg-[var(--color-surface-card)]/95 backdrop-blur-sm border border-[var(--color-border)] shadow-[var(--shadow-card)]"
        >
          <button
            type="button"
            disabled={nodes.length === 0}
            onClick={() => {
              pendingCenterRef.current = true;
              onAutoLayout(measureNodeHeights());
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)] disabled:opacity-40 transition-colors whitespace-nowrap"
            title="Réorganiser automatiquement les étapes sans chevauchement"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)]" />
            <span>Auto-aligner</span>
          </button>

          <span
            aria-hidden="true"
            className="w-px h-4 bg-[var(--color-border)]"
          />

          <div className="inline-flex items-center">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))
              }
              className="p-1.5 rounded-md text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)] transition-colors"
              title="Dézoomer"
              aria-label="Dézoomer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-medium text-[var(--color-muted-foreground)] tabular-nums min-w-[38px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))
              }
              className="p-1.5 rounded-md text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)] transition-colors"
              title="Zoomer"
              aria-label="Zoomer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleCenterView}
              className="ml-0.5 p-1.5 rounded-md text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)] transition-colors"
              title="Recentrer le canevas"
              aria-label="Recentrer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
