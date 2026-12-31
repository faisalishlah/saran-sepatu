'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Search,
  Settings,
  Share2,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import rawPriceSnapshots from '@/data/categories/running/price-snapshots.json';
import { RUNNING_SHOES, getShoeBySlug } from '@/data/categories/running';
import {
  buildBraveBookmarkletCode,
  draftsToCsv,
  getJakartaTodayIso,
  getPriorityQueueShoes,
  getSavedTrackingUrl,
  isPlainShopeeProductUrl,
  parseSharedShopeeInput,
  type AdminPriceDraft,
  type QueueFilterKey,
} from '@/lib/admin-price-logger';
import {
  syncDraftsToGitHub,
  testGitHubConnection,
  type GitHubSyncConfig,
} from '@/lib/admin-github-sync';
import {
  getShopeeAuthorizedStoreLink,
  getShopeeLink,
  getShopeeOfficialStoreLink,
} from '@/lib/affiliate';
import {
  formatIsoDateId,
  type RealPriceSnapshotFile,
  type RealPriceSource,
} from '@/lib/price-history';
import { formatIdr, formatPriceRange } from '@/lib/format';
import type { RunningShoe, ShoeAvailability } from '@/lib/types';
import { ShoeVisual } from '@/components/ShoeVisual';

const DRAFTS_STORAGE_KEY = 'saransepatu_admin_drafts_v1';
const GH_CFG_STORAGE_KEY = 'saransepatu_admin_gh_cfg_v1';

const DEFAULT_GH_CONFIG: GitHubSyncConfig = {
  owner: 'faisalishlah',
  repo: 'saran-sepatu',
  branch: 'main',
  token: '',
};

const SNAPSHOTS_FILE = rawPriceSnapshots as unknown as RealPriceSnapshotFile;

const QUEUE_TABS: { key: QueueFilterKey; label: string }[] = [
  { key: 'priority_shopee', label: 'Prioritas Shopee' },
  { key: 'tier3_untracked', label: 'Belum Terpantau' },
  { key: 'tracked_real', label: 'Sudah Terpantau' },
  { key: 'all_active', label: 'Semua' },
];

const NOTE_CHIPS = ['Harga Normal', 'Flash Sale', 'Payday Sale', 'Tanggal Kembar'];

interface PendingCapture {
  priceIdr?: number;
  regularPriceIdr?: number;
  productUrl?: string;
  shopeeUrl?: string;
  availabilityHint?: ShoeAvailability;
  sourceHint?: RealPriceSource;
}

function getStoreActionInfo(shoe: RunningShoe): { url: string; label: string } {
  const official = getShopeeOfficialStoreLink(shoe);
  if (official) return { url: official, label: 'Official Store Shopee' };
  const auth = getShopeeAuthorizedStoreLink(shoe);
  if (auth) return { url: auth.url, label: auth.storeName };
  return { url: getShopeeLink(shoe), label: 'Buka di Shopee' };
}

