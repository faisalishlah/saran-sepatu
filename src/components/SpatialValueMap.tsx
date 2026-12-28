'use client';

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Map as MapIcon,
  List,
  Scale,
  Check,
  Shuffle,
  ExternalLink,
  Share2,
  Download,
  Loader2,
  MessageCircle,
  Plus,
  Minus,
} from 'lucide-react';
import type { FinderAnswers, MatchResult, RunningShoe } from '@/lib/types';
import {
  MAP_MODES,
  computeMapLayout,
  getMapModeConfig,
  priceToXPct,
  type MapMode,
  type MapNode,
} from '@/lib/matching/map-layout';
import {
  DEFAULT_MAP_CAMERA,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  clampCamera,
  panCamera,
  pinchCamera,
  projectPercentToPx,
  zoomCameraAtPoint,
  type MapCamera,
} from '@/lib/matching/map-camera';
import { answersToCatalogQuery } from '@/lib/url-state';
import { getShopeeLink, getTikTokShopLink, getTokopediaLink } from '@/lib/affiliate';
import {
  buildWhatsAppShareUrl,
  copyFinderResultLink,
  shareOrDownloadTop3Card,
} from '@/lib/share-card';
import { trackEvent } from '@/lib/analytics';
import { useCompare } from '@/context/CompareContext';
import {
  ARCH_SUPPORT_LABELS,
  CUSHIONING_LABELS,
  FOOT_WIDTH_LABELS,
  PLATE_LABELS,
  TERRAIN_LABELS,
  USE_CASE_LABELS,
  formatIdrShort,
  formatPriceApprox,
  formatPriceRange,
} from '@/lib/format';
import { ShoeVisual } from './ShoeVisual';

interface SpatialValueMapProps {
  allShoes: RunningShoe[];
  results: MatchResult[];
  totalMatched: number;
  overBudgetFallback: boolean;
  answers: FinderAnswers;
  hasAnyAnswer: boolean;
  mapMode: MapMode;
  onChangeMapMode: (mode: MapMode) => void;
  onSelectShoe: (shoe: RunningShoe, match?: MatchResult) => void;
  onListScrollCollapse?: () => void;
}

const LIST_PAGE_SIZE = 24;

function isControlTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest('[data-map-control="true"]'));
}

function isButtonTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest('button, a'));
}

