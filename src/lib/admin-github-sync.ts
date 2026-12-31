import { mergeAdminDrafts, type AdminPriceDraft } from '@/lib/admin-price-logger';
import type { RealPriceSnapshotFile } from '@/lib/price-history';
import type { RunningShoe } from '@/lib/types';

export interface GitHubSyncConfig {
  owner: string;
  repo: string;
  branch: string;
  token: string;
}

const SHOES_FILE_PATH = 'src/data/categories/running/shoes.json';
const SNAPSHOTS_FILE_PATH = 'src/data/categories/running/price-snapshots.json';
const GITHUB_API_BASE = 'https://api.github.com';

function buildHeaders(token: string, extra?: Record<string, string>): HeadersInit {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(extra ?? {}),
  };
}

function explainGitHubStatus(status: number, context: string): string {
  if (status === 401) {
    return 'Token GitHub tidak valid atau sudah kedaluwarsa (401). Cek ulang PAT di Pengaturan.';
  }
  if (status === 403) {
    return `Akses ditolak (403) saat ${context}. Pastikan Fine-Grained PAT memiliki izin "Contents: Read and write" untuk repo ini.`;
  }
  if (status === 404) {
    return `Repository, branch, atau file tidak ditemukan (404) saat ${context}. Cek owner/repo/branch.`;
  }
  if (status === 409 || status === 422) {
    return `Terjadi konflik branch saat ${context} (${status}). Coba tekan Sync sekali lagi.`;
  }
  return `Gagal menghubungi GitHub (${status}) saat ${context}.`;
}

async function fetchJson<T>(url: string, init: RequestInit, context: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new Error(`Koneksi jaringan bermasalah saat ${context}. Periksa sinyal internet HP.`);
  }
  if (!res.ok) {
    throw new Error(explainGitHubStatus(res.status, context));
  }
  return (await res.json()) as T;
}

export async function testGitHubConnection(cfg: GitHubSyncConfig): Promise<{
  ok: boolean;
  repoFullName?: string;
  canPush?: boolean;
  message: string;
}> {
  const owner = cfg.owner.trim();
  const repo = cfg.repo.trim();
  const token = cfg.token.trim();

  if (!owner || !repo || !token) {
    return { ok: false, message: 'Isi owner, repo, dan token GitHub terlebih dahulu.' };
  }

  try {
    const data = await fetchJson<{
      full_name: string;
      permissions?: { push?: boolean };
    }>(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      { headers: buildHeaders(token) },
      'memeriksa repository'
    );

    const canPush = Boolean(data.permissions?.push);
    if (!canPush) {
      return {
        ok: false,
        repoFullName: data.full_name,
        canPush: false,
        message: `Terhubung ke ${data.full_name}, tetapi token belum memiliki izin tulis (Contents: Read and write).`,
      };
    }

    return {
      ok: true,
      repoFullName: data.full_name,
      canPush: true,
      message: `Terhubung ke ${data.full_name} · siap sync otomatis.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal terhubung ke GitHub.',
    };
  }
}

export async function syncDraftsToGitHub(
  cfg: GitHubSyncConfig,
  drafts: AdminPriceDraft[]
): Promise<{ commitSha: string; commitUrl: string; appliedCount: number }> {
  const owner = cfg.owner.trim();
  const repo = cfg.repo.trim();
  const branch = cfg.branch.trim() || 'main';
  const token = cfg.token.trim();

  if (!token) {
    throw new Error('Token GitHub belum diisi. Buka tab Pengaturan dulu.');
  }
  if (drafts.length === 0) {
    throw new Error('Antrean masih kosong.');
  }

  const repoBase = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

  // 1. Get branch HEAD commit SHA
  const refData = await fetchJson<{ object: { sha: string } }>(
    `${repoBase}/git/ref/heads/${encodeURIComponent(branch)}`,
    { headers: buildHeaders(token) },
    `membaca branch ${branch}`
  );
  const headSha = refData.object.sha;

  // 2. Get base tree SHA
  const commitData = await fetchJson<{ tree: { sha: string } }>(
    `${repoBase}/git/commits/${headSha}`,
    { headers: buildHeaders(token) },
    'membaca commit terbaru'
  );
  const baseTreeSha = commitData.tree.sha;

  // 3. Fetch raw shoes.json and price-snapshots.json at HEAD
  const [remoteShoes, remoteSnapshots] = await Promise.all([
    fetchJson<RunningShoe[]>(
      `${repoBase}/contents/${SHOES_FILE_PATH}?ref=${headSha}`,
      { headers: buildHeaders(token, { Accept: 'application/vnd.github.raw+json' }) },
      'mengambil shoes.json'
    ),
    fetchJson<RealPriceSnapshotFile>(
      `${repoBase}/contents/${SNAPSHOTS_FILE_PATH}?ref=${headSha}`,
      { headers: buildHeaders(token, { Accept: 'application/vnd.github.raw+json' }) },
      'mengambil price-snapshots.json'
    ),
  ]);

  // 4. Merge drafts cleanly
  const { nextShoes, nextSnapshots, appliedCount } = mergeAdminDrafts(
    remoteShoes,
    remoteSnapshots,
    drafts
  );
  if (appliedCount === 0) {
    throw new Error('Tidak ada draf valid yang cocok dengan slug katalog.');
  }

  // 5. Create blobs for both JSON files in UTF-8
  const [shoesBlob, snapshotsBlob] = await Promise.all([
    fetchJson<{ sha: string }>(
      `${repoBase}/git/blobs`,
      {
        method: 'POST',
        headers: buildHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          content: JSON.stringify(nextShoes, null, 2) + '\n',
          encoding: 'utf-8',
        }),
      },
      'mengunggah shoes.json'
    ),
    fetchJson<{ sha: string }>(
      `${repoBase}/git/blobs`,
      {
        method: 'POST',
        headers: buildHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          content: JSON.stringify(nextSnapshots, null, 2) + '\n',
          encoding: 'utf-8',
        }),
      },
      'mengunggah price-snapshots.json'
    ),
  ]);

  // 6. Create atomic tree
  const treeData = await fetchJson<{ sha: string }>(
    `${repoBase}/git/trees`,
    {
      method: 'POST',
      headers: buildHeaders(token, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        base_tree: baseTreeSha,
        tree: [
          { path: SHOES_FILE_PATH, mode: '100644', type: 'blob', sha: shoesBlob.sha },
          { path: SNAPSHOTS_FILE_PATH, mode: '100644', type: 'blob', sha: snapshotsBlob.sha },
        ],
      }),
    },
    'membuat git tree'
  );

  // 7. Create commit
  const newCommit = await fetchJson<{ sha: string; html_url: string }>(
    `${repoBase}/git/commits`,
    {
      method: 'POST',
      headers: buildHeaders(token, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        message: `chore(prices): update ${appliedCount} Shopee price snapshots from mobile`,
        tree: treeData.sha,
        parents: [headSha],
      }),
    },
    'membuat commit'
  );

  // 8. Update branch ref atomically
  await fetchJson<{ ref: string }>(
    `${repoBase}/git/refs/heads/${encodeURIComponent(branch)}`,
    {
      method: 'PATCH',
      headers: buildHeaders(token, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ sha: newCommit.sha, force: false }),
    },
    `memperbarui branch ${branch}`
  );

  return {
    commitSha: newCommit.sha,
    commitUrl:
      newCommit.html_url ||
      `https://github.com/${owner}/${repo}/commit/${newCommit.sha}`,
    appliedCount,
  };
}
