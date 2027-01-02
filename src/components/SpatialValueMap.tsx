'use client';

import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ChevronDown,
  Map as MapIcon,
  List,
  Swords,
  Scale,
  Check,
  Shuffle,
  ExternalLink,
  Share2,
  MessageCircle,
  Plus,
  Minus,
  X,
} from 'lucide-react';
import type { FinderAnswers, MatchResult, RunningShoe } from '@/lib/types';
import {
  PRIMARY_MAP_MODES,
  ADVANCED_MAP_MODES,
  LOCAL_VALUE_ZONE_MAX_PRICE,
  computeMapLayout,
  getMapModeConfig,
  getPriceAxisDomain,
  type MapMode,
  type MapNode,
} from '@/lib/matching/map-layout';
import {
  DEFAULT_MAP_CAMERA,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  clampCamera,
  computeHoverPopoverPosition,
  panCamera,
  pinchCamera,
  projectPercentToPx,
  zoomCameraAtPoint,
  type MapCamera,
} from '@/lib/matching/map-camera';
import { answersToCatalogQuery } from '@/lib/url-state';
import { getShopeeLink } from '@/lib/affiliate';
import {
  buildWhatsAppShareUrl,
  copyFinderResultLink,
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
import { ShoeDuelView } from './ShoeDuelView';

type RemovableFilterKey =
  | 'darkColorOnly'
  | 'standingGymOnly'
  | 'nonCarbonOnly'
  | 'brandOrigin'
  | 'brands';

interface SpatialValueMapProps {
  allShoes: RunningShoe[];
  results: MatchResult[];
  totalMatched: number;
  overBudgetFallback: boolean;
  answers: FinderAnswers;
  hasAnyAnswer: boolean;
  mapMode: MapMode;
  bottomSafeInsetPx?: number;
  onChangeMapMode: (mode: MapMode) => void;
  onSelectShoe: (shoe: RunningShoe, match?: MatchResult) => void;
  onRemoveExtraFilter?: (filter: RemovableFilterKey) => void;
  onListScrollCollapse?: () => void;
}

const LIST_PAGE_SIZE = 24;

function isControlTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest('[data-map-control="true"]'));
}

function isButtonTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest('button, a'));
}

function shouldUseTouchPreview(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(max-width: 639px)').matches ||
    window.matchMedia('(hover: none)').matches
  );
}