export function AdminPriceLoggerClient() {
  const searchParams = useSearchParams();
  const shareHandledRef = useRef(false);

  const [activeTab, setActiveTab] = useState<'input' | 'queue' | 'settings'>('input');
  const [queueFilter, setQueueFilter] = useState<QueueFilterKey>('priority_shopee');
  const [queueIndex, setQueueIndex] = useState(0);
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [shoeSearch, setShoeSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Drafts & GitHub config persisted locally
  const [drafts, setDrafts] = useState<AdminPriceDraft[]>([]);
  const [ghConfig, setGhConfig] = useState<GitHubSyncConfig>(DEFAULT_GH_CONFIG);
  const [hydrated, setHydrated] = useState(false);

  // Share target / Bookmarklet state
  const [shareBanner, setShareBanner] = useState<string | null>(null);
  const [pendingCapture, setPendingCapture] = useState<PendingCapture | null>(null);

  // Form fields
  const [priceInput, setPriceInput] = useState('');
  const [regularPriceInput, setRegularPriceInput] = useState('');
  const [trackingUrlInput, setTrackingUrlInput] = useState('');
  const [shopeeUrlInput, setShopeeUrlInput] = useState('');
  const [sourceInput, setSourceInput] = useState<RealPriceSource>('shopee_manual');
  const [showAffiliateField, setShowAffiliateField] = useState(false);
  const [availability, setAvailability] = useState<ShoeAvailability>('available');
  const [replacedBySlug, setReplacedBySlug] = useState('');
  const [noteInput, setNoteInput] = useState('');

  // Status feedback
  const [toast, setToast] = useState<string | null>(null);
  const [copiedCsv, setCopiedCsv] = useState(false);
  const [copiedBookmarklet, setCopiedBookmarklet] = useState(false);
  const [showBookmarkletCode, setShowBookmarkletCode] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<{
    ok: boolean;
    message: string;
    commitUrl?: string;
  } | null>(null);
  const [testingConn, setTestingConn] = useState(false);
  const [connStatus, setConnStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const bookmarkletCode = useMemo(
    () => buildBraveBookmarkletCode('https://saransepatu.id'),
    []
  );

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  // Load persisted drafts & GitHub config
  useEffect(() => {
    try {
      const rawDrafts = localStorage.getItem(DRAFTS_STORAGE_KEY);
      if (rawDrafts) {
        const parsed = JSON.parse(rawDrafts);
        if (Array.isArray(parsed)) {
          setDrafts(parsed.filter((d) => d && typeof d.slug === 'string' && d.priceIdr > 0));
        }
      }
      const rawCfg = localStorage.getItem(GH_CFG_STORAGE_KEY);
      if (rawCfg) {
        const parsed = JSON.parse(rawCfg) as Partial<GitHubSyncConfig>;
        setGhConfig({
          owner: parsed.owner || DEFAULT_GH_CONFIG.owner,
          repo: parsed.repo || DEFAULT_GH_CONFIG.repo,
          branch: parsed.branch || DEFAULT_GH_CONFIG.branch,
          token: parsed.token || '',
        });
      }
    } catch {
      // Ignore storage read errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
    } catch {
      // Ignore storage errors
    }
  }, [drafts, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(GH_CFG_STORAGE_KEY, JSON.stringify(ghConfig));
    } catch {
      // Ignore storage errors
    }
  }, [ghConfig, hydrated]);

  const queueShoes = useMemo(
    () => getPriorityQueueShoes(RUNNING_SHOES, SNAPSHOTS_FILE.bySlug ?? {}, queueFilter),
    [queueFilter]
  );

  // Determine current shoe from explicit selectedSlug or current queue position
  const activeShoe = useMemo(() => {
    if (selectedSlug) {
      const found = getShoeBySlug(selectedSlug);
      if (found) return found;
    }
    return queueShoes[queueIndex] ?? queueShoes[0] ?? RUNNING_SHOES[0];
  }, [selectedSlug, queueShoes, queueIndex]);

  const activeDraft = useMemo(
    () => drafts.find((d) => d.slug === activeShoe.slug),
    [drafts, activeShoe.slug]
  );

  const loadShoeIntoForm = (shoe: RunningShoe, existing?: AdminPriceDraft) => {
    setShowAffiliateField(false);
    if (existing) {
      setPriceInput(String(existing.priceIdr));
      setRegularPriceInput(existing.regularPriceIdr ? String(existing.regularPriceIdr) : '');
      setTrackingUrlInput(
        existing.productUrl ?? getSavedTrackingUrl(shoe.slug, SNAPSHOTS_FILE.bySlug ?? {}) ?? ''
      );
      setShopeeUrlInput(existing.shopeeUrl ?? shoe.buyLinks.shopeeUrl ?? '');
      setSourceInput(existing.source ?? 'shopee_manual');
      setAvailability(existing.availability ?? (existing.inStock ? 'available' : 'discontinued'));
      setReplacedBySlug(existing.replacedBySlug ?? shoe.replacedBySlug ?? '');
      setNoteInput(existing.note ?? '');
      return;
    }

    const latest = SNAPSHOTS_FILE.bySlug?.[shoe.slug]?.latest;
    setPriceInput(latest ? String(latest.priceIdr) : '');
    setRegularPriceInput(
      latest?.regularPriceIdr && latest.regularPriceIdr > latest.priceIdr
        ? String(latest.regularPriceIdr)
        : ''
    );
    setTrackingUrlInput(getSavedTrackingUrl(shoe.slug, SNAPSHOTS_FILE.bySlug ?? {}) ?? '');
    setShopeeUrlInput(shoe.buyLinks.shopeeUrl ?? '');
    setSourceInput('shopee_manual');
    setAvailability(shoe.availability ?? 'available');
    setReplacedBySlug(shoe.replacedBySlug ?? '');
    setNoteInput('');
  };

  // Sync form when switching activeShoe manually (avoid wiping Share Target / Bookmarklet prefill)
  const lastLoadedSlugRef = useRef<string>('');
  useEffect(() => {
    const hasIncomingParams = Boolean(
      searchParams.get('url') ||
        searchParams.get('text') ||
        searchParams.get('title') ||
        searchParams.get('price') ||
        searchParams.get('regularPrice') ||
        searchParams.get('stock')
    );
    if (!hydrated || (shareHandledRef.current === false && hasIncomingParams)) {
      return;
    }
    if (lastLoadedSlugRef.current === activeShoe.slug) return;
    lastLoadedSlugRef.current = activeShoe.slug;
    loadShoeIntoForm(activeShoe, drafts.find((d) => d.slug === activeShoe.slug));
  }, [activeShoe, drafts, hydrated, searchParams]);

  // Handle Android Web Share Target, Brave Bookmarklet, & direct ?slug= link once on mount
  useEffect(() => {
    if (!hydrated || shareHandledRef.current) return;
    const directSlug = searchParams.get('slug');
    const title = searchParams.get('title');
    const text = searchParams.get('text');
    const url = searchParams.get('url');
    const price = searchParams.get('price');
    const regularPrice = searchParams.get('regularPrice');
    const stock = searchParams.get('stock');
    const from = searchParams.get('from');
    const hasPayload = Boolean(title || text || url || price || regularPrice || stock);

    if (!directSlug && !hasPayload) {
      shareHandledRef.current = true;
      return;
    }

    shareHandledRef.current = true;

    if (directSlug && !hasPayload && getShoeBySlug(directSlug)) {
      const target = getShoeBySlug(directSlug)!;
      setSelectedSlug(target.slug);
      lastLoadedSlugRef.current = target.slug;
      loadShoeIntoForm(target, drafts.find((d) => d.slug === target.slug));
      return;
    }

    const parsed = parseSharedShopeeInput(
      { title, text, url, price, regularPrice, stock, slug: directSlug, from },
      RUNNING_SHOES
    );
    const isBookmarklet = from === 'bookmarklet';

    if (parsed.matchedSlug) {
      const target = getShoeBySlug(parsed.matchedSlug)!;
      setSelectedSlug(target.slug);
      lastLoadedSlugRef.current = target.slug;
      setPriceInput(parsed.priceHintIdr ? String(parsed.priceHintIdr) : '');
      setRegularPriceInput(parsed.regularPriceHintIdr ? String(parsed.regularPriceHintIdr) : '');
      setTrackingUrlInput(
        parsed.productUrl ?? getSavedTrackingUrl(target.slug, SNAPSHOTS_FILE.bySlug ?? {}) ?? ''
      );
      setShopeeUrlInput(parsed.shopeeUrl ?? target.buyLinks.shopeeUrl ?? '');
      setShowAffiliateField(Boolean(parsed.shopeeUrl));
      setAvailability(parsed.availabilityHint ?? target.availability ?? 'available');
      setReplacedBySlug(target.replacedBySlug ?? '');
      setSourceInput(parsed.sourceHint ?? 'shopee_manual');
      setNoteInput('');
      setPendingCapture(null);
      setShareBanner(
        isBookmarklet
          ? `Harga dari Brave Mobile masuk · cocok dengan ${target.brand} ${target.name}${
              parsed.priceHintIdr ? ` (${formatIdr(parsed.priceHintIdr)})` : ''
            }. Cek sebentar lalu Simpan.`
          : `Data diterima dari Share Shopee · cocok dengan ${target.brand} ${target.name}.`
      );
    } else {
      setPendingCapture({
        priceIdr: parsed.priceHintIdr,
        regularPriceIdr: parsed.regularPriceHintIdr,
        productUrl: parsed.productUrl,
        shopeeUrl: parsed.shopeeUrl,
        availabilityHint: parsed.availabilityHint,
        sourceHint: parsed.sourceHint,
      });
      if (parsed.priceHintIdr) setPriceInput(String(parsed.priceHintIdr));
      if (parsed.regularPriceHintIdr) setRegularPriceInput(String(parsed.regularPriceHintIdr));
      if (parsed.productUrl) setTrackingUrlInput(parsed.productUrl);
      if (parsed.shopeeUrl) {
        setShopeeUrlInput(parsed.shopeeUrl);
        setShowAffiliateField(true);
      }
      if (parsed.availabilityHint) setAvailability(parsed.availabilityHint);
      if (parsed.sourceHint) setSourceInput(parsed.sourceHint);
      if (parsed.rawTitle) {
        setShoeSearch(parsed.rawTitle);
        setSearchFocused(true);
      }
      setShareBanner(
        isBookmarklet
          ? 'Harga dari Brave Mobile masuk · pilih model sepatu di kotak cari.'
          : 'Data diterima dari Share Shopee · pilih model sepatu yang sesuai di kotak cari.'
      );
    }
    setActiveTab('input');
  }, [hydrated, searchParams, drafts]);

  const searchResults = useMemo(() => {
    const q = shoeSearch.trim().toLowerCase();
    if (!q) return [];
    return RUNNING_SHOES.filter((shoe) =>
      `${shoe.brand} ${shoe.name} ${shoe.slug}`.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [shoeSearch]);

  const replacementCandidates = useMemo(() => {
    const sameBrand = RUNNING_SHOES.filter(
      (s) =>
        s.slug !== activeShoe.slug &&
        s.availability !== 'discontinued' &&
        s.brand === activeShoe.brand
    );
    const others = RUNNING_SHOES.filter(
      (s) =>
        s.slug !== activeShoe.slug &&
        s.availability !== 'discontinued' &&
        s.brand !== activeShoe.brand
    )
      .sort((a, b) => b.popularityScore - a.popularityScore)
      .slice(0, 20);
    return [...sameBrand, ...others];
  }, [activeShoe]);

  const numericPrice = Number(priceInput.replace(/[^0-9]/g, '')) || 0;
  const numericRegular = Number(regularPriceInput.replace(/[^0-9]/g, '')) || 0;
  const discountPct =
    numericRegular > numericPrice && numericPrice > 0
      ? Math.round(((numericRegular - numericPrice) / numericRegular) * 100)
      : 0;

  const latestReal = SNAPSHOTS_FILE.bySlug?.[activeShoe.slug]?.latest;
  const savedShopeeProductUrl =
    trackingUrlInput || getSavedTrackingUrl(activeShoe.slug, SNAPSHOTS_FILE.bySlug ?? {});
  const primaryStore = getStoreActionInfo(activeShoe);
  const searchShopeeUrl = getShopeeLink(activeShoe);
  const hasSavedAffiliate = Boolean(
    shopeeUrlInput.trim() && !isPlainShopeeProductUrl(shopeeUrlInput.trim())
  );

  const handleSelectQueueFilter = (next: QueueFilterKey) => {
    setQueueFilter(next);
    setQueueIndex(0);
    setSelectedSlug('');
    setPendingCapture(null);
    lastLoadedSlugRef.current = '';
  };

  const handleStepQueue = (delta: number) => {
    if (queueShoes.length === 0) return;
    const baseIdx = selectedSlug
      ? Math.max(0, queueShoes.findIndex((s) => s.slug === selectedSlug))
      : queueIndex;
    const nextIdx = (baseIdx + delta + queueShoes.length) % queueShoes.length;
    setSelectedSlug('');
    setQueueIndex(nextIdx);
    setPendingCapture(null);
    const nextShoe = queueShoes[nextIdx];
    if (nextShoe) {
      lastLoadedSlugRef.current = nextShoe.slug;
      loadShoeIntoForm(nextShoe, drafts.find((d) => d.slug === nextShoe.slug));
    }
  };

  const handlePasteClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        const parsed = parseSharedShopeeInput({ text: clip }, RUNNING_SHOES);
        const rawTrim = clip.trim();
        if (parsed.productUrl && isPlainShopeeProductUrl(parsed.productUrl)) {
          setTrackingUrlInput(parsed.productUrl);
          if (parsed.priceHintIdr && !priceInput) {
            setPriceInput(String(parsed.priceHintIdr));
          }
          showToast('Link produk tracking ditempel (affiliate aman)');
          return;
        }
        if (isPlainShopeeProductUrl(rawTrim)) {
          setTrackingUrlInput(rawTrim);
          showToast('Link produk tracking ditempel (affiliate aman)');
          return;
        }
        setShopeeUrlInput(parsed.shopeeUrl ?? rawTrim);
        if (parsed.priceHintIdr && !priceInput) {
          setPriceInput(String(parsed.priceHintIdr));
        }
        showToast('Link affiliate ditempel');
      }
    } catch {
      showToast('Izin clipboard ditolak — tempel manual');
    }
  };

  const handleSaveAndNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!numericPrice || numericPrice < 50_000) {
      showToast('Masukkan harga yang valid (min Rp 50.000)');
      return;
    }

    const today = getJakartaTodayIso();
    const cleanedAffiliate = shopeeUrlInput.trim();
    const cleanedTracking = trackingUrlInput.trim();
    const affiliateIsPlainShopee = isPlainShopeeProductUrl(cleanedAffiliate);
    const finalTrackingUrl =
      cleanedTracking && cleanedTracking.startsWith('https://')
        ? cleanedTracking
        : affiliateIsPlainShopee
        ? cleanedAffiliate
        : undefined;
    const finalAffiliateUrl =
      cleanedAffiliate && cleanedAffiliate.startsWith('https://') && !affiliateIsPlainShopee
        ? cleanedAffiliate
        : undefined;

    const draft: AdminPriceDraft = {
      slug: activeShoe.slug,
      date: today,
      priceIdr: Math.round(numericPrice),
      ...(numericRegular > numericPrice ? { regularPriceIdr: Math.round(numericRegular) } : {}),
      source: sourceInput,
      inStock: availability !== 'discontinued',
      ...(finalTrackingUrl ? { productUrl: finalTrackingUrl } : {}),
      ...(finalAffiliateUrl ? { shopeeUrl: finalAffiliateUrl } : {}),
      availability,
      ...(availability !== 'available' && replacedBySlug ? { replacedBySlug } : {}),
      ...(noteInput.trim() ? { note: noteInput.trim() } : {}),
      updatedAtIso: new Date().toISOString(),
    };

    setDrafts((prev) => {
      const rest = prev.filter((item) => item.slug !== draft.slug);
      return [draft, ...rest];
    });
    setShareBanner(null);
    setPendingCapture(null);
    showToast(`Tersimpan: ${activeShoe.name} (${formatIdr(draft.priceIdr)})`);
    handleStepQueue(1);
  };

  const handleEditDraft = (draft: AdminPriceDraft) => {
    const shoe = getShoeBySlug(draft.slug);
    if (!shoe) return;
    setSelectedSlug(shoe.slug);
    setPendingCapture(null);
    lastLoadedSlugRef.current = shoe.slug;
    loadShoeIntoForm(shoe, draft);
    setActiveTab('input');
  };

  const handleDeleteDraft = (slug: string) => {
    setDrafts((prev) => prev.filter((d) => d.slug !== slug));
  };

  const handleCopyBookmarklet = async () => {
    try {
      await navigator.clipboard.writeText(bookmarkletCode);
      setCopiedBookmarklet(true);
      setTimeout(() => setCopiedBookmarklet(false), 2000);
      showToast('Kode Bookmarklet disalin');
    } catch {
      setShowBookmarkletCode(true);
      showToast('Gagal menyalin otomatis — salin dari kotak kode di bawah');
    }
  };

  const handleDownloadCsv = () => {
    if (drafts.length === 0) return;
    const csv = draftsToCsv(drafts);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `shopee-prices-${getJakartaTodayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(blobUrl);
    showToast('CSV berhasil diunduh');
  };

  const handleCopyCsv = async () => {
    if (drafts.length === 0) return;
    const csv = draftsToCsv(drafts);
    try {
      await navigator.clipboard.writeText(csv);
      setCopiedCsv(true);
      setTimeout(() => setCopiedCsv(false), 2000);
      showToast('CSV disalin ke clipboard');
    } catch {
      showToast('Gagal menyalin CSV — gunakan Download CSV');
    }
  };

  const handleSyncToGitHub = async () => {
    if (!ghConfig.token.trim()) {
      setActiveTab('settings');
      setConnStatus({
        ok: false,
        message: 'Isi token GitHub dulu agar bisa sync langsung ke repo.',
      });
      return;
    }

    setSyncing(true);
    setSyncResult(null);
    try {
      const res = await syncDraftsToGitHub(ghConfig, drafts);
      setDrafts([]);
      setSyncResult({
        ok: true,
        message: `${res.appliedCount} snapshot berhasil di-commit! GitHub Pages sedang build (~1 menit).`,
        commitUrl: res.commitUrl,
      });
    } catch (err) {
      setSyncResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Sync ke GitHub gagal.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setConnStatus(null);
    const res = await testGitHubConnection(ghConfig);
    setConnStatus({ ok: res.ok, message: res.message });
    setTestingConn(false);
  };

  const currentQueuePos = useMemo(() => {
    const idx = queueShoes.findIndex((s) => s.slug === activeShoe.slug);
    return idx === -1 ? null : idx + 1;
  }, [queueShoes, activeShoe.slug]);

  return (
    <main className="mx-auto max-w-2xl bg-white px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 md:pb-20">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-[#1D1D1F]">
              Price Logger
            </h1>
            {drafts.length > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF4D1C] px-1.5 font-mono text-[10.5px] font-bold text-white">
                {drafts.length}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-[#6E6E73]">
            Input cepat harga Shopee Official dari HP
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold transition-colors ${
            ghConfig.token.trim()
              ? 'bg-[#ECFDF5] text-[#047857]'
              : 'bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F]'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              ghConfig.token.trim() ? 'bg-[#059669]' : 'bg-[#86868B]'
            }`}
          />
          {ghConfig.token.trim() ? 'Terhubung' : 'Mode Lokal'}
        </button>
      </div>

      {/* Share Target Banner */}
      {shareBanner && (
        <div className="mt-3 flex items-start justify-between gap-2 rounded-[18px] bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-medium text-[#047857] ring-1 ring-[#059669]/20">
          <span className="inline-flex items-start gap-2">
            <Share2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{shareBanner}</span>
          </span>
          <button
            type="button"
            onClick={() => setShareBanner(null)}
            aria-label="Tutup banner share"
            className="shrink-0 text-[#047857]/70 hover:text-[#047857]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#161618] px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* 3-Tab Segmented Navigation */}
      <div
        className="mt-4 grid grid-cols-3 gap-1 rounded-full bg-[#F5F5F7] p-1"
        role="tablist"
        aria-label="Menu Price Logger"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'input'}
          onClick={() => setActiveTab('input')}
          className={`h-10 rounded-full text-xs font-semibold transition-all ${
            activeTab === 'input'
              ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
              : 'text-[#6E6E73] hover:text-[#1D1D1F]'
          }`}
        >
          Input Cepat
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'queue'}
          onClick={() => setActiveTab('queue')}
          className={`h-10 rounded-full text-xs font-semibold transition-all ${
            activeTab === 'queue'
              ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
              : 'text-[#6E6E73] hover:text-[#1D1D1F]'
          }`}
        >
          Antrean ({drafts.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'settings'}
          onClick={() => setActiveTab('settings')}
          className={`inline-flex h-10 items-center justify-center gap-1 rounded-full text-xs font-semibold transition-all ${
            activeTab === 'settings'
              ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
              : 'text-[#6E6E73] hover:text-[#1D1D1F]'
          }`}
        >
          <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          Pengaturan
        </button>
      </div>

      {/* TAB 1: INPUT CEPAT */}
      {activeTab === 'input' && (
        <div className="mt-4 space-y-4">
          {/* Queue Filter Pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {QUEUE_TABS.map((qt) => (
              <button
                key={qt.key}
                type="button"
                onClick={() => handleSelectQueueFilter(qt.key)}
                className={`h-8 shrink-0 rounded-full px-3 text-[11px] font-semibold transition-colors ${
                  queueFilter === qt.key
                    ? 'bg-[#1D1D1F] text-white'
                    : 'bg-[#F5F5F7] text-[#424245] hover:bg-[#E8E8ED]'
                }`}
              >
                {qt.label}
              </button>
            ))}
          </div>

          {/* Search Jump + Queue Stepper */}
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6E73]" />
              <input
                type="text"
                value={shoeSearch}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setShoeSearch(e.target.value)}
                placeholder="Lompat ke sepatu lain..."
                aria-label="Cari sepatu untuk dicatat"
                className="h-10 w-full rounded-full bg-[#F5F5F7] pl-9 pr-8 text-xs font-medium text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:ring-2 focus:ring-[#FF4D1C]/25"
              />
              {shoeSearch && (
                <button
                  type="button"
                  onClick={() => setShoeSearch('')}
                  aria-label="Hapus pencarian sepatu"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6E6E73]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}

              {searchFocused && searchResults.length > 0 && (
                <div className="absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-64 overflow-y-auto rounded-[20px] bg-white p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.16)] ring-1 ring-black/[0.08]">
                  {searchResults.map((shoe) => (
                    <button
                      key={shoe.slug}
                      type="button"
                      onMouseDown={() => {
                        setSelectedSlug(shoe.slug);
                        setShoeSearch('');
                        setSearchFocused(false);
                        lastLoadedSlugRef.current = shoe.slug;
                        if (pendingCapture) {
                          setPriceInput(
                            pendingCapture.priceIdr ? String(pendingCapture.priceIdr) : ''
                          );
                          setRegularPriceInput(
                            pendingCapture.regularPriceIdr
                              ? String(pendingCapture.regularPriceIdr)
                              : ''
                          );
                          setTrackingUrlInput(
                            pendingCapture.productUrl ??
                              getSavedTrackingUrl(shoe.slug, SNAPSHOTS_FILE.bySlug ?? {}) ??
                              ''
                          );
                          setShopeeUrlInput(
                            pendingCapture.shopeeUrl ?? shoe.buyLinks.shopeeUrl ?? ''
                          );
                          setShowAffiliateField(Boolean(pendingCapture.shopeeUrl));
                          setAvailability(
                            pendingCapture.availabilityHint ?? shoe.availability ?? 'available'
                          );
                          setReplacedBySlug(shoe.replacedBySlug ?? '');
                          setSourceInput(pendingCapture.sourceHint ?? 'shopee_manual');
                          setNoteInput('');
                          setPendingCapture(null);
                          setShareBanner(
                            `Cocok dengan ${shoe.brand} ${shoe.name}${
                              pendingCapture.priceIdr
                                ? ` (${formatIdr(pendingCapture.priceIdr)})`
                                : ''
                            }. Cek sebentar lalu Simpan.`
                          );
                        } else {
                          loadShoeIntoForm(shoe, drafts.find((d) => d.slug === shoe.slug));
                        }
                      }}
                      className="flex w-full items-center gap-2.5 rounded-[14px] px-2.5 py-2 text-left hover:bg-[#F5F5F7]"
                    >
                      <ShoeVisual shoe={shoe} showShadow={false} className="h-8 w-11 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-[#1D1D1F]">
                          {shoe.brand} {shoe.name}
                        </div>
                        <div className="font-mono-nums text-[10px] text-[#6E6E73]">
                          {formatPriceRange(shoe)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => handleStepQueue(-1)}
                aria-label="Sepatu sebelumnya"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E8E8ED]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-[44px] text-center font-mono-nums text-[11px] font-semibold text-[#6E6E73]">
                {currentQueuePos ?? '–'}/{queueShoes.length}
              </span>
              <button
                type="button"
                onClick={() => handleStepQueue(1)}
                aria-label="Lewati ke sepatu berikutnya"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E8E8ED]"
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Selected Shoe Card */}
          <div className="rounded-[24px] bg-[#F5F5F7] p-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-[16px] bg-white p-2 ring-1 ring-black/[0.04]">
                <ShoeVisual shoe={activeShoe} showShadow={false} className="h-full w-full" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                  <span>{activeShoe.brand}</span>
                  {activeDraft && (
                    <span className="rounded-full bg-[#FFF1ED] px-1.5 py-0.5 font-sans text-[9px] font-semibold normal-case tracking-normal text-[#D9380E]">
                      Ada di antrean
                    </span>
                  )}
                </div>
                <h2 className="truncate font-display text-lg font-bold text-[#1D1D1F]">
                  {activeShoe.name}
                </h2>
                <div className="font-mono-nums text-xs font-medium text-[#424245]">
                  Katalog: {formatPriceRange(activeShoe)}
                </div>
                {latestReal && (
                  <div className="mt-0.5 text-[10.5px] font-medium text-[#047857]">
                    Terakhir real: {formatIdr(latestReal.priceIdr)} ·{' '}
                    {formatIsoDateId(latestReal.date).label}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {savedShopeeProductUrl ? (
                <a
                  href={savedShopeeProductUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#1D1D1F] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#333336]"
                >
                  Buka Produk Tersimpan
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : (
                <a
                  href={primaryStore.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#1D1D1F] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#333336]"
                >
                  {primaryStore.label}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
              <a
                href={searchShopeeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-[#1D1D1F] ring-1 ring-black/[0.06] transition-colors hover:bg-[#E8E8ED]"
              >
                Cari di Shopee
                <ExternalLink className="h-3.5 w-3.5 text-[#6E6E73]" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Input Form */}
          <form onSubmit={handleSaveAndNext} className="space-y-4">
            {/* Price Input */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="admin-price-idr"
                    className="text-xs font-semibold text-[#1D1D1F]"
                  >
                    {sourceInput === 'official_web' ? 'Harga Web Resmi (Rp)' : 'Harga Shopee (Rp)'}
                  </label>
                  <div
                    className="inline-flex items-center rounded-full bg-[#F5F5F7] p-0.5 text-[10px] font-semibold"
                    role="group"
                    aria-label="Sumber harga"
                  >
                    <button
                      type="button"
                      onClick={() => setSourceInput('shopee_manual')}
                      className={`rounded-full px-2 py-0.5 transition-colors ${
                        sourceInput !== 'official_web'
                          ? 'bg-white text-[#1D1D1F] shadow-sm'
                          : 'text-[#6E6E73]'
                      }`}
                    >
                      Shopee
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceInput('official_web')}
                      className={`rounded-full px-2 py-0.5 transition-colors ${
                        sourceInput === 'official_web'
                          ? 'bg-white text-[#1D1D1F] shadow-sm'
                          : 'text-[#6E6E73]'
                      }`}
                    >
                      Web Resmi
                    </button>
                  </div>
                </div>
                {numericPrice > 0 && (
                  <span className="font-mono-nums text-xs font-bold text-[#FF4D1C]">
                    {formatIdr(numericPrice)}
                  </span>
                )}
              </div>
              <input
                id="admin-price-idr"
                type="text"
                inputMode="numeric"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="Contoh: 549000"
                className="mt-1.5 h-12 w-full rounded-[16px] bg-[#F5F5F7] px-4 font-mono-nums text-base font-bold text-[#1D1D1F] placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:text-[#86868B] focus:outline-none focus:ring-2 focus:ring-[#FF4D1C]/30"
              />
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {[
                  { label: '= Katalog', factor: 1 },
                  { label: '-10%', factor: 0.9 },
                  { label: '-20%', factor: 0.8 },
                  { label: '-30%', factor: 0.7 },
                ].map((chip) => {
                  const val = Math.round((activeShoe.priceIdr * chip.factor) / 1000) * 1000;
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => setPriceInput(String(val))}
                      className="h-9 rounded-full bg-[#F5F5F7] text-[11px] font-semibold text-[#424245] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F]"
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Regular / Strikethrough Price */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="admin-regular-price"
                  className="text-xs font-semibold text-[#1D1D1F]"
                >
                  Harga Normal / Coret (opsional)
                </label>
                {discountPct > 0 && (
                  <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 font-mono-nums text-[10.5px] font-bold text-[#047857]">
                    Diskon -{discountPct}%
                  </span>
                )}
              </div>
              <input
                id="admin-regular-price"
                type="text"
                inputMode="numeric"
                value={regularPriceInput}
                onChange={(e) => setRegularPriceInput(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="Kosongkan jika tidak diskon"
                className="mt-1.5 h-11 w-full rounded-[16px] bg-[#F5F5F7] px-4 font-mono-nums text-sm font-semibold text-[#1D1D1F] placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:text-[#86868B] focus:outline-none focus:ring-2 focus:ring-[#FF4D1C]/30"
              />
            </div>

            {/* Collapsible Affiliate URL (fill once later) */}
            <div className="rounded-[18px] bg-[#F5F5F7] px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => setShowAffiliateField((prev) => !prev)}
                aria-expanded={showAffiliateField}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <span
                  className={`text-xs font-semibold ${
                    hasSavedAffiliate ? 'text-[#047857]' : 'text-[#6E6E73]'
                  }`}
                >
                  {hasSavedAffiliate
                    ? 'Link affiliate tersimpan ✓'
                    : 'Link Affiliate (isi sekali saja nanti)'}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#1D1D1F]">
                  {showAffiliateField ? 'Tutup' : hasSavedAffiliate ? 'Ubah' : 'Isi'}
                  {showAffiliateField ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </span>
              </button>
              {showAffiliateField && (
                <div className="mt-2.5 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <input
                      id="admin-shopee-url"
                      type="url"
                      value={shopeeUrlInput}
                      onChange={(e) => setShopeeUrlInput(e.target.value)}
                      placeholder="https://s.shopee.co.id/..."
                      className="h-10 min-w-0 flex-1 rounded-[14px] bg-white px-3.5 text-xs text-[#1D1D1F] ring-1 ring-black/[0.06] placeholder:text-[#86868B] focus:outline-none focus:ring-2 focus:ring-[#FF4D1C]/30"
                    />
                    <button
                      type="button"
                      onClick={handlePasteClipboard}
                      className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[14px] bg-white px-3 text-xs font-semibold text-[#1D1D1F] ring-1 ring-black/[0.06] hover:bg-[#E8E8ED]"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                      Tempel
                    </button>
                  </div>
                  <p className="text-[10.5px] leading-snug text-[#6E6E73]">
                    Update harga harian dari Bookmarklet tidak akan menimpa link affiliate{' '}
                    <code className="font-mono">s.shopee.co.id</code>.
                  </p>
                </div>
              )}
            </div>

            {/* Stock Status Toggle */}
            <div>
              <span className="block text-xs font-semibold text-[#1D1D1F]">Status Stok</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { value: 'available', label: 'Tersedia', activeClass: 'bg-[#059669] text-white' },
                    { value: 'limited', label: 'Terbatas', activeClass: 'bg-amber-500 text-white' },
                    { value: 'discontinued', label: 'Stok Habis', activeClass: 'bg-[#1D1D1F] text-white' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAvailability(opt.value)}
                    className={`h-10 rounded-full text-xs font-semibold transition-colors ${
                      availability === opt.value
                        ? opt.activeClass
                        : 'bg-[#F5F5F7] text-[#424245] hover:bg-[#E8E8ED]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Replacement selector for limited / discontinued */}
            {availability !== 'available' && (
              <div>
                <label
                  htmlFor="admin-replacement"
                  className="block text-xs font-semibold text-[#1D1D1F]"
                >
                  Model Pengganti (opsional)
                </label>
                <select
                  id="admin-replacement"
                  value={replacedBySlug}
                  onChange={(e) => setReplacedBySlug(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-[16px] bg-[#F5F5F7] px-3.5 text-xs font-medium text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#FF4D1C]/30"
                >
                  <option value="">— Tanpa model pengganti —</option>
                  {replacementCandidates.map((cand) => (
                    <option key={cand.slug} value={cand.slug}>
                      {cand.brand} {cand.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Promo Note */}
            <div>
              <label
                htmlFor="admin-note"
                className="block text-xs font-semibold text-[#1D1D1F]"
              >
                Catatan Promo (opsional)
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {NOTE_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setNoteInput(chip)}
                    className={`h-8 rounded-full px-3 text-[11px] font-semibold transition-colors ${
                      noteInput === chip
                        ? 'bg-[#FFF1ED] text-[#D9380E] ring-1 ring-[#FF4D1C]/30'
                        : 'bg-[#F5F5F7] text-[#424245] hover:bg-[#E8E8ED]'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <input
                id="admin-note"
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Mis. Voucher Live / 1.1 Sale"
                className="mt-2 h-10 w-full rounded-[16px] bg-[#F5F5F7] px-4 text-xs text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:ring-2 focus:ring-[#FF4D1C]/30"
              />
            </div>

            {/* Submit CTA */}
            <button
              type="submit"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#FF4D1C] px-5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(255,77,28,0.28)] transition-colors hover:bg-[#E53E10]"
            >
              Simpan &amp; Lanjut
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: ANTREAN */}
      {activeTab === 'queue' && (
        <div className="mt-4 space-y-4">
          {syncResult && (
            <div
              className={`rounded-[20px] p-4 text-xs font-medium ${
                syncResult.ok
                  ? 'bg-[#ECFDF5] text-[#047857] ring-1 ring-[#059669]/20'
                  : 'bg-red-50 text-red-800 ring-1 ring-red-200'
              }`}
            >
              <div className="flex items-start gap-2">
                {syncResult.ok && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p>{syncResult.message}</p>
                  {syncResult.commitUrl && (
                    <a
                      href={syncResult.commitUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 font-semibold underline"
                    >
                      Lihat commit di GitHub
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          {drafts.length === 0 ? (
            <div className="rounded-[24px] bg-[#F5F5F7] px-5 py-10 text-center">
              <p className="font-display text-base font-bold text-[#1D1D1F]">
                Antrean masih kosong
              </p>
              <p className="mt-1 text-xs text-[#6E6E73]">
                Catat harga Shopee dari tab <span className="font-semibold text-[#1D1D1F]">Input Cepat</span> atau gunakan Share dari aplikasi Shopee.
              </p>
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={syncing}
                onClick={handleSyncToGitHub}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1D1D1F] px-5 text-sm font-bold text-white transition-colors hover:bg-[#FF4D1C] disabled:opacity-60"
              >
                {syncing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Menyinkronkan ke GitHub...
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-4 w-4" aria-hidden="true" />
                    Sync {drafts.length} Data ke GitHub &amp; Deploy Live
                  </>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#F5F5F7] px-4 text-xs font-semibold text-[#1D1D1F] hover:bg-[#E8E8ED]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download CSV
                </button>
                <button
                  type="button"
                  onClick={handleCopyCsv}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#F5F5F7] px-4 text-xs font-semibold text-[#1D1D1F] hover:bg-[#E8E8ED]"
                >
                  {copiedCsv ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Salin CSV
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-2.5">
                {drafts.map((draft) => {
                  const shoe = getShoeBySlug(draft.slug);
                  return (
                    <div
                      key={draft.slug}
                      className="flex items-center gap-3 rounded-[20px] bg-[#F5F5F7] p-3.5"
                    >
                      {shoe && (
                        <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-[12px] bg-white p-1">
                          <ShoeVisual shoe={shoe} showShadow={false} className="h-full w-full" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-sm font-bold text-[#1D1D1F]">
                          {shoe ? `${shoe.brand} ${shoe.name}` : draft.slug}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono-nums text-xs">
                          <span className="font-bold text-[#1D1D1F]">
                            {formatIdr(draft.priceIdr)}
                          </span>
                          {draft.regularPriceIdr && (
                            <span className="text-[10.5px] text-[#86868B] line-through">
                              {formatIdr(draft.regularPriceIdr)}
                            </span>
                          )}
                          <span className="font-sans text-[10px] font-semibold text-[#6E6E73]">
                            · {draft.availability === 'discontinued' ? 'Habis' : draft.availability === 'limited' ? 'Terbatas' : 'Ready'}
                          </span>
                        </div>
                        {draft.note && (
                          <div className="truncate text-[10.5px] text-[#6E6E73]">{draft.note}</div>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEditDraft(draft)}
                          className="h-8 rounded-full bg-white px-2.5 text-[11px] font-semibold text-[#1D1D1F] ring-1 ring-black/[0.06]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDraft(draft.slug)}
                          aria-label={`Hapus draf ${draft.slug}`}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#6E6E73] ring-1 ring-black/[0.06] hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: PENGATURAN */}
      {activeTab === 'settings' && (
        <div className="mt-4 space-y-4">
          <div className="space-y-3 rounded-[24px] bg-[#F5F5F7] p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-[#1D1D1F]">
                  <Bookmark className="h-4 w-4 shrink-0 text-[#FF4D1C]" aria-hidden="true" />
                  Bookmarklet Brave Mobile (1 Tap Ambil Harga)
                </h2>
                <p className="mt-0.5 text-[11px] leading-snug text-[#6E6E73]">
                  Ambil harga &amp; nama produk langsung dari tab Brave yang terbuka tanpa mengetik ulang.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyBookmarklet}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-4 text-xs font-bold text-white transition-colors hover:bg-[#E53E10]"
              >
                {copiedBookmarklet ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Kode Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Salin Kode Bookmarklet
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowBookmarkletCode((prev) => !prev)}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-full bg-white px-4 text-xs font-semibold text-[#1D1D1F] ring-1 ring-black/[0.06] hover:bg-[#E8E8ED]"
              >
                {showBookmarkletCode ? 'Sembunyikan Kode' : 'Lihat Kode'}
              </button>
            </div>

            {showBookmarkletCode && (
              <textarea
                readOnly
                value={bookmarkletCode}
                onFocus={(e) => e.currentTarget.select()}
                aria-label="Kode Bookmarklet Brave Mobile"
                rows={4}
                className="w-full rounded-[14px] bg-white p-3 font-mono text-[10.5px] leading-relaxed text-[#1D1D1F] ring-1 ring-black/[0.06] focus:outline-none focus:ring-2 focus:ring-[#FF4D1C]/30"
              />
            )}

            <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#424245]">
              <li>
                Matikan <span className="font-semibold text-[#1D1D1F]">Allow app links to open in apps</span> di Settings Brave agar link Shopee tetap terbuka di Brave.
              </li>
              <li>
                Simpan bookmark baru bernama <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#1D1D1F]">lacak</code> dengan URL berisi kode bookmarklet di atas.
              </li>
              <li>
                Buka halaman produk Shopee di Brave → ketuk address bar → ketik{' '}
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#1D1D1F]">lacak</code> → pilih bookmark tersebut.
              </li>
              <li>
                Harga &amp; sepatu otomatis terisi di sini → tekan{' '}
                <span className="font-semibold text-[#1D1D1F]">Simpan &amp; Lanjut</span> lalu{' '}
                <span className="font-semibold text-[#1D1D1F]">Sync ke GitHub</span>.
              </li>
            </ol>
          </div>

          <div className="space-y-3 rounded-[24px] bg-[#F5F5F7] p-4 sm:p-5">
            <h2 className="font-display text-base font-bold text-[#1D1D1F]">
              Koneksi GitHub (Sync Otomatis)
            </h2>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div>
                <label htmlFor="gh-owner" className="text-[11px] font-semibold text-[#6E6E73]">
                  Owner
                </label>
                <input
                  id="gh-owner"
                  type="text"
                  value={ghConfig.owner}
                  onChange={(e) => setGhConfig((c) => ({ ...c, owner: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-[14px] bg-white px-3 text-xs font-medium text-[#1D1D1F] ring-1 ring-black/[0.06]"
                />
              </div>
              <div>
                <label htmlFor="gh-repo" className="text-[11px] font-semibold text-[#6E6E73]">
                  Repository
                </label>
                <input
                  id="gh-repo"
                  type="text"
                  value={ghConfig.repo}
                  onChange={(e) => setGhConfig((c) => ({ ...c, repo: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-[14px] bg-white px-3 text-xs font-medium text-[#1D1D1F] ring-1 ring-black/[0.06]"
                />
              </div>
              <div>
                <label htmlFor="gh-branch" className="text-[11px] font-semibold text-[#6E6E73]">
                  Branch
                </label>
                <input
                  id="gh-branch"
                  type="text"
                  value={ghConfig.branch}
                  onChange={(e) => setGhConfig((c) => ({ ...c, branch: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-[14px] bg-white px-3 text-xs font-medium text-[#1D1D1F] ring-1 ring-black/[0.06]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="gh-token" className="text-[11px] font-semibold text-[#6E6E73]">
                Fine-Grained Personal Access Token (PAT)
              </label>
              <input
                id="gh-token"
                type="password"
                value={ghConfig.token}
                onChange={(e) => setGhConfig((c) => ({ ...c, token: e.target.value }))}
                placeholder="github_pat_..."
                className="mt-1 h-10 w-full rounded-[14px] bg-white px-3 font-mono text-xs text-[#1D1D1F] ring-1 ring-black/[0.06] placeholder:text-[#86868B]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={testingConn}
                onClick={handleTestConnection}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#1D1D1F] px-4 text-xs font-semibold text-white hover:bg-[#FF4D1C] disabled:opacity-60"
              >
                {testingConn ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Menguji...
                  </>
                ) : (
                  'Simpan & Tes Koneksi'
                )}
              </button>
              {ghConfig.token && (
                <button
                  type="button"
                  onClick={() => {
                    setGhConfig((c) => ({ ...c, token: '' }));
                    setConnStatus(null);
                    showToast('Token dihapus dari HP');
                  }}
                  className="h-10 rounded-full bg-white px-4 text-xs font-semibold text-red-600 ring-1 ring-black/[0.06]"
                >
                  Hapus Token
                </button>
              )}
            </div>

            {connStatus && (
              <div
                className={`rounded-[14px] px-3 py-2 text-xs font-medium ${
                  connStatus.ok
                    ? 'bg-[#ECFDF5] text-[#047857]'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                {connStatus.message}
              </div>
            )}
          </div>

          <div className="space-y-2.5 rounded-[24px] bg-[#F5F5F7] p-4 text-xs leading-relaxed text-[#424245] sm:p-5">
            <h3 className="font-display text-sm font-bold text-[#1D1D1F]">
              Panduan Setup 1 Menit
            </h3>
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>
                Buka{' '}
                <a
                  href="https://github.com/settings/personal-access-tokens/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#FF4D1C] underline"
                >
                  GitHub Fine-Grained PAT
                </a>
                , pilih repository <code className="font-mono">saran-sepatu</code>, lalu aktifkan izin{' '}
                <span className="font-semibold text-[#1D1D1F]">Contents: Read and write</span>.
              </li>
              <li>
                Tempel token di atas lalu tekan <span className="font-semibold text-[#1D1D1F]">Simpan &amp; Tes Koneksi</span>.
              </li>
              <li>
                Install <span className="font-semibold text-[#1D1D1F]">Saran Sepatu</span> ke layar utama HP (Android Chrome: menu titik tiga → <em>Install app</em>; iPhone Safari: Share → <em>Tambah ke Layar Utama</em>).
              </li>
              <li>
                Di Android, saat melihat sepatu di aplikasi Shopee, tekan <span className="font-semibold text-[#1D1D1F]">Share → Saran Sepatu</span> untuk otomatis mengisi link &amp; harga ke halaman ini.
              </li>
            </ol>
            <p className="pt-1 text-[11px] text-[#6E6E73]">
              Keamanan: token hanya tersimpan lokal di browser HP ini (<code>localStorage</code>) dan dikirim langsung ke <code>api.github.com</code> tanpa server perantara.
            </p>
          </div>

          <div className="text-center">
            <Link
              href="/pantauan"
              className="text-xs font-semibold text-[#FF4D1C] hover:underline"
            >
              ← Kembali ke Pantauan Harga
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