export function SpatialValueMap({
  allShoes,
  results,
  totalMatched,
  overBudgetFallback,
  answers,
  hasAnyAnswer,
  mapMode,
  onChangeMapMode,
  onSelectShoe,
  onListScrollCollapse,
}: SpatialValueMapProps) {
  const { isInCompare, toggleCompare } = useCompare();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [listVisibleCount, setListVisibleCount] = useState(LIST_PAGE_SIZE);
  const [copiedLink, setCopiedLink] = useState(false);
  const [generatingCard, setGeneratingCard] = useState(false);
  const lastScrollTopRef = useRef(0);

  // Semantic 2D camera state for zoom, pan, and mobile pinch-to-zoom
  const [camera, setCamera] = useState<MapCamera>(DEFAULT_MAP_CAMERA);
  const cameraRef = useRef<MapCamera>(DEFAULT_MAP_CAMERA);
  const [isInteracting, setIsInteracting] = useState(false);
  const [isDraggingMouse, setIsDraggingMouse] = useState(false);
  const suppressClickUntilRef = useRef(0);
  const wheelIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number } | null>(null);
  const stageSizeRef = useRef<{ width: number; height: number } | null>(null);
  const [motionReady, setMotionReady] = useState(false);

  // Keep refs synchronized for native non-passive gesture handlers
  useEffect(() => {
    cameraRef.current = camera;
  }, [camera]);

  useEffect(() => {
    stageSizeRef.current = stageSize;
  }, [stageSize]);

  const applyCamera = (next: MapCamera) => {
    cameraRef.current = next;
    setCamera(next);
  };

  const switchViewMode = (mode: 'map' | 'list') => {
    if (mode !== viewMode) {
      setHoveredId(null);
      setViewMode(mode);
      trackEvent('view_mode_switch', { mode });
    }
  };

  const handleCopyShareLink = async () => {
    const ok = await copyFinderResultLink(answers);
    if (ok) {
      setCopiedLink(true);
      trackEvent('share_link', { source: 'ranking_header' });
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleDownloadShareCard = async () => {
    if (results.length === 0 || generatingCard) return;
    setGeneratingCard(true);
    try {
      const outcome = await shareOrDownloadTop3Card(results, answers);
      trackEvent('share_card_download', { source: 'ranking_header', outcome });
    } catch {
      // Ignore canvas error gracefully
    } finally {
      setGeneratingCard(false);
    }
  };

  // Defer expensive layout recalculations while dragging budget slider rapidly
  const deferredResults = useDeferredValue(results);
  const deferredBudgetMax = useDeferredValue(answers.budgetMax);

  // Measure the 2D stage for pixel-exact GPU translate3d projection
  useEffect(() => {
    if (viewMode !== 'map') return;
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nextSize = { width: rect.width, height: rect.height };
        stageSizeRef.current = nextSize;
        setStageSize(nextSize);
        setCamera((prev) => {
          const clamped = clampCamera(prev, nextSize.width, nextSize.height);
          cameraRef.current = clamped;
          return clamped;
        });
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode]);

  useEffect(() => {
    if (!stageSize || motionReady) return;
    const raf = requestAnimationFrame(() => setMotionReady(true));
    return () => cancelAnimationFrame(raf);
  }, [stageSize, motionReady]);

  // Reset camera when switching visualization axis or toggling view
  useEffect(() => {
    applyCamera(DEFAULT_MAP_CAMERA);
    setIsInteracting(false);
    setIsDraggingMouse(false);
  }, [mapMode, viewMode]);

  // Zoom button & double-tap helpers
  const zoomByFactor = (factor: number, focalX?: number, focalY?: number) => {
    const size = stageSizeRef.current;
    if (!size) return;
    setIsInteracting(false);
    const fx = focalX ?? size.width / 2;
    const fy = focalY ?? size.height / 2;
    applyCamera(
      zoomCameraAtPoint(cameraRef.current, cameraRef.current.scale * factor, fx, fy, size.width, size.height)
    );
  };

  const resetZoom = () => {
    setIsInteracting(false);
    applyCamera(DEFAULT_MAP_CAMERA);
  };

  // Native non-passive touch (pinch + 1-finger pan + double-tap), wheel, mouse drag, and Safari gesture listeners
  useEffect(() => {
    if (viewMode !== 'map') return;
    const el = stageRef.current;
    if (!el) return;

    let pinchState: {
      startCamera: MapCamera;
      startMidX: number;
      startMidY: number;
      startDist: number;
    } | null = null;

    let touchPanState: {
      startX: number;
      startY: number;
      lastX: number;
      lastY: number;
      moved: boolean;
    } | null = null;

    let didGesture = false;
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;

    const getLocalPoint = (clientX: number, clientY: number) => {
      const rect = el.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const getTouchDistanceAndMid = (t1: Touch, t2: Touch) => {
      const p1 = getLocalPoint(t1.clientX, t1.clientY);
      const p2 = getLocalPoint(t2.clientX, t2.clientY);
      return {
        midX: (p1.x + p2.x) / 2,
        midY: (p1.y + p2.y) / 2,
        dist: Math.hypot(p2.x - p1.x, p2.y - p1.y),
      };
    };

    const onTouchStart = (e: TouchEvent) => {
      if (isControlTarget(e.target)) return;
      const size = stageSizeRef.current;
      if (!size) return;

      if (e.touches.length === 2) {
        e.preventDefault();
        const { midX, midY, dist } = getTouchDistanceAndMid(e.touches[0], e.touches[1]);
        pinchState = {
          startCamera: cameraRef.current,
          startMidX: midX,
          startMidY: midY,
          startDist: dist,
        };
        touchPanState = null;
        didGesture = true;
        setHoveredId(null);
        setIsInteracting(true);
      } else if (e.touches.length === 1) {
        const touch = e.touches[0];
        const pt = getLocalPoint(touch.clientX, touch.clientY);
        touchPanState = {
          startX: pt.x,
          startY: pt.y,
          lastX: pt.x,
          lastY: pt.y,
          moved: false,
        };
        pinchState = null;
        didGesture = false;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const size = stageSizeRef.current;
      if (!size) return;

      if (e.touches.length === 2 && pinchState) {
        e.preventDefault();
        const { midX, midY, dist } = getTouchDistanceAndMid(e.touches[0], e.touches[1]);
        const next = pinchCamera(
          pinchState.startCamera,
          pinchState.startMidX,
          pinchState.startMidY,
          pinchState.startDist,
          midX,
          midY,
          dist,
          size.width,
          size.height
        );
        didGesture = true;
        applyCamera(next);
      } else if (e.touches.length === 1 && touchPanState) {
        const touch = e.touches[0];
        const pt = getLocalPoint(touch.clientX, touch.clientY);
        const totalDist = Math.hypot(pt.x - touchPanState.startX, pt.y - touchPanState.startY);

        if (cameraRef.current.scale > 1.01) {
          if (!touchPanState.moved && totalDist > 6) {
            touchPanState.moved = true;
            didGesture = true;
            setHoveredId(null);
            setIsInteracting(true);
          }
          if (touchPanState.moved) {
            e.preventDefault();
            const dx = pt.x - touchPanState.lastX;
            const dy = pt.y - touchPanState.lastY;
            touchPanState.lastX = pt.x;
            touchPanState.lastY = pt.y;
            applyCamera(panCamera(cameraRef.current, dx, dy, size.width, size.height));
          }
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      const size = stageSizeRef.current;

      if (e.touches.length === 1 && pinchState) {
        // Re-anchor smoothly when lifting one finger from a pinch
        const pt = getLocalPoint(e.touches[0].clientX, e.touches[0].clientY);
        pinchState = null;
        touchPanState = {
          startX: pt.x,
          startY: pt.y,
          lastX: pt.x,
          lastY: pt.y,
          moved: true,
        };
        return;
      }

      if (e.touches.length === 0) {
        // Double-tap empty background toggles smooth 2.2x zoom <-> reset
        if (
          size &&
          !didGesture &&
          e.changedTouches.length === 1 &&
          !isButtonTarget(e.target) &&
          !isControlTarget(e.target)
        ) {
          const touch = e.changedTouches[0];
          const pt = getLocalPoint(touch.clientX, touch.clientY);
          const now = Date.now();
          if (now - lastTapTime < 280 && Math.hypot(pt.x - lastTapX, pt.y - lastTapY) < 28) {
            lastTapTime = 0;
            suppressClickUntilRef.current = now + 220;
            setIsInteracting(false);
            if (cameraRef.current.scale > 1.2) {
              applyCamera(DEFAULT_MAP_CAMERA);
            } else {
              applyCamera(
                zoomCameraAtPoint(cameraRef.current, 2.2, pt.x, pt.y, size.width, size.height)
              );
            }
          } else {
            lastTapTime = now;
            lastTapX = pt.x;
            lastTapY = pt.y;
          }
        }

        pinchState = null;
        touchPanState = null;
        setIsInteracting(false);
        if (didGesture) {
          suppressClickUntilRef.current = Date.now() + 140;
          didGesture = false;
        }
      }
    };

    const onGesturePrevent = (e: Event) => {
      if (!isControlTarget(e.target)) {
        e.preventDefault();
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (isControlTarget(e.target)) return;
      const size = stageSizeRef.current;
      if (!size) return;

      e.preventDefault();
      const pt = getLocalPoint(e.clientX, e.clientY);
      const multiplier = e.ctrlKey
        ? Math.exp(-e.deltaY * 0.01)
        : Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0024);
      const nextScale = cameraRef.current.scale * multiplier;

      setIsInteracting(true);
      applyCamera(zoomCameraAtPoint(cameraRef.current, nextScale, pt.x, pt.y, size.width, size.height));

      if (wheelIdleTimerRef.current) clearTimeout(wheelIdleTimerRef.current);
      wheelIdleTimerRef.current = setTimeout(() => setIsInteracting(false), 140);
    };

    // Desktop mouse drag-to-pan when zoomed in
    let mouseDrag: {
      pointerId: number;
      startX: number;
      startY: number;
      lastX: number;
      lastY: number;
      moved: boolean;
    } | null = null;

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (isControlTarget(e.target) || cameraRef.current.scale <= 1.01) return;
      const pt = getLocalPoint(e.clientX, e.clientY);
      mouseDrag = {
        pointerId: e.pointerId,
        startX: pt.x,
        startY: pt.y,
        lastX: pt.x,
        lastY: pt.y,
        moved: false,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!mouseDrag || e.pointerId !== mouseDrag.pointerId) return;
      const size = stageSizeRef.current;
      if (!size) return;

      const pt = getLocalPoint(e.clientX, e.clientY);
      const totalDist = Math.hypot(pt.x - mouseDrag.startX, pt.y - mouseDrag.startY);
      if (!mouseDrag.moved && totalDist > 5) {
        mouseDrag.moved = true;
        setHoveredId(null);
        setIsInteracting(true);
        setIsDraggingMouse(true);
      }

      if (mouseDrag.moved) {
        const dx = pt.x - mouseDrag.lastX;
        const dy = pt.y - mouseDrag.lastY;
        mouseDrag.lastX = pt.x;
        mouseDrag.lastY = pt.y;
        applyCamera(panCamera(cameraRef.current, dx, dy, size.width, size.height));
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!mouseDrag || e.pointerId !== mouseDrag.pointerId) return;
      const moved = mouseDrag.moved;
      mouseDrag = null;
      setIsDraggingMouse(false);
      setIsInteracting(false);
      if (moved) {
        suppressClickUntilRef.current = Date.now() + 140;
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: false });
    el.addEventListener('touchcancel', onTouchEnd, { passive: false });
    el.addEventListener('gesturestart', onGesturePrevent, { passive: false });
    el.addEventListener('gesturechange', onGesturePrevent, { passive: false });
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    return () => {
      if (wheelIdleTimerRef.current) clearTimeout(wheelIdleTimerRef.current);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('gesturestart', onGesturePrevent);
      el.removeEventListener('gesturechange', onGesturePrevent);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [viewMode]);

  // Keyboard zoom shortcuts (+, -, 0)
  useEffect(() => {
    if (viewMode !== 'map') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      const size = stageSizeRef.current;
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        if (!size) return;
        setIsInteracting(false);
        applyCamera(
          zoomCameraAtPoint(
            cameraRef.current,
            cameraRef.current.scale * 1.4,
            size.width / 2,
            size.height / 2,
            size.width,
            size.height
          )
        );
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        if (!size) return;
        setIsInteracting(false);
        applyCamera(
          zoomCameraAtPoint(
            cameraRef.current,
            cameraRef.current.scale / 1.4,
            size.width / 2,
            size.height / 2,
            size.width,
            size.height
          )
        );
      } else if (e.key === '0') {
        setIsInteracting(false);
        applyCamera(DEFAULT_MAP_CAMERA);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode]);

  // Reset list pagination when match set changes
  const firstResultId = results[0]?.shoe.id ?? '';
  useEffect(() => {
    setListVisibleCount(LIST_PAGE_SIZE);
  }, [results.length, firstResultId]);

  const modeConfig = useMemo(() => getMapModeConfig(mapMode), [mapMode]);

  const nodes = useMemo(
    () => computeMapLayout(allShoes, deferredResults, mapMode),
    [allShoes, deferredResults, mapMode]
  );

  const matchById = useMemo(() => {
    const map = new Map<string, MatchResult>();
    results.forEach((r) => map.set(r.shoe.id, r));
    return map;
  }, [results]);

  const budgetLinePct =
    modeConfig.usesPriceX && deferredBudgetMax && deferredBudgetMax > 0
      ? priceToXPct(deferredBudgetMax)
      : null;

  const hoveredNode: MapNode | null = useMemo(
    () => (hoveredId ? nodes.find((n) => n.shoe.id === hoveredId) ?? null : null),
    [hoveredId, nodes]
  );

  const catalogHref = `/katalog${answersToCatalogQuery(answers)}`;

  const handleOpenNode = (node: MapNode) => {
    if (Date.now() < suppressClickUntilRef.current) return;
    onSelectShoe(node.shoe, matchById.get(node.shoe.id));
  };

  const handleStageDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isButtonTarget(e.target) || isControlTarget(e.target)) return;
    const size = stageSizeRef.current;
    const el = stageRef.current;
    if (!size || !el) return;
    const rect = el.getBoundingClientRect();
    const fx = e.clientX - rect.left;
    const fy = e.clientY - rect.top;
    setIsInteracting(false);
    if (cameraRef.current.scale > 1.2) {
      applyCamera(DEFAULT_MAP_CAMERA);
    } else {
      applyCamera(zoomCameraAtPoint(cameraRef.current, 2.2, fx, fy, size.width, size.height));
    }
  };

  const isZoomed = camera.scale > 1.02;
  const showMobileZoomSprites = camera.scale >= 1.45;
  const zoomBoost = 1 + Math.min(0.24, (camera.scale - 1) * 0.08);
  const nodeMotionClass =
    motionReady && !isInteracting ? 'map-node' : 'map-node map-node-instant';

  const getScreenPoint = (xPct: number, yPct: number) => {
    if (!stageSize) return null;
    return projectPercentToPx(xPct, yPct, stageSize.width, stageSize.height, camera);
  };

  const getNodeStyle = (xPct: number, yPct: number, scale = 1): React.CSSProperties => {
    const pt = getScreenPoint(xPct, yPct);
    if (!pt) {
      return {
        left: `${xPct}%`,
        top: `${yPct}%`,
        transform: `translate(-50%, -50%) scale(${scale})`,
      };
    }
    return {
      left: 0,
      top: 0,
      transform: `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`,
    };
  };

  const zone = modeConfig.highlightZone;
  const zoneStyles =
    zone.tone === 'emerald'
      ? {
          box: 'bg-[#059669]/[0.045] ring-1 ring-[#059669]/15',
          badge: 'bg-white/90 text-[#047857]',
        }
      : zone.tone === 'blaze'
      ? {
          box: 'bg-[#FF4D1C]/[0.045] ring-1 ring-[#FF4D1C]/15',
          badge: 'bg-white/90 text-[#FF4D1C]',
        }
      : {
          box: 'bg-[#F5F5F7]/75 ring-1 ring-black/[0.05]',
          badge: 'bg-white/90 text-[#424245]',
        };

  const projectedZone = stageSize
    ? (() => {
        const tl = projectPercentToPx(zone.leftPct, zone.topPct, stageSize.width, stageSize.height, camera);
        const br = projectPercentToPx(
          zone.leftPct + zone.widthPct,
          zone.topPct + zone.heightPct,
          stageSize.width,
          stageSize.height,
          camera
        );
        return {
          left: tl.x,
          top: tl.y,
          width: Math.max(0, br.x - tl.x),
          height: Math.max(0, br.y - tl.y),
        };
      })()
    : null;

  const budgetPx =
    budgetLinePct !== null && stageSize
      ? projectPercentToPx(budgetLinePct, 0, stageSize.width, stageSize.height, camera).x
      : null;

  const hoveredScreen =
    hoveredNode && stageSize
      ? projectPercentToPx(hoveredNode.xPct, hoveredNode.yPct, stageSize.width, stageSize.height, camera)
      : null;

  const visibleListResults = useMemo(
    () => results.slice(0, listVisibleCount),
    [results, listVisibleCount]
  );

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
      {/* Frosted Apple Sporty Map Toolbar */}
      <div className="apple-glass relative z-30 flex items-center justify-between gap-2 border-b border-black/[0.06] px-3 py-2 sm:px-6">
        <div className="relative min-w-0 flex-1">
          <div className="flex items-center gap-2 overflow-x-auto pr-4 no-scrollbar sm:pr-0">
            {viewMode === 'list' && (
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-mono-nums text-[11px] font-semibold sm:hidden ${
                  overBudgetFallback
                    ? 'bg-amber-50 text-amber-800'
                    : 'bg-[#F5F5F7] text-[#1D1D1F]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    overBudgetFallback ? 'bg-amber-500' : 'bg-[#059669]'
                  }`}
                />
                {overBudgetFallback ? 'Terdekat' : totalMatched}
              </span>
            )}

            {/* 5-Axis Segmented Pill */}
            <div
              className={`${
                viewMode === 'list' ? 'hidden sm:inline-flex' : 'inline-flex'
              } shrink-0 items-center rounded-full bg-[#F5F5F7] p-0.5`}
              role="tablist"
              aria-label="Mode visualisasi peta"
            >
              {MAP_MODES.map((m) => {
                const active = m.id === mapMode && viewMode === 'map';
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      onChangeMapMode(m.id);
                      switchViewMode('map');
                    }}
                    title={m.description}
                    className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all sm:py-1 ${
                      active
                        ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    <span className="hidden lg:inline">{m.label}</span>
                    <span className="lg:hidden">{m.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
          {viewMode === 'map' && (
            <div className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-white via-white/85 to-transparent sm:hidden" />
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Peta | Peringkat Segmented Pill */}
          <div className="inline-flex shrink-0 items-center rounded-full bg-[#F5F5F7] p-0.5">
            <button
              type="button"
              onClick={() => switchViewMode('map')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-all sm:px-3 sm:py-1 ${
                viewMode === 'map'
                  ? 'bg-[#FF4D1C] text-white shadow-xs'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
              aria-label="Mode peta koordinat"
            >
              <MapIcon className="h-3 w-3" />
              <span>Peta</span>
            </button>
            <button
              type="button"
              onClick={() => switchViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-all sm:px-3 sm:py-1 ${
                viewMode === 'list'
                  ? 'bg-[#FF4D1C] text-white shadow-xs'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
              aria-label="Mode peringkat rekomendasi"
            >
              <List className="h-3 w-3" />
              <span>Peringkat</span>
            </button>
          </div>

          <span
            className={`hidden items-center gap-1.5 rounded-full bg-[#F5F5F7] px-2.5 py-1 font-mono-nums text-[11px] font-semibold sm:inline-flex ${
              overBudgetFallback ? 'text-amber-700' : 'text-[#1D1D1F]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                overBudgetFallback ? 'bg-amber-500' : 'bg-[#059669]'
              }`}
            />
            {overBudgetFallback ? 'Terdekat' : `${totalMatched}`}
          </span>

          <Link
            href={catalogHref}
            className="hidden items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#6E6E73] transition-colors hover:bg-[#F5F5F7] hover:text-[#1D1D1F] md:inline-flex"
          >
            Katalog
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* RANKED VIEW (Peringkat) */}
      {viewMode === 'list' ? (
        <div
          onScroll={(e) => {
            const top = e.currentTarget.scrollTop;
            if (top > 48 && top > lastScrollTopRef.current) {
              onListScrollCollapse?.();
            }
            lastScrollTopRef.current = top;
          }}
          className="flex-1 overflow-y-auto bg-white px-3 pb-6 pt-4 sm:px-6 sm:py-5 subtle-scroll animate-step-in"
        >
          <div className="mx-auto max-w-6xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
              <div className="flex items-baseline gap-2">
                <h2 className="font-display text-lg font-bold tracking-tight text-[#1D1D1F] sm:text-xl">
                  {results.length} Sepatu
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {results.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-[#F5F5F7] px-3 text-[11px] font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
                    >
                      {copiedLink ? <Check className="h-3 w-3 text-[#059669]" /> : <Share2 className="h-3 w-3" />}
                      {copiedLink ? 'Tersalin' : 'Salin'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadShareCard}
                      disabled={generatingCard}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-[#1D1D1F] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#FF4D1C] disabled:opacity-60"
                    >
                      {generatingCard ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
                      Kartu Top 3
                    </button>
                    {hasAnyAnswer && (
                      <a
                        href={buildWhatsAppShareUrl(results, answers)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackEvent('share_whatsapp', { source: 'ranking_header' })}
                        className="inline-flex h-8 items-center gap-1 rounded-full bg-[#F5F5F7] px-3 text-[11px] font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
                      >
                        <MessageCircle className="h-3 w-3 text-[#059669]" />
                        <span>WA</span>
                      </a>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Active Finder criteria chips */}
            {hasAnyAnswer && (() => {
              const activeChips: string[] = [];
              if (answers.budgetMax) activeChips.push(`≤ ~${formatIdrShort(answers.budgetMax)}`);
              if (answers.use && answers.use !== 'any') activeChips.push(USE_CASE_LABELS[answers.use]);
              if (answers.terrain && answers.terrain !== 'any') activeChips.push(TERRAIN_LABELS[answers.terrain]);
              if (answers.runnerWeight === 'heavy') activeChips.push('BB > 80 kg');
              if (answers.footWidth && answers.footWidth !== 'any') activeChips.push(FOOT_WIDTH_LABELS[answers.footWidth]);
              if (answers.archSupport && answers.archSupport !== 'any') activeChips.push(ARCH_SUPPORT_LABELS[answers.archSupport]);
              if (answers.cushioning && answers.cushioning !== 'any') activeChips.push(CUSHIONING_LABELS[answers.cushioning].split(' ')[0]);
              if (answers.plate && answers.plate !== 'any') activeChips.push(PLATE_LABELS[answers.plate]);
              if (answers.brandOrigin && answers.brandOrigin !== 'any') {
                activeChips.push(answers.brandOrigin === 'local' ? 'Lokal ID' : 'Global');
              }
              if (activeChips.length === 0) return null;
              return (
                <div className="mb-3.5 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar sm:flex-wrap">
                  {activeChips.map((chip) => (
                    <span
                      key={chip}
                      className="inline-flex shrink-0 items-center rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[10.5px] font-medium text-[#424245]"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              );
            })()}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {visibleListResults.map((item, idx) => {
                const compared = isInCompare(item.shoe.slug);
                const primaryReason = hasAnyAnswer ? item.reasons[0] : null;
                return (
                  <article
                    key={item.shoe.id}
                    className={`group flex flex-col overflow-hidden rounded-[24px] bg-white transition-all hover:shadow-[0_14px_34px_rgba(0,0,0,0.08)] ${
                      idx === 0
                        ? 'ring-[1.5px] ring-[#FF4D1C]/50 shadow-[0_8px_24px_rgba(255,77,28,0.08)]'
                        : 'ring-1 ring-black/[0.06]'
                    }`}
                  >
                    <div className="flex flex-row sm:flex-col">
                      <button
                        type="button"
                        onClick={() => onSelectShoe(item.shoe, item)}
                        className="relative flex h-28 w-[112px] shrink-0 flex-col items-center justify-center bg-[#F5F5F7] p-3 focus:outline-none sm:h-40 sm:w-full sm:p-4"
                      >
                        <span
                          className={`absolute left-2 top-2 rounded-full px-2 py-0.5 font-mono-nums text-[9.5px] font-bold sm:left-3 sm:top-3 sm:text-[10px] ${
                            idx === 0
                              ? 'bg-[#FF4D1C] text-white'
                              : 'bg-white/90 text-[#1D1D1F] shadow-xs'
                          }`}
                        >
                          #{idx + 1}
                          {hasAnyAnswer ? ` · ${item.score}%` : ''}
                        </span>
                        <ShoeVisual
                          shoe={item.shoe}
                          className="h-18 w-full transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105 sm:h-28"
                        />
                        <div className="mt-1 hidden items-center gap-1 sm:flex" aria-hidden="true">
                          <span
                            className="h-1.5 w-1.5 rounded-full ring-1 ring-black/10"
                            style={{ backgroundColor: item.shoe.colorway.primary }}
                          />
                          <span
                            className="h-1.5 w-1.5 rounded-full ring-1 ring-black/10"
                            style={{ backgroundColor: item.shoe.colorway.accent }}
                          />
                          <span
                            className="h-1.5 w-1.5 rounded-full ring-1 ring-black/10"
                            style={{ backgroundColor: item.shoe.colorway.outsole }}
                          />
                        </div>
                      </button>

                      <div className="flex min-w-0 flex-1 flex-col justify-center p-3 sm:justify-start sm:p-4 sm:pb-0">
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                          <span className="truncate">{item.shoe.brand}</span>
                          {item.shoe.brandOrigin === 'local' && (
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#059669]"
                              title="Brand Lokal Indonesia"
                            />
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectShoe(item.shoe, item)}
                          className="block max-w-full truncate text-left font-display text-[14px] font-bold tracking-tight text-[#1D1D1F] transition-colors hover:text-[#FF4D1C] sm:text-[15px]"
                        >
                          {item.shoe.name}
                        </button>

                        <div className="mt-1 flex items-baseline justify-between gap-2">
                          <span className="font-mono-nums text-[12.5px] font-bold text-[#1D1D1F]">
                            {formatPriceRange(item.shoe)}
                          </span>
                          {item.promoInBudget && (
                            <span className="text-[10px] font-semibold text-amber-700">
                              Promo
                            </span>
                          )}
                        </div>

                        {primaryReason && (
                          <p className="mt-1.5 line-clamp-1 text-[11px] text-[#6E6E73]">
                            {primaryReason}
                          </p>
                        )}

                        <div className="mt-1.5 font-mono-nums text-[10.5px] font-medium text-[#86868B]">
                          {item.shoe.weightGrams}g · {item.shoe.dropMm}mm ·{' '}
                          {CUSHIONING_LABELS[item.shoe.cushioning].split(' ')[0]}
                        </div>
                      </div>
                    </div>

                    <div className="mt-auto flex items-center gap-1.5 px-3 pb-3 pt-2 sm:px-4 sm:pb-4 sm:pt-3.5">
                      <a
                        href={getShopeeLink(item.shoe)}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() =>
                          trackEvent('affiliate_click', {
                            marketplace: 'shopee',
                            slug: item.shoe.slug,
                            source: 'map_list_view',
                          })
                        }
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-full bg-[#FF4D1C] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#E53E10]"
                      >
                        Shopee
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      <a
                        href={getTokopediaLink(item.shoe)}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() =>
                          trackEvent('affiliate_click', {
                            marketplace: 'tokopedia',
                            slug: item.shoe.slug,
                            source: 'map_list_view',
                          })
                        }
                        className="inline-flex h-8 items-center justify-center gap-1 rounded-full bg-[#F5F5F7] px-3 text-[11px] font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
                      >
                        Tokped
                      </a>
                      <a
                        href={getTikTokShopLink(item.shoe)}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() =>
                          trackEvent('affiliate_click', {
                            marketplace: 'tiktok',
                            slug: item.shoe.slug,
                            source: 'map_list_view',
                          })
                        }
                        className="inline-flex h-8 items-center justify-center gap-1 rounded-full bg-[#F5F5F7] px-3 text-[11px] font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
                      >
                        TikTok
                      </a>
                      <button
                        type="button"
                        onClick={() => toggleCompare(item.shoe.slug)}
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                          compared
                            ? 'bg-[#1D1D1F] text-white'
                            : 'bg-[#F5F5F7] text-[#424245] hover:bg-[#E8E8ED]'
                        }`}
                        aria-label={`Bandingkan ${item.shoe.name}`}
                      >
                        {compared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
                      </button>
                      <Link
                        href={`/mirip/?shoe=${item.shoe.slug}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#424245] transition-colors hover:bg-[#E8E8ED] hover:text-[#FF4D1C]"
                        aria-label={`Cari mirip ${item.shoe.name}`}
                      >
                        <Shuffle className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            {listVisibleCount < results.length && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setListVisibleCount((prev) => prev + LIST_PAGE_SIZE)}
                  className="rounded-full bg-[#1D1D1F] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#FF4D1C]"
                >
                  +{Math.min(LIST_PAGE_SIZE, results.length - listVisibleCount)} Sepatu
                </button>
                <button
                  type="button"
                  onClick={() => setListVisibleCount(results.length)}
                  className="rounded-full bg-[#F5F5F7] px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
                >
                  Semua ({results.length})
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* 2D INTERACTIVE SPATIAL MAP (Zoom + Pan + Mobile Pinch-to-Zoom) */
        <div
          ref={stageRef}
          onDoubleClick={handleStageDoubleClick}
          className={`relative min-h-0 flex-1 overflow-hidden bg-white touch-none select-none lab-grid-bg ${
            isDraggingMouse ? 'cursor-grabbing' : isZoomed ? 'cursor-grab' : 'cursor-default'
          }`}
          style={{
            backgroundPosition: `${camera.tx}px ${camera.ty}px`,
            backgroundSize: `${(24 * camera.scale).toFixed(1)}px ${(24 * camera.scale).toFixed(1)}px`,
          }}
        >
          {/* Minimal Y-Axis Edge Labels */}
          <div className="pointer-events-none absolute left-2 top-3 z-20 hidden -rotate-180 items-center font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#86868B] [writing-mode:vertical-rl] sm:flex">
            {modeConfig.yTopLabel}
          </div>
          <div className="pointer-events-none absolute bottom-9 left-2 z-20 hidden -rotate-180 items-center font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#86868B] [writing-mode:vertical-rl] sm:flex">
            {modeConfig.yBottomLabel}
          </div>

          {/* Projected Horizontal Hairline Grid & Y Ticks */}
          {modeConfig.yTicks.map((tick) => {
            const py = stageSize
              ? projectPercentToPx(0, tick.pct, stageSize.width, stageSize.height, camera).y
              : null;
            if (py !== null && (py < -8 || py > stageSize!.height + 8)) return null;
            return (
              <div
                key={`${mapMode}-y-${tick.value}`}
                className="pointer-events-none absolute inset-x-0 border-t border-black/[0.055]"
                style={{ top: py !== null ? `${py.toFixed(1)}px` : `${tick.pct}%` }}
              >
                <span className="absolute left-2 top-0 -translate-y-1/2 rounded bg-white/85 px-1 font-mono-nums text-[9px] font-medium text-[#86868B] sm:left-5 sm:text-[10px]">
                  {tick.label}
                </span>
              </div>
            );
          })}

          {/* Projected Vertical Hairline Grid & X Ticks */}
          {modeConfig.xTicks.map((tick) => {
            const px = stageSize
              ? projectPercentToPx(tick.pct, 0, stageSize.width, stageSize.height, camera).x
              : null;
            if (px !== null && (px < -8 || px > stageSize!.width + 8)) return null;
            const nearRightControls = stageSize !== null && px !== null && px > stageSize.width - 135;
            const nearLeftEdge = px !== null && px < 42;
            return (
              <div
                key={`${mapMode}-x-${tick.value}`}
                className="pointer-events-none absolute inset-y-0 border-l border-black/[0.05]"
                style={{ left: px !== null ? `${px.toFixed(1)}px` : `${tick.pct}%` }}
              >
                {!nearRightControls && !nearLeftEdge && (
                  <span
                    className={`absolute bottom-2 -translate-x-1/2 whitespace-nowrap rounded bg-white/85 px-1 font-mono-nums text-[9px] font-medium text-[#86868B] sm:text-[10px] ${
                      tick.hideOnMobile && !isZoomed ? 'hidden sm:inline' : ''
                    }`}
                  >
                    {tick.label}
                  </span>
                )}
              </div>
            );
          })}

          {/* Projected Mode Highlight Zone */}
          <div
            className={`pointer-events-none absolute rounded-[24px] ${zoneStyles.box}`}
            style={
              projectedZone
                ? {
                    left: `${projectedZone.left.toFixed(1)}px`,
                    top: `${projectedZone.top.toFixed(1)}px`,
                    width: `${projectedZone.width.toFixed(1)}px`,
                    height: `${projectedZone.height.toFixed(1)}px`,
                  }
                : {
                    left: `${zone.leftPct}%`,
                    top: `${zone.topPct}%`,
                    width: `${zone.widthPct}%`,
                    height: `${zone.heightPct}%`,
                  }
            }
          >
            <div className="py-2 pl-10 pr-2 sm:p-3">
              <span
                className={`inline-block rounded-full px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.08em] shadow-xs backdrop-blur-xs sm:text-[9px] ${zoneStyles.badge}`}
              >
                {zone.label}
              </span>
            </div>
          </div>

          {/* Projected Dynamic Budget Cutoff Overlay */}
          {budgetLinePct !== null && (
            <>
              <div
                className="pointer-events-none absolute inset-y-0 bg-black/[0.025]"
                style={{
                  left:
                    budgetPx !== null
                      ? `${Math.max(0, budgetPx).toFixed(1)}px`
                      : `${budgetLinePct}%`,
                  right: '0px',
                }}
              />
              {(budgetPx === null || (budgetPx >= -4 && budgetPx <= (stageSize?.width ?? 9999) + 4)) && (
                <div
                  className="pointer-events-none absolute inset-y-0 z-10 border-l-[1.5px] border-dashed border-[#FF4D1C]/65"
                  style={{
                    left: budgetPx !== null ? `${budgetPx.toFixed(1)}px` : `${budgetLinePct}%`,
                  }}
                >
                  <span className="absolute left-0 top-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#FF4D1C] px-2 py-0.5 font-mono-nums text-[9px] font-bold text-white shadow-sm">
                    ≤ {formatIdrShort(deferredBudgetMax as number)}
                  </span>
                </div>
              )}
            </>
          )}

          {/* Hover Crosshair Guides */}
          {hoveredNode && hoveredScreen && (
            <>
              <div
                className="pointer-events-none absolute inset-x-0 z-[18] border-t border-dashed border-[#FF4D1C]/40"
                style={{ top: `${hoveredScreen.y.toFixed(1)}px` }}
              />
              <div
                className="pointer-events-none absolute inset-y-0 z-[18] border-l border-dashed border-[#FF4D1C]/40"
                style={{ left: `${hoveredScreen.x.toFixed(1)}px` }}
              />
            </>
          )}

          {/* Auto-flipping Apple Frosted Hover Preview Card */}
          {hoveredNode && hoveredNode.displayMode !== 'hero' && hoveredScreen && (
            <div
              className={`pointer-events-none absolute top-3 z-40 hidden w-68 rounded-[22px] bg-white/94 p-3 shadow-[0_16px_44px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.06] backdrop-blur-xl animate-modal-in sm:block ${
                hoveredScreen.x > (stageSize?.width ?? 1000) * 0.55 ? 'left-3' : 'right-3'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-14 w-22 shrink-0 items-center justify-center rounded-2xl bg-[#F5F5F7] p-1.5">
                  <ShoeVisual shoe={hoveredNode.shoe} showShadow={false} className="h-full w-full" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                    {hoveredNode.shoe.brand}
                  </div>
                  <div className="truncate text-[13px] font-bold tracking-tight text-[#1D1D1F]">
                    {hoveredNode.shoe.name}
                  </div>
                  {hoveredNode.isMatched && (
                    <span className="font-mono-nums text-[10.5px] font-bold text-[#FF4D1C]">
                      #{hoveredNode.rank + 1} · {hoveredNode.score}%
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-2 border-t border-black/[0.05] pt-2">
                <span className="font-mono-nums text-xs font-bold text-[#1D1D1F]">
                  {formatPriceRange(hoveredNode.shoe)}
                </span>
                <span className="font-mono-nums text-[10px] text-[#86868B]">
                  {hoveredNode.shoe.weightGrams}g · {hoveredNode.shoe.dropMm}mm ·{' '}
                  {hoveredNode.shoe.stackHeelMm}mm
                </span>
              </div>
              {hasAnyAnswer && hoveredNode.isMatched && hoveredNode.reasons[0] && (
                <div className="mt-1.5 line-clamp-1 text-[10.5px] text-[#6E6E73]">
                  {hoveredNode.reasons[0]}
                </div>
              )}
            </div>
          )}

          {/* ALL SHOE NODES (Semantic GPU-composited translate3d) */}
          {nodes.map((node) => {
            const { shoe, isMatched, rank, score, displayMode, xPct, yPct } = node;
            const isHovered = hoveredId === shoe.id;
            const isDimmed = hoveredId !== null && !isHovered;
            const nodeScreen = getScreenPoint(xPct, yPct);
            const flipLeft =
              stageSize && nodeScreen ? nodeScreen.x > stageSize.width * 0.58 : node.calloutSide === 'left';

            if (displayMode === 'filtered-out') {
              return (
                <button
                  key={shoe.id}
                  type="button"
                  onClick={() => handleOpenNode(node)}
                  onMouseEnter={() => setHoveredId(shoe.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === shoe.id ? null : prev))}
                  style={getNodeStyle(xPct, yPct, isHovered ? 1.85 : 1)}
                  className={`${nodeMotionClass} absolute h-2 w-2 rounded-full ${
                    hasAnyAnswer && !isZoomed ? 'hidden sm:block' : ''
                  } ${
                    isHovered
                      ? 'z-40 bg-[#424245] opacity-100 ring-2 ring-white'
                      : isDimmed
                      ? 'z-[5] bg-black/15 opacity-20'
                      : 'z-[5] bg-black/15 opacity-60'
                  }`}
                  aria-label={`${shoe.brand} ${shoe.name}`}
                  title={`${shoe.brand} ${shoe.name} · ${formatPriceApprox(shoe)}`}
                />
              );
            }

            if (displayMode === 'compact-dot') {
              return (
                <button
                  key={shoe.id}
                  type="button"
                  onClick={() => handleOpenNode(node)}
                  onMouseEnter={() => setHoveredId(shoe.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === shoe.id ? null : prev))}
                  style={getNodeStyle(xPct, yPct, isHovered ? 1.65 : zoomBoost)}
                  className={`${nodeMotionClass} absolute h-2.5 w-2.5 rounded-full border-[1.5px] border-white shadow-xs sm:h-3 sm:w-3 sm:border-2 ${
                    isHovered
                      ? 'z-40 bg-[#FF4D1C] opacity-100 ring-2 ring-[#FF4D1C]/30'
                      : shoe.brandOrigin === 'local'
                      ? isDimmed
                        ? 'z-10 bg-[#059669] opacity-25'
                        : 'z-10 bg-[#059669] opacity-90'
                      : isDimmed
                      ? 'z-10 bg-[#1D1D1F]/55 opacity-25'
                      : 'z-10 bg-[#1D1D1F]/65 opacity-85'
                  }`}
                  aria-label={`${shoe.brand} ${shoe.name} (${score}%)`}
                />
              );
            }

            if (displayMode === 'sprite') {
              return (
                <button
                  key={shoe.id}
                  type="button"
                  onClick={() => handleOpenNode(node)}
                  onMouseEnter={() => setHoveredId(shoe.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === shoe.id ? null : prev))}
                  style={getNodeStyle(xPct, yPct, isHovered ? zoomBoost * 1.14 : zoomBoost)}
                  className={`${nodeMotionClass} group absolute flex flex-col items-center focus:outline-none ${
                    isHovered
                      ? 'z-40 opacity-100'
                      : isDimmed
                      ? 'z-15 opacity-30'
                      : 'z-15 opacity-100'
                  }`}
                  aria-label={`${shoe.brand} ${shoe.name} — ${score}%, ${formatPriceApprox(shoe)}`}
                >
                  {/* Mobile dot when zoomed out; automatically reveals mini shoe sprite when pinched in */}
                  <span
                    className={`block h-2.5 w-2.5 rounded-full border-[1.5px] border-white shadow-xs sm:hidden ${
                      showMobileZoomSprites ? 'hidden' : ''
                    } ${shoe.brandOrigin === 'local' ? 'bg-[#059669]' : 'bg-[#1D1D1F]/70'}`}
                  />
                  <div
                    className={`${
                      showMobileZoomSprites ? 'block h-9 w-[66px]' : 'hidden'
                    } sm:block sm:h-11 sm:w-[82px]`}
                  >
                    <ShoeVisual shoe={shoe} showShadow={false} className="h-full w-full" />
                  </div>
                  <div
                    className={`mt-0.5 items-center gap-1 whitespace-nowrap rounded-full bg-white/92 px-2 py-0.5 shadow-[0_2px_8px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.06] backdrop-blur-xs ${
                      showMobileZoomSprites ? 'flex' : 'hidden sm:flex'
                    }`}
                  >
                    {shoe.brandOrigin === 'local' && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                    )}
                    <span className="text-[9px] font-semibold text-[#1D1D1F]">
                      {hasAnyAnswer ? `${score}% · ` : ''}
                      {shoe.name.split(' ').slice(0, 2).join(' ')}
                    </span>
                  </div>
                </button>
              );
            }

            // TOP 3 HERO MATCHES (#1, #2, #3)
            const isFirst = rank === 0;
            const ringClass = isFirst
              ? 'ring-[2.5px] ring-[#FF4D1C] shadow-[0_12px_32px_rgba(255,77,28,0.28)]'
              : 'ring-[1.5px] ring-black/[0.12] shadow-[0_10px_28px_rgba(0,0,0,0.12)]';

            return (
              <div
                key={shoe.id}
                style={getNodeStyle(xPct, yPct, isHovered ? zoomBoost * 1.04 : zoomBoost)}
                className={`${nodeMotionClass} absolute ${
                  isHovered
                    ? 'z-40 opacity-100'
                    : isDimmed
                    ? 'z-[24] opacity-40'
                    : isFirst
                    ? 'z-[28] opacity-100'
                    : isMatched
                    ? 'z-[25] opacity-100'
                    : 'z-20 opacity-100'
                }`}
                onMouseEnter={() => setHoveredId(shoe.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === shoe.id ? null : prev))}
              >
                <button
                  type="button"
                  onClick={() => handleOpenNode(node)}
                  className={`group relative flex items-center justify-center rounded-full bg-white transition-transform duration-200 hover:scale-106 focus:outline-none ${ringClass} ${
                    isFirst
                      ? 'h-12 w-12 p-1.5 sm:h-[78px] sm:w-[78px] sm:p-2'
                      : 'h-10 w-10 p-1 sm:h-[66px] sm:w-[66px] sm:p-2'
                  }`}
                  aria-label={`#${rank + 1} ${shoe.brand} ${shoe.name} — ${score}%`}
                >
                  <ShoeVisual shoe={shoe} priority showShadow={false} className="h-full w-full" />
                </button>

                {/* Crisp Apple Sporty floating callout pill */}
                <button
                  type="button"
                  onClick={() => handleOpenNode(node)}
                  className={`absolute top-1/2 hidden -translate-y-1/2 flex-col items-start whitespace-nowrap rounded-2xl px-2.5 py-1.5 text-left transition-transform duration-200 hover:scale-[1.03] focus:outline-none sm:flex ${
                    flipLeft ? 'right-[calc(100%+8px)]' : 'left-[calc(100%+8px)]'
                  } ${
                    isFirst
                      ? 'bg-[#FF4D1C] text-white shadow-[0_8px_24px_rgba(255,77,28,0.28)]'
                      : 'bg-white/95 text-[#1D1D1F] shadow-[0_8px_24px_rgba(0,0,0,0.1)] ring-1 ring-black/[0.06] backdrop-blur-md'
                  }`}
                >
                  <div className="flex items-center gap-1 font-mono-nums text-[9px] font-bold">
                    <span
                      className={`rounded-full px-1.5 py-0.5 ${
                        isFirst ? 'bg-white/20 text-white' : 'bg-[#F5F5F7] text-[#FF4D1C]'
                      }`}
                    >
                      #{rank + 1}
                      {hasAnyAnswer ? ` · ${score}%` : ''}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10.5px] font-bold leading-tight tracking-tight">
                    {shoe.name.split(' ').slice(0, 2).join(' ')} ·{' '}
                    <span className="font-mono-nums font-semibold opacity-90">
                      {formatPriceApprox(shoe)}
                    </span>
                  </div>
                </button>

                {/* Mobile compact rank badge */}
                <div
                  className={`pointer-events-none absolute left-1/2 top-[calc(100%+3px)] -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 py-0.5 font-mono-nums text-[8px] font-bold shadow-xs sm:hidden ${
                    isFirst
                      ? 'bg-[#FF4D1C] text-white'
                      : 'bg-white/95 text-[#1D1D1F] ring-1 ring-black/[0.08]'
                  }`}
                >
                  #{rank + 1} {shoe.name.split(' ')[0]}
                </div>
              </div>
            );
          })}

          {/* Floating Apple Glass Zoom Pill */}
          <div
            data-map-control="true"
            className="apple-glass absolute bottom-3 right-3 z-30 inline-flex items-center gap-0.5 rounded-full p-1 shadow-[0_6px_24px_rgba(0,0,0,0.09)] ring-1 ring-black/[0.08]"
            aria-label="Kontrol zoom peta"
          >
            <button
              type="button"
              onClick={() => zoomByFactor(1 / 1.4)}
              disabled={camera.scale <= MAP_MIN_ZOOM + 0.01}
              aria-label="Perkecil peta"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#1D1D1F] transition-colors hover:bg-black/[0.06] disabled:opacity-30 sm:h-8 sm:w-8"
            >
              <Minus className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
            {isZoomed && (
              <button
                type="button"
                onClick={resetZoom}
                aria-label="Reset zoom peta"
                className="inline-flex h-9 min-w-[44px] items-center justify-center rounded-full px-2 font-mono-nums text-[11px] font-bold text-[#FF4D1C] transition-colors hover:bg-[#FF4D1C]/10 sm:h-8"
              >
                {camera.scale.toFixed(1)}×
              </button>
            )}
            <button
              type="button"
              onClick={() => zoomByFactor(1.4)}
              disabled={camera.scale >= MAP_MAX_ZOOM - 0.01}
              aria-label="Perbesar peta"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#1D1D1F] transition-colors hover:bg-black/[0.06] disabled:opacity-30 sm:h-8 sm:w-8"
            >
              <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