export function SpatialValueMap({
  allShoes,
  results,
  totalMatched,
  overBudgetFallback,
  answers,
  hasAnyAnswer,
  mapMode,
  bottomSafeInsetPx = 0,
  onChangeMapMode,
  onSelectShoe,
  onRemoveExtraFilter,
  onListScrollCollapse,
}: SpatialValueMapProps) {
  const router = useRouter();
  const { isInCompare, toggleCompare, setCompareList } = useCompare();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedMobileId, setSelectedMobileId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'map' | 'list' | 'duel'>('map');
  const [listVisibleCount, setListVisibleCount] = useState(LIST_PAGE_SIZE);
  const [copiedLink, setCopiedLink] = useState(false);
  const [axisMenuOpen, setAxisMenuOpen] = useState(false);
  const lastScrollTopRef = useRef(0);
  const axisMenuRef = useRef<HTMLDivElement>(null);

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
  const bottomSafeInsetRef = useRef<number>(bottomSafeInsetPx);
  const effectiveHeightRef = useRef<number | null>(null);
  const [motionReady, setMotionReady] = useState(false);

  const extraFilters: Array<{ key: RemovableFilterKey; label: string }> = [];
  if (answers.brands && answers.brands.length > 0) {
    extraFilters.push({
      key: 'brands',
      label:
        answers.brands.length <= 2
          ? answers.brands.join(', ')
          : `${answers.brands.length} Brand`,
    });
  } else if (answers.brandOrigin === 'local') {
    extraFilters.push({ key: 'brandOrigin', label: 'Brand Lokal' });
  }
  if (answers.standingGymOnly) {
    extraFilters.push({ key: 'standingGymOnly', label: 'Kerja / Sekolah / Gym' });
  }
  if (answers.darkColorOnly) {
    extraFilters.push({ key: 'darkColorOnly', label: 'Warna Gelap' });
  }
  if (answers.nonCarbonOnly) {
    extraFilters.push({ key: 'nonCarbonOnly', label: 'Non-Karbon' });
  }

  // Keep refs synchronized for native non-passive gesture handlers
  useEffect(() => {
    cameraRef.current = camera;
  }, [camera]);

  useEffect(() => {
    stageSizeRef.current = stageSize;
    bottomSafeInsetRef.current = bottomSafeInsetPx;
    if (stageSize) {
      const effH = Math.max(220, stageSize.height - bottomSafeInsetPx);
      effectiveHeightRef.current = effH;
      setCamera((prev) => {
        const clamped = clampCamera(prev, stageSize.width, effH);
        cameraRef.current = clamped;
        return clamped;
      });
    } else {
      effectiveHeightRef.current = null;
    }
  }, [stageSize, bottomSafeInsetPx]);

  // Close axis mode popover on view switch, outside click, or Escape
  useEffect(() => {
    if (viewMode !== 'map') {
      setAxisMenuOpen(false);
    }
  }, [viewMode]);

  useEffect(() => {
    if (!axisMenuOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (axisMenuRef.current && !axisMenuRef.current.contains(e.target as Node)) {
        setAxisMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setAxisMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [axisMenuOpen]);

  const applyCamera = (next: MapCamera) => {
    cameraRef.current = next;
    setCamera(next);
  };

  const handlePinPointerEnter = useCallback((shoeId: string, e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') {
      setHoveredId(shoeId);
    }
  }, []);

  const handlePinPointerLeave = useCallback((shoeId: string, e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') {
      setHoveredId((prev) => (prev === shoeId ? null : prev));
    }
  }, []);

  const switchViewMode = (mode: 'map' | 'list' | 'duel') => {
    if (mode !== viewMode) {
      setHoveredId(null);
      setSelectedMobileId(null);
      setViewMode(mode);
      trackEvent('view_mode_switch', { mode });
    }
  };

  const handleCompareSlugs = (slugs: string[]) => {
    setCompareList(slugs);
    trackEvent('compare_open', { count: slugs.length, source: 'duel_finalists' });
    router.push(`/bandingkan/?ids=${slugs.join(',')}`);
  };

  const handleCopyShareLink = async () => {
    const ok = await copyFinderResultLink(answers);
    if (ok) {
      setCopiedLink(true);
      trackEvent('share_link', { source: 'ranking_header' });
      setTimeout(() => setCopiedLink(false), 2000);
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
        const effH = Math.max(220, nextSize.height - bottomSafeInsetRef.current);
        stageSizeRef.current = nextSize;
        effectiveHeightRef.current = effH;
        setStageSize(nextSize);
        setCamera((prev) => {
          const clamped = clampCamera(prev, nextSize.width, effH);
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

  // Reset camera and selection when switching visualization axis or toggling view
  useEffect(() => {
    applyCamera(DEFAULT_MAP_CAMERA);
    setHoveredId(null);
    setSelectedMobileId(null);
    setIsInteracting(false);
    setIsDraggingMouse(false);
  }, [mapMode, viewMode]);

  // Zoom button & double-tap helpers
  const zoomByFactor = (factor: number, focalX?: number, focalY?: number) => {
    const size = stageSizeRef.current;
    if (!size) return;
    const effH = effectiveHeightRef.current ?? Math.max(220, size.height - bottomSafeInsetRef.current);
    setIsInteracting(false);
    const fx = focalX ?? size.width / 2;
    const fy = focalY ?? effH / 2;
    applyCamera(
      zoomCameraAtPoint(cameraRef.current, cameraRef.current.scale * factor, fx, fy, size.width, effH)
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
        setSelectedMobileId(null);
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
        const effH = effectiveHeightRef.current ?? Math.max(220, size.height - bottomSafeInsetRef.current);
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
          effH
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
            setSelectedMobileId(null);
            setIsInteracting(true);
          }
          if (touchPanState.moved) {
            e.preventDefault();
            const effH = effectiveHeightRef.current ?? Math.max(220, size.height - bottomSafeInsetRef.current);
            const dx = pt.x - touchPanState.lastX;
            const dy = pt.y - touchPanState.lastY;
            touchPanState.lastX = pt.x;
            touchPanState.lastY = pt.y;
            applyCamera(panCamera(cameraRef.current, dx, dy, size.width, effH));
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
            const effH = effectiveHeightRef.current ?? Math.max(220, size.height - bottomSafeInsetRef.current);
            const fy = Math.max(0, Math.min(effH, pt.y));
            const currentScale = cameraRef.current.scale;
            if (currentScale < 2.2) {
              applyCamera(
                zoomCameraAtPoint(cameraRef.current, 2.8, pt.x, fy, size.width, effH)
              );
            } else if (currentScale < 5.5) {
              applyCamera(
                zoomCameraAtPoint(cameraRef.current, 6.0, pt.x, fy, size.width, effH)
              );
            } else {
              applyCamera(DEFAULT_MAP_CAMERA);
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
      const effH = effectiveHeightRef.current ?? Math.max(220, size.height - bottomSafeInsetRef.current);
      const pt = getLocalPoint(e.clientX, e.clientY);
      const fy = Math.max(0, Math.min(effH, pt.y));
      const multiplier = e.ctrlKey
        ? Math.exp(-e.deltaY * 0.01)
        : Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0024);
      const nextScale = cameraRef.current.scale * multiplier;

      setIsInteracting(true);
      applyCamera(zoomCameraAtPoint(cameraRef.current, nextScale, pt.x, fy, size.width, effH));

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
        setSelectedMobileId(null);
        setIsInteracting(true);
        setIsDraggingMouse(true);
      }

      if (mouseDrag.moved) {
        const effH = effectiveHeightRef.current ?? Math.max(220, size.height - bottomSafeInsetRef.current);
        const dx = pt.x - mouseDrag.lastX;
        const dy = pt.y - mouseDrag.lastY;
        mouseDrag.lastX = pt.x;
        mouseDrag.lastY = pt.y;
        applyCamera(panCamera(cameraRef.current, dx, dy, size.width, effH));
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
          target.isContentEditable ||
          target.closest('[role="dialog"]'))
      ) {
        return;
      }
      const size = stageSizeRef.current;
      const effH = size
        ? effectiveHeightRef.current ?? Math.max(220, size.height - bottomSafeInsetRef.current)
        : 0;
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        if (!size) return;
        setIsInteracting(false);
        applyCamera(
          zoomCameraAtPoint(
            cameraRef.current,
            cameraRef.current.scale * 1.5,
            size.width / 2,
            effH / 2,
            size.width,
            effH
          )
        );
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        if (!size) return;
        setIsInteracting(false);
        applyCamera(
          zoomCameraAtPoint(
            cameraRef.current,
            cameraRef.current.scale / 1.5,
            size.width / 2,
            effH / 2,
            size.width,
            effH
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

  const priceDomain = useMemo(
    () => getPriceAxisDomain(modeConfig.usesPriceX ? deferredBudgetMax : null),
    [modeConfig.usesPriceX, deferredBudgetMax]
  );

  const activeXTicks = modeConfig.usesPriceX ? priceDomain.ticks : modeConfig.xTicks;

  const nodes = useMemo(
    () => computeMapLayout(allShoes, deferredResults, mapMode, deferredBudgetMax),
    [allShoes, deferredResults, mapMode, deferredBudgetMax]
  );

  const matchById = useMemo(() => {
    const map = new Map<string, MatchResult>();
    results.forEach((r) => map.set(r.shoe.id, r));
    return map;
  }, [results]);

  const budgetLinePct =
    modeConfig.usesPriceX && deferredBudgetMax && deferredBudgetMax > 0
      ? priceDomain.mapPriceToXPct(deferredBudgetMax)
      : null;

  const hoveredNode: MapNode | null = useMemo(
    () => (hoveredId ? nodes.find((n) => n.shoe.id === hoveredId) ?? null : null),
    [hoveredId, nodes]
  );

  const selectedMobileNode: MapNode | null = useMemo(
    () =>
      selectedMobileId ? nodes.find((n) => n.shoe.id === selectedMobileId) ?? null : null,
    [selectedMobileId, nodes]
  );

  const activePreviewNode: MapNode | null = hoveredNode ?? selectedMobileNode;

  const catalogHref = `/katalog${answersToCatalogQuery(answers)}`;

  const handleOpenNode = (node: MapNode) => {
    if (Date.now() < suppressClickUntilRef.current) return;
    if (shouldUseTouchPreview() && selectedMobileId !== node.shoe.id) {
      setSelectedMobileId(node.shoe.id);
      return;
    }
    setSelectedMobileId(null);
    onSelectShoe(node.shoe, matchById.get(node.shoe.id));
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (Date.now() < suppressClickUntilRef.current) return;
    if (isButtonTarget(e.target) || isControlTarget(e.target)) return;
    if (selectedMobileId !== null) {
      setSelectedMobileId(null);
    }
  };

  const handleStageDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isButtonTarget(e.target) || isControlTarget(e.target)) return;
    const size = stageSizeRef.current;
    const el = stageRef.current;
    if (!size || !el) return;
    const effH = effectiveHeightRef.current ?? Math.max(220, size.height - bottomSafeInsetRef.current);
    const rect = el.getBoundingClientRect();
    const fx = e.clientX - rect.left;
    const fy = e.clientY - rect.top;
    setIsInteracting(false);
    setSelectedMobileId(null);
    const currentScale = cameraRef.current.scale;
    if (currentScale < 2.2) {
      applyCamera(zoomCameraAtPoint(cameraRef.current, 2.8, fx, fy, size.width, effH));
    } else if (currentScale < 5.5) {
      applyCamera(zoomCameraAtPoint(cameraRef.current, 6.0, fx, fy, size.width, effH));
    } else {
      applyCamera(DEFAULT_MAP_CAMERA);
    }
  };

  const isZoomed = camera.scale > 1.02;
  const showMobileZoomSprites = camera.scale >= 1.45;
  const upgradeDotsToSprites = camera.scale >= 2.4;
  const showDeepDetails = camera.scale >= 4.2;
  const showFilteredLabels = camera.scale >= 5.0;
  const zoomBoost = 1 + Math.min(0.38, (camera.scale - 1) * 0.06);
  const gridTile =
    24 *
    (camera.scale >= 8
      ? camera.scale / 8
      : camera.scale >= 4
      ? camera.scale / 4
      : camera.scale >= 2
      ? camera.scale / 2
      : camera.scale);
  const nodeMotionClass =
    motionReady && !isInteracting ? 'map-node' : 'map-node map-node-instant';

  const effectiveHeight = stageSize
    ? Math.max(220, stageSize.height - bottomSafeInsetPx)
    : null;

  const getScreenPoint = (xPct: number, yPct: number) => {
    if (!stageSize) return null;
    const effH = effectiveHeight ?? stageSize.height;
    return projectPercentToPx(xPct, yPct, stageSize.width, effH, camera);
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
  const effectiveZone =
    modeConfig.usesPriceX && priceDomain.isFocused
      ? {
          ...zone,
          widthPct: Math.max(
            12,
            Math.min(
              93,
              priceDomain.mapPriceToXPct(LOCAL_VALUE_ZONE_MAX_PRICE) - zone.leftPct
            )
          ),
        }
      : zone;

  const zoneStyles =
    effectiveZone.tone === 'emerald'
      ? {
          box: 'bg-[#059669]/[0.045] ring-1 ring-[#059669]/15',
          badge: 'bg-white/90 text-[#047857]',
        }
      : effectiveZone.tone === 'blaze'
      ? {
          box: 'bg-[#FF4D1C]/[0.045] ring-1 ring-[#FF4D1C]/15',
          badge: 'bg-white/90 text-[#FF4D1C]',
        }
      : {
          box: 'bg-[#F5F5F7]/75 ring-1 ring-black/[0.05]',
          badge: 'bg-white/90 text-[#424245]',
        };

  const projectedZone =
    stageSize && effectiveHeight !== null
      ? (() => {
          const tl = projectPercentToPx(
            effectiveZone.leftPct,
            effectiveZone.topPct,
            stageSize.width,
            effectiveHeight,
            camera
          );
          const br = projectPercentToPx(
            effectiveZone.leftPct + effectiveZone.widthPct,
            effectiveZone.topPct + effectiveZone.heightPct,
            stageSize.width,
            effectiveHeight,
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
    budgetLinePct !== null && stageSize && effectiveHeight !== null
      ? projectPercentToPx(budgetLinePct, 0, stageSize.width, effectiveHeight, camera).x
      : null;

  const hoveredScreen =
    hoveredNode && stageSize && effectiveHeight !== null
      ? projectPercentToPx(
          hoveredNode.xPct,
          hoveredNode.yPct,
          stageSize.width,
          effectiveHeight,
          camera
        )
      : null;

  const selectedMobileScreen =
    selectedMobileNode && stageSize && effectiveHeight !== null
      ? projectPercentToPx(
          selectedMobileNode.xPct,
          selectedMobileNode.yPct,
          stageSize.width,
          effectiveHeight,
          camera
        )
      : null;

  const hoverGap =
    hoveredNode &&
    (hoveredNode.displayMode === 'sprite' ||
      (hoveredNode.displayMode === 'compact-dot' && upgradeDotsToSprites))
      ? 54
      : 22;

  const hoverPopoverPos =
    hoveredNode &&
    hoveredNode.displayMode !== 'hero' &&
    hoveredScreen &&
    stageSize &&
    effectiveHeight !== null
      ? computeHoverPopoverPosition({
          anchorX: hoveredScreen.x,
          anchorY: hoveredScreen.y,
          stageWidth: stageSize.width,
          effectiveHeight,
          cardWidth: 272,
          cardHeight: 168,
          gap: hoverGap,
          margin: 12,
        })
      : null;

  const activePreviewScreen = hoveredScreen ?? selectedMobileScreen;

  const visibleListResults = useMemo(
    () => results.slice(0, listVisibleCount),
    [results, listVisibleCount]
  );

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
      {/* Frosted Apple Sporty Map Toolbar */}
      <div className="apple-glass relative z-30 border-b border-black/[0.06] px-2 py-2 sm:px-4 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap">
          {/* Left side: single axis dropdown (Peta mode) + mobile count + subtle desktop hint */}
          <div className="order-1 flex min-w-0 items-center gap-2 sm:flex-1">
            {viewMode === 'map' && (
              <div ref={axisMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={axisMenuOpen}
                  aria-controls="map-axis-modes-menu"
                  onClick={() => setAxisMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#F5F5F7] px-3 py-1.5 text-[11px] font-semibold text-[#1D1D1F] transition-all hover:bg-[#EAEAEF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D1C] sm:py-1 sm:text-[11.5px]"
                >
                  <span className="hidden sm:inline">{modeConfig.label}</span>
                  <span className="sm:hidden">{modeConfig.shortLabel}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-[#6E6E73] transition-transform duration-200 ${
                      axisMenuOpen ? 'rotate-180 text-[#1D1D1F]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {axisMenuOpen && (
                  <div
                    id="map-axis-modes-menu"
                    role="menu"
                    aria-label="Pilih sumbu peta"
                    className="absolute left-0 top-[calc(100%+8px)] z-50 w-68 rounded-[20px] bg-white/95 p-1.5 shadow-[0_18px_44px_rgba(0,0,0,0.16)] ring-1 ring-black/[0.08] backdrop-blur-xl animate-modal-in"
                  >
                    <div className="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                      Tampilan Utama
                    </div>
                    <div className="space-y-0.5">
                      {PRIMARY_MAP_MODES.map((m) => {
                        const active = m.id === mapMode;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            role="menuitemradio"
                            aria-checked={active}
                            onClick={() => {
                              setAxisMenuOpen(false);
                              onChangeMapMode(m.id);
                              switchViewMode('map');
                            }}
                            className={`flex w-full items-start gap-2.5 rounded-[14px] px-2.5 py-2 text-left transition-colors ${
                              active
                                ? 'bg-[#FFF4F0] text-[#1D1D1F]'
                                : 'text-[#1D1D1F] hover:bg-[#F5F5F7]'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-[12px] font-semibold leading-tight text-[#1D1D1F]">
                                {m.label}
                              </div>
                              <div className="mt-0.5 text-[10.5px] leading-snug text-[#6E6E73]">
                                {m.description}
                              </div>
                            </div>
                            {active && (
                              <Check
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF4D1C]"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="my-1.5 border-t border-black/[0.06]" />

                    <div className="px-2.5 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                      Spek Teknis
                    </div>
                    <div className="space-y-0.5">
                      {ADVANCED_MAP_MODES.map((m) => {
                        const active = m.id === mapMode;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            role="menuitemradio"
                            aria-checked={active}
                            onClick={() => {
                              setAxisMenuOpen(false);
                              onChangeMapMode(m.id);
                              switchViewMode('map');
                            }}
                            className={`flex w-full items-start gap-2.5 rounded-[14px] px-2.5 py-2 text-left transition-colors ${
                              active
                                ? 'bg-[#FFF4F0] text-[#1D1D1F]'
                                : 'text-[#1D1D1F] hover:bg-[#F5F5F7]'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-[12px] font-semibold leading-tight text-[#1D1D1F]">
                                {m.label}
                              </div>
                              <div className="mt-0.5 text-[10.5px] leading-snug text-[#6E6E73]">
                                {m.description}
                              </div>
                            </div>
                            {active && (
                              <Check
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF4D1C]"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Mobile live match count badge */}
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 font-mono-nums text-[10.5px] font-semibold sm:hidden ${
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

            {/* Whisper-quiet first-time desktop hint */}
            {viewMode === 'map' && !hasAnyAnswer && !isZoomed && (
              <span className="hidden truncate text-[11px] font-medium text-[#86868B] lg:inline">
                Pilih budget di bawah · klik sepatu untuk detail &amp; bandingkan
              </span>
            )}
          </div>

          <div className="order-2 flex shrink-0 items-center gap-2 sm:order-2">
            {/* Peta | Peringkat | Adu Segmented Pill */}
            <div className="inline-flex shrink-0 items-center rounded-full bg-[#F5F5F7] p-0.5">
              <button
                type="button"
                aria-pressed={viewMode === 'map'}
                onClick={() => switchViewMode('map')}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D1C] sm:px-3 sm:py-1 ${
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
                aria-pressed={viewMode === 'list'}
                onClick={() => switchViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D1C] sm:px-3 sm:py-1 ${
                  viewMode === 'list'
                    ? 'bg-[#FF4D1C] text-white shadow-xs'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
                aria-label="Mode peringkat rekomendasi"
              >
                <List className="h-3 w-3" />
                <span>Peringkat</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'duel'}
                onClick={() => switchViewMode('duel')}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D1C] sm:px-3 sm:py-1 ${
                  viewMode === 'duel'
                    ? 'bg-[#FF4D1C] text-white shadow-xs'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
                aria-label="Mode adu 1 lawan 1"
              >
                <Swords className="h-3 w-3" />
                <span>Adu</span>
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

        {/* Removable Active Filter Strip in Map & Duel View (visible even when mobile dock is collapsed) */}
        {(viewMode === 'map' || viewMode === 'duel') && extraFilters.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-black/[0.06] pt-2">
            <span className="text-[10.5px] font-medium text-[#6E6E73]">Filter aktif:</span>
            {extraFilters.map((filter) => (
              <span
                key={filter.key}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-[#FFF1ED] pl-2.5 pr-1 text-[11px] font-semibold text-[#C8350E] ring-1 ring-[#FF4D1C]/25 sm:h-6"
              >
                <span>{filter.label}</span>
                {onRemoveExtraFilter ? (
                  <button
                    type="button"
                    onClick={() => onRemoveExtraFilter(filter.key)}
                    aria-label={`Hapus filter ${filter.label}`}
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[#C8350E] transition-colors hover:bg-[#FF4D1C] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D1C] sm:h-4 sm:w-4"
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
              </span>
            ))}
          </div>
        )}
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
          className="flex-1 overflow-y-auto bg-white px-3 pt-4 sm:px-6 sm:pt-5 subtle-scroll animate-step-in"
          style={{ paddingBottom: `${bottomSafeInsetPx + 24}px` }}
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

            {/* Active Finder criteria chips (removable non-step filters listed first) */}
            {hasAnyAnswer && (() => {
              const activeChips: Array<{
                key: string;
                label: string;
                filterKey?: RemovableFilterKey;
              }> = [];
              for (const filter of extraFilters) {
                activeChips.push({
                  key: filter.key,
                  label: filter.label,
                  filterKey: filter.key,
                });
              }
              if (answers.budgetMax) {
                activeChips.push({ key: 'budget', label: `≤ ~${formatIdrShort(answers.budgetMax)}` });
              }
              if (answers.use && answers.use !== 'any') {
                activeChips.push({ key: 'use', label: USE_CASE_LABELS[answers.use] });
              }
              if (answers.terrain && answers.terrain !== 'any') {
                activeChips.push({ key: 'terrain', label: TERRAIN_LABELS[answers.terrain] });
              }
              if (answers.runnerWeight === 'heavy') {
                activeChips.push({ key: 'heavy', label: 'BB > 80 kg' });
              }
              if (answers.footWidth && answers.footWidth !== 'any') {
                activeChips.push({ key: 'width', label: FOOT_WIDTH_LABELS[answers.footWidth] });
              }
              if (answers.archSupport && answers.archSupport !== 'any') {
                activeChips.push({ key: 'arch', label: ARCH_SUPPORT_LABELS[answers.archSupport] });
              }
              if (answers.cushioning && answers.cushioning !== 'any') {
                activeChips.push({
                  key: 'cushion',
                  label: CUSHIONING_LABELS[answers.cushioning].split(' ')[0],
                });
              }
              if (answers.plate && answers.plate !== 'any') {
                activeChips.push({ key: 'plate', label: PLATE_LABELS[answers.plate] });
              }
              if (
                answers.brandOrigin &&
                answers.brandOrigin !== 'any' &&
                !extraFilters.some((f) => f.key === 'brandOrigin')
              ) {
                activeChips.push({
                  key: 'origin',
                  label: answers.brandOrigin === 'local' ? 'Lokal ID' : 'Global',
                });
              }
              if (activeChips.length === 0) return null;
              return (
                <div className="mb-3.5 flex flex-wrap items-center gap-1.5">
                  {activeChips.map((chip) =>
                    chip.filterKey ? (
                      <span
                        key={chip.key}
                        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-[#FFF1ED] pl-2.5 pr-1 text-[10.5px] font-semibold text-[#C8350E] ring-1 ring-[#FF4D1C]/25 sm:h-6"
                      >
                        <span>{chip.label}</span>
                        {onRemoveExtraFilter ? (
                          <button
                            type="button"
                            onClick={() => onRemoveExtraFilter(chip.filterKey!)}
                            aria-label={`Hapus filter ${chip.label}`}
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[#C8350E] transition-colors hover:bg-[#FF4D1C] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D1C] sm:h-4 sm:w-4"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        ) : null}
                      </span>
                    ) : (
                      <span
                        key={chip.key}
                        className="inline-flex shrink-0 items-center rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[10.5px] font-medium text-[#424245]"
                      >
                        {chip.label}
                      </span>
                    )
                  )}
                </div>
              );
            })()}

            {results.length === 0 ? (
              <div className="rounded-[24px] bg-[#F5F5F7] px-6 py-12 text-center">
                <p className="font-display text-base font-bold text-[#1D1D1F]">
                  Belum ada sepatu yang cocok
                </p>
                <p className="mt-1 text-xs text-[#6E6E73]">
                  Coba hapus salah satu filter atau ubah batas budget di panel bawah.
                </p>
              </div>
            ) : (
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
                          className="relative flex h-28 w-[112px] shrink-0 flex-col items-center justify-center bg-[#F5F5F7] p-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF4D1C] sm:h-40 sm:w-full sm:p-4"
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

                          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                            <span className="font-mono-nums text-[12.5px] font-bold text-[#1D1D1F]">
                              {formatPriceRange(item.shoe)}
                            </span>
                            {item.promoInBudget && (
                              <span className="whitespace-nowrap text-[10px] font-semibold text-amber-700">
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
                          Cek di Shopee
                          <ExternalLink className="h-2.5 w-2.5" />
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
            )}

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
      ) : viewMode === 'duel' ? (
        <ShoeDuelView
          results={results}
          hasAnyAnswer={hasAnyAnswer}
          bottomSafeInsetPx={bottomSafeInsetPx}
          onSelectShoe={onSelectShoe}
          onCompareSlugs={handleCompareSlugs}
        />
      ) : (
        /* 2D INTERACTIVE SPATIAL MAP (Zoom + Pan + Mobile Pinch-to-Zoom) */
        <div
          ref={stageRef}
          onClick={handleStageClick}
          onDoubleClick={handleStageDoubleClick}
          className={`relative min-h-0 flex-1 overflow-hidden bg-white touch-none select-none lab-grid-bg ${
            isDraggingMouse ? 'cursor-grabbing' : isZoomed ? 'cursor-grab' : 'cursor-default'
          }`}
          style={{
            backgroundPosition: `${camera.tx}px ${camera.ty}px`,
            backgroundSize: `${gridTile.toFixed(1)}px ${gridTile.toFixed(1)}px`,
          }}
        >
          {/* Minimal Y-Axis Edge Labels */}
          <div className="pointer-events-none absolute left-2 top-3 z-20 hidden -rotate-180 items-center font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#86868B] [writing-mode:vertical-rl] sm:flex">
            {modeConfig.yTopLabel}
          </div>
          <div
            className="pointer-events-none absolute left-2 z-20 hidden -rotate-180 items-center font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#86868B] [writing-mode:vertical-rl] sm:flex"
            style={{ bottom: `${bottomSafeInsetPx + 32}px` }}
          >
            {modeConfig.yBottomLabel}
          </div>

          {/* Mobile Plain-Language Axis Orientation Hint */}
          <div
            className={`pointer-events-none absolute top-2 z-20 rounded-full bg-white/88 px-2 py-0.5 text-[9.5px] font-medium text-[#6E6E73] ring-1 ring-black/[0.06] backdrop-blur-xs sm:hidden ${
              budgetPx !== null && stageSize !== null && budgetPx > stageSize.width - 175
                ? 'left-2.5'
                : 'right-2.5'
            }`}
          >
            {modeConfig.axisHint}
          </div>

          {/* Projected Vertical Hairline Grid & X Ticks (full-bleed) */}
          {activeXTicks.map((tick) => {
            const effH = effectiveHeight ?? stageSize?.height ?? 0;
            const px = stageSize
              ? projectPercentToPx(tick.pct, 0, stageSize.width, effH, camera).x
              : null;
            if (stageSize !== null && px !== null && (px < -8 || px > stageSize.width + 8)) {
              return null;
            }
            const rightGuardPx =
              stageSize && stageSize.width >= 1200 ? 44 : isZoomed ? 168 : 124;
            const leftGuardPx = stageSize && stageSize.width >= 640 ? 64 : 48;
            const nearRightControls =
              stageSize !== null && px !== null && px > stageSize.width - rightGuardPx;
            const nearLeftEdge = px !== null && px < leftGuardPx;
            return (
              <div
                key={`${mapMode}-${priceDomain.isFocused ? 'f' : 'd'}-x-${tick.value}`}
                className="pointer-events-none absolute inset-y-0 border-l border-black/[0.05]"
                style={{ left: px !== null ? `${px.toFixed(1)}px` : `${tick.pct}%` }}
              >
                {!nearRightControls && !nearLeftEdge && (
                  <span
                    className={`absolute z-[21] -translate-x-1/2 whitespace-nowrap rounded bg-white/85 px-1 font-mono-nums text-[9px] font-medium text-[#86868B] sm:text-[10px] ${
                      tick.hideOnMobile && !isZoomed ? 'hidden sm:inline' : ''
                    }`}
                    style={{ bottom: `${bottomSafeInsetPx + 8}px` }}
                  >
                    {tick.label}
                  </span>
                )}
              </div>
            );
          })}

          {/* Projected Dynamic Budget Cutoff Overlay (full-bleed) */}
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
                <>
                  <div
                    className="pointer-events-none absolute inset-y-0 z-10 border-l-[1.5px] border-dashed border-[#FF4D1C]/65"
                    style={{
                      left: budgetPx !== null ? `${budgetPx.toFixed(1)}px` : `${budgetLinePct}%`,
                    }}
                  />
                  <span
                    className="pointer-events-none absolute top-2 z-[22] -translate-x-1/2 whitespace-nowrap rounded-full bg-[#FF4D1C] px-2 py-0.5 font-mono-nums text-[9px] font-bold text-white shadow-sm"
                    style={{
                      left:
                        budgetPx !== null && stageSize !== null
                          ? `${Math.max(44, Math.min(stageSize.width - 44, budgetPx)).toFixed(1)}px`
                          : `${Math.max(12, Math.min(88, budgetLinePct))}%`,
                    }}
                  >
                    ≤ {formatIdrShort(deferredBudgetMax as number)}
                  </span>
                </>
              )}
            </>
          )}

          {/* Hover / Touch Selection Vertical Crosshair Guide (full-bleed) */}
          {activePreviewNode && activePreviewScreen && (
            <div
              className="pointer-events-none absolute inset-y-0 z-[18] border-l border-dashed border-[#FF4D1C]/40"
              style={{ left: `${activePreviewScreen.x.toFixed(1)}px` }}
            />
          )}

          {/* Anchored Apple Frosted Hover Preview Card (Desktop) */}
          {hoveredNode && hoveredNode.displayMode !== 'hero' && hoverPopoverPos && (
            <div
              className="pointer-events-none absolute z-[42] hidden w-[272px] rounded-[22px] bg-white/94 p-3 shadow-[0_16px_44px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.06] backdrop-blur-xl animate-modal-in sm:block"
              style={{
                left: `${hoverPopoverPos.left.toFixed(1)}px`,
                top: `${hoverPopoverPos.top.toFixed(1)}px`,
              }}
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
              <div className="mt-1.5 border-t border-black/[0.04] pt-1 text-[9.5px] font-medium text-[#86868B]">
                Klik untuk detail &amp; bandingkan
              </div>
            </div>
          )}

          {/* Mobile Touch-Selection Preview Card (First tap previews, second tap or Detail opens modal) */}
          {selectedMobileNode && selectedMobileScreen && (
            <div
              data-map-control="true"
              className={`absolute inset-x-3 z-[42] rounded-[20px] bg-white/95 p-2.5 shadow-[0_14px_38px_rgba(0,0,0,0.16)] ring-1 ring-black/[0.08] backdrop-blur-xl animate-modal-in sm:hidden ${
                selectedMobileScreen.y > (effectiveHeight ?? 440) * 0.52 ? 'top-2.5' : ''
              }`}
              style={
                selectedMobileScreen.y > (effectiveHeight ?? 440) * 0.52
                  ? undefined
                  : { bottom: `${bottomSafeInsetPx + 62}px` }
              }
            >
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const node = selectedMobileNode;
                    setSelectedMobileId(null);
                    onSelectShoe(node.shoe, matchById.get(node.shoe.id));
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <div className="flex h-13 w-[68px] shrink-0 items-center justify-center rounded-2xl bg-[#F5F5F7] p-1">
                    <ShoeVisual
                      shoe={selectedMobileNode.shoe}
                      showShadow={false}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#86868B]">
                      <span className="truncate">{selectedMobileNode.shoe.brand}</span>
                      {selectedMobileNode.isMatched && (
                        <span className="shrink-0 font-mono-nums font-bold text-[#FF4D1C]">
                          #{selectedMobileNode.rank + 1} · {selectedMobileNode.score}%
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[13px] font-bold tracking-tight text-[#1D1D1F]">
                      {selectedMobileNode.shoe.name}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 font-mono-nums text-[10.5px]">
                      <span className="font-bold text-[#1D1D1F]">
                        {formatPriceRange(selectedMobileNode.shoe)}
                      </span>
                      <span className="text-[9.5px] text-[#86868B]">
                        {selectedMobileNode.shoe.weightGrams}g · {selectedMobileNode.shoe.dropMm}mm
                      </span>
                    </div>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const node = selectedMobileNode;
                      setSelectedMobileId(null);
                      onSelectShoe(node.shoe, matchById.get(node.shoe.id));
                    }}
                    className="inline-flex h-8 items-center rounded-full bg-[#FF4D1C] px-3 text-[11px] font-semibold text-white"
                  >
                    Detail
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMobileId(null)}
                    aria-label="Tutup pratinjau sepatu"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F7] text-[#424245]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {hasAnyAnswer && selectedMobileNode.isMatched && selectedMobileNode.reasons[0] && (
                <div className="mt-1.5 line-clamp-1 border-t border-black/[0.05] pt-1.5 text-[10.5px] text-[#6E6E73]">
                  {selectedMobileNode.reasons[0]}
                </div>
              )}
            </div>
          )}

          {/* Safe-area clipped layer above floating dock for horizontal grid, highlight zone, horizontal crosshair & shoe nodes */}
          <div
            data-map-safe-area="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-[18] overflow-hidden"
            style={
              effectiveHeight !== null
                ? { height: `${effectiveHeight}px` }
                : { bottom: `${bottomSafeInsetPx}px` }
            }
          >
            {/* Projected Horizontal Hairline Grid & Y Ticks */}
            {modeConfig.yTicks.map((tick) => {
              const effH = effectiveHeight ?? stageSize?.height ?? 0;
              const py = stageSize
                ? projectPercentToPx(0, tick.pct, stageSize.width, effH, camera).y
                : null;
              if (stageSize !== null && py !== null && (py < -8 || py > effH - 2)) {
                return null;
              }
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

            {/* Projected Mode Highlight Zone */}
            {(() => {
              const avoidBudgetPill =
                budgetLinePct !== null &&
                budgetLinePct < effectiveZone.leftPct + effectiveZone.widthPct + 14;
              return (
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
                          left: `${effectiveZone.leftPct}%`,
                          top: `${effectiveZone.topPct}%`,
                          width: `${effectiveZone.widthPct}%`,
                          height: `${effectiveZone.heightPct}%`,
                        }
                  }
                >
                  <div
                    className={`pl-10 pr-2 sm:pl-3 ${
                      avoidBudgetPill ? 'pt-8 sm:pt-9' : 'py-2 sm:pt-3'
                    }`}
                  >
                    <span
                      className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.08em] shadow-xs backdrop-blur-xs sm:text-[9px] ${zoneStyles.badge}`}
                    >
                      {effectiveZone.label}
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Hover / Touch Selection Horizontal Crosshair Guide */}
            {activePreviewNode && activePreviewScreen && (
              <div
                className="pointer-events-none absolute inset-x-0 z-[18] border-t border-dashed border-[#FF4D1C]/40"
                style={{ top: `${activePreviewScreen.y.toFixed(1)}px` }}
              />
            )}

            {/* ALL SHOE NODES (Semantic GPU-composited translate3d) */}
          {nodes.map((node) => {
            const { shoe, isMatched, rank, score, displayMode, xPct, yPct } = node;
            const isHovered = hoveredId === shoe.id;
            const isSelectedMobile = selectedMobileId === shoe.id;
            const isActive = isHovered || isSelectedMobile;
            const isDimmed = activePreviewNode !== null && !isActive;
            if (
              displayMode === 'filtered-out' &&
              modeConfig.usesPriceX &&
              priceDomain.isFocused &&
              (xPct > 103 || xPct < -3)
            ) {
              return null;
            }
            const nodeScreen = getScreenPoint(xPct, yPct);
            const isInViewport =
              !stageSize ||
              !nodeScreen ||
              isActive ||
              (nodeScreen.x >= -120 &&
                nodeScreen.x <= stageSize.width + 120 &&
                nodeScreen.y >= -120 &&
                nodeScreen.y <= (effectiveHeight ?? stageSize.height) + 48);
            if (!isInViewport) return null;

            const flipLeft =
              stageSize && nodeScreen ? nodeScreen.x > stageSize.width * 0.58 : node.calloutSide === 'left';

            if (displayMode === 'filtered-out') {
              return (
                <button
                  key={shoe.id}
                  type="button"
                  onClick={() => handleOpenNode(node)}
                  onPointerEnter={(e) => handlePinPointerEnter(shoe.id, e)}
                  onPointerLeave={(e) => handlePinPointerLeave(shoe.id, e)}
                  style={getNodeStyle(xPct, yPct, isActive ? 1.85 : 1)}
                  className={`${nodeMotionClass} pointer-events-auto absolute h-2 w-2 rounded-full after:absolute after:-inset-1.5 after:content-[''] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D1C] sm:after:hidden ${
                    hasAnyAnswer && !isZoomed && !isSelectedMobile ? 'hidden sm:block' : ''
                  } ${
                    isActive
                      ? 'z-40 bg-[#424245] opacity-100 ring-2 ring-white'
                      : isDimmed
                      ? 'z-[5] bg-black/15 opacity-20'
                      : 'z-[5] bg-black/15 opacity-60'
                  }`}
                  aria-label={`${shoe.brand} ${shoe.name}`}
                  title={`${shoe.brand} ${shoe.name} · ${formatPriceApprox(shoe)}`}
                >
                  {showFilteredLabels && (
                    <span className="pointer-events-none absolute left-1/2 top-[calc(100%+3px)] -translate-x-1/2 whitespace-nowrap rounded-full bg-white/80 px-1.5 py-0.5 text-[8px] font-medium text-[#86868B] ring-1 ring-black/[0.05] backdrop-blur-xs">
                      {shoe.name.split(' ').slice(0, 2).join(' ')}
                    </span>
                  )}
                </button>
              );
            }

            if (displayMode === 'compact-dot') {
              if (upgradeDotsToSprites) {
                return (
                  <button
                    key={shoe.id}
                    type="button"
                    onClick={() => handleOpenNode(node)}
                    onPointerEnter={(e) => handlePinPointerEnter(shoe.id, e)}
                    onPointerLeave={(e) => handlePinPointerLeave(shoe.id, e)}
                    style={getNodeStyle(xPct, yPct, isActive ? zoomBoost * 1.12 : zoomBoost)}
                    className={`${nodeMotionClass} pointer-events-auto group absolute flex flex-col items-center focus:outline-none focus-visible:rounded-xl focus-visible:ring-2 focus-visible:ring-[#FF4D1C] ${
                      isActive ? 'z-40 opacity-100' : isDimmed ? 'z-10 opacity-25' : 'z-12 opacity-95'
                    }`}
                    aria-label={`${shoe.brand} ${shoe.name} (${score}%)`}
                  >
                    <div className="h-9 w-[66px] sm:h-10 sm:w-[74px]">
                      <ShoeVisual shoe={shoe} showShadow={false} className="h-full w-full" />
                    </div>
                    <div className="mt-0.5 flex flex-col items-center whitespace-nowrap rounded-2xl bg-white/92 px-2 py-0.5 shadow-[0_2px_8px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.06] backdrop-blur-xs">
                      <div className="flex items-center gap-1">
                        {shoe.brandOrigin === 'local' && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                        )}
                        <span className="text-[8.5px] font-semibold text-[#1D1D1F]">
                          {hasAnyAnswer ? `${score}% · ` : ''}
                          {shoe.name.split(' ').slice(0, 2).join(' ')}
                        </span>
                      </div>
                      {showDeepDetails && (
                        <span className="font-mono-nums text-[7.5px] font-medium text-[#6E6E73]">
                          {formatPriceApprox(shoe)} · {shoe.weightGrams}g
                        </span>
                      )}
                    </div>
                  </button>
                );
              }
              return (
                <button
                  key={shoe.id}
                  type="button"
                  onClick={() => handleOpenNode(node)}
                  onPointerEnter={(e) => handlePinPointerEnter(shoe.id, e)}
                  onPointerLeave={(e) => handlePinPointerLeave(shoe.id, e)}
                  style={getNodeStyle(xPct, yPct, isActive ? 1.65 : zoomBoost)}
                  className={`${nodeMotionClass} pointer-events-auto absolute h-2.5 w-2.5 rounded-full border-[1.5px] border-white shadow-xs after:absolute after:-inset-2.5 after:content-[''] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D1C] sm:h-3 sm:w-3 sm:border-2 sm:after:hidden ${
                    isActive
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
                  onPointerEnter={(e) => handlePinPointerEnter(shoe.id, e)}
                  onPointerLeave={(e) => handlePinPointerLeave(shoe.id, e)}
                  style={getNodeStyle(xPct, yPct, isActive ? zoomBoost * 1.14 : zoomBoost)}
                  className={`${nodeMotionClass} pointer-events-auto group absolute flex flex-col items-center focus:outline-none focus-visible:rounded-xl focus-visible:ring-2 focus-visible:ring-[#FF4D1C] ${
                    isActive
                      ? 'z-40 opacity-100'
                      : isDimmed
                      ? 'z-15 opacity-30'
                      : 'z-15 opacity-100'
                  }`}
                  aria-label={`${shoe.brand} ${shoe.name} — ${score}%, ${formatPriceApprox(shoe)}`}
                >
                  {/* Mobile dot when zoomed out; reveals ring when selected and mini shoe sprite when pinched in */}
                  <span
                    className={`relative block h-2.5 w-2.5 rounded-full border-[1.5px] border-white shadow-xs after:absolute after:-inset-2.5 after:content-[''] sm:hidden ${
                      showMobileZoomSprites ? 'hidden' : ''
                    } ${
                      isSelectedMobile
                        ? 'scale-150 bg-[#FF4D1C] ring-2 ring-[#FF4D1C]/35'
                        : shoe.brandOrigin === 'local'
                        ? 'bg-[#059669]'
                        : 'bg-[#1D1D1F]/70'
                    }`}
                  />
                  <div
                    className={`${
                      showMobileZoomSprites ? 'block h-9 w-[66px]' : 'hidden'
                    } sm:block sm:h-11 sm:w-[82px]`}
                  >
                    <ShoeVisual shoe={shoe} showShadow={false} className="h-full w-full" />
                  </div>
                  <div
                    className={`mt-0.5 flex-col items-center whitespace-nowrap rounded-2xl bg-white/92 px-2 py-0.5 shadow-[0_2px_8px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.06] backdrop-blur-xs ${
                      showMobileZoomSprites ? 'flex' : 'hidden sm:flex'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      {shoe.brandOrigin === 'local' && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                      )}
                      <span className="text-[9px] font-semibold text-[#1D1D1F]">
                        {hasAnyAnswer ? `${score}% · ` : ''}
                        {shoe.name.split(' ').slice(0, 2).join(' ')}
                      </span>
                    </div>
                    {showDeepDetails && (
                      <span className="font-mono-nums text-[8px] font-medium text-[#6E6E73]">
                        {formatPriceApprox(shoe)} · {shoe.weightGrams}g
                      </span>
                    )}
                  </div>
                </button>
              );
            }

            // TOP 3 HERO MATCHES (#1, #2, #3)
            const isFirst = rank === 0;
            const ringClass = isFirst
              ? 'ring-[2.5px] ring-[#FF4D1C] shadow-[0_12px_32px_rgba(255,77,28,0.28)]'
              : isSelectedMobile
              ? 'ring-[2px] ring-[#FF4D1C] shadow-[0_10px_28px_rgba(255,77,28,0.22)]'
              : 'ring-[1.5px] ring-black/[0.12] shadow-[0_10px_28px_rgba(0,0,0,0.12)]';
            const mobileBadgeAlignClass =
              stageSize && nodeScreen
                ? nodeScreen.x < 56
                  ? 'left-0'
                  : nodeScreen.x > stageSize.width - 56
                  ? 'right-0'
                  : 'left-1/2 -translate-x-1/2'
                : 'left-1/2 -translate-x-1/2';
            const blockedBelowOnMobile =
              stageSize !== null &&
              nodeScreen !== null &&
              nodes.some((other) => {
                if (other.displayMode !== 'hero' || other.shoe.id === shoe.id) return false;
                const os = getScreenPoint(other.xPct, other.yPct);
                if (!os) return false;
                const dy = os.y - nodeScreen.y;
                return dy > 0 && dy < 72 && Math.abs(os.x - nodeScreen.x) < 68;
              });
            const mobileBadgePosClass = blockedBelowOnMobile
              ? stageSize && nodeScreen && nodeScreen.x > stageSize.width * 0.45
                ? 'right-[calc(100%+5px)] top-1/2 -translate-y-1/2'
                : 'left-[calc(100%+5px)] top-1/2 -translate-y-1/2'
              : `top-[calc(100%+3px)] ${mobileBadgeAlignClass}`;

            return (
              <div
                key={shoe.id}
                style={getNodeStyle(xPct, yPct, isActive ? zoomBoost * 1.04 : zoomBoost)}
                className={`${nodeMotionClass} pointer-events-auto absolute ${
                  isActive
                    ? 'z-40 opacity-100'
                    : isDimmed
                    ? 'z-[24] opacity-40'
                    : isFirst
                    ? 'z-[28] opacity-100'
                    : isMatched
                    ? 'z-[25] opacity-100'
                    : 'z-20 opacity-100'
                }`}
                onPointerEnter={(e) => handlePinPointerEnter(shoe.id, e)}
                onPointerLeave={(e) => handlePinPointerLeave(shoe.id, e)}
              >
                <button
                  type="button"
                  onClick={() => handleOpenNode(node)}
                  className={`group relative flex items-center justify-center rounded-full bg-white transition-transform duration-200 hover:scale-106 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D1C] focus-visible:ring-offset-2 ${ringClass} ${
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
                  className={`absolute top-1/2 hidden -translate-y-1/2 flex-col items-start whitespace-nowrap rounded-2xl px-2.5 py-1.5 text-left transition-transform duration-200 hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D1C] sm:flex ${
                    flipLeft ? 'right-[calc(100%+8px)]' : 'left-[calc(100%+8px)]'
                  } ${
                    isFirst
                      ? 'bg-[#FF4D1C] text-white shadow-[0_8px_24px_rgba(255,77,28,0.28)]'
                      : 'bg-white text-[#1D1D1F] shadow-[0_8px_24px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.08]'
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

                {/* Mobile compact rank badge (collision- & edge-aware) */}
                <div
                  className={`pointer-events-none absolute whitespace-nowrap rounded-full px-1.5 py-0.5 font-mono-nums text-[8px] font-bold shadow-xs sm:hidden ${mobileBadgePosClass} ${
                    isFirst
                      ? 'bg-[#FF4D1C] text-white'
                      : 'bg-white text-[#1D1D1F] ring-1 ring-black/[0.08]'
                  }`}
                >
                  #{rank + 1} {shoe.name.split(' ')[0]}
                </div>
              </div>
            );
            })}
          </div>

          {/* Floating Apple Glass Zoom Pill */}
          <div
            data-map-control="true"
            className="apple-glass absolute z-30 inline-flex items-center gap-0.5 rounded-full p-1 shadow-[0_6px_24px_rgba(0,0,0,0.09)] ring-1 ring-black/[0.08]"
            style={
              stageSize && stageSize.width >= 1200
                ? { bottom: '16px', right: '16px' }
                : { bottom: `${bottomSafeInsetPx + 10}px`, right: '12px' }
            }
            aria-label="Kontrol zoom peta"
          >
            <button
              type="button"
              onClick={() => zoomByFactor(1 / 1.5)}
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
                {camera.scale >= 10 ? `${Math.round(camera.scale)}×` : `${camera.scale.toFixed(1)}×`}
              </button>
            )}
            <button
              type="button"
              onClick={() => zoomByFactor(1.5)}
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
