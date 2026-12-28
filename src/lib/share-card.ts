import type { FinderAnswers, MatchResult } from './types';
import {
  PRICE_DISCLAIMER_SHORT,
  TERRAIN_LABELS,
  USE_CASE_LABELS,
  formatIdrShort,
  formatMm,
  formatPriceRange,
  formatWeight,
} from './format';
import { serializeAnswersToHash } from './url-state';

export async function copyFinderResultLink(answers: FinderAnswers): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const hash = serializeAnswersToHash(answers);
  const url = `${window.location.origin}${window.location.pathname}${hash}`;
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function buildFilterPills(answers: FinderAnswers): string[] {
  const pills: string[] = [];
  if (answers.budgetMax && answers.budgetMax > 0) {
    pills.push(`Budget ≤ ${formatIdrShort(answers.budgetMax)}`);
  }
  if (answers.use && answers.use !== 'any') pills.push(USE_CASE_LABELS[answers.use]);
  if (answers.terrain && answers.terrain !== 'any') {
    pills.push(TERRAIN_LABELS[answers.terrain].split(' / ')[0]);
  }
  if (answers.runnerWeight === 'heavy') pills.push('BB ≥ 80 kg');
  if (answers.footWidth === 'wide') pills.push('Kaki Lebar');
  if (answers.archSupport === 'stability') pills.push('Flat Foot / Stabil');
  if (answers.plate === 'carbon') pills.push('Plat Karbon');
  if (answers.brandOrigin === 'local') pills.push('Brand Lokal ID');
  if (answers.standingGymOnly) pills.push('Berdiri Lama / Gym');
  if (answers.darkColorOnly) pills.push('Warna Gelap');
  return pills.slice(0, 4);
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 4 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

export async function generateTop3ShareCardBlob(
  topResults: MatchResult[],
  answers: FinderAnswers
): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context tidak tersedia');

  // Background
  ctx.fillStyle = '#F8F9FB';
  ctx.fillRect(0, 0, W, H);

  // Subtle top dark header
  ctx.fillStyle = '#111318';
  ctx.fillRect(0, 0, W, 240);

  // Orange accent bar
  ctx.fillStyle = '#FF4D1C';
  ctx.fillRect(0, 0, W, 10);

  // Brand mark square
  drawRoundedRect(ctx, 64, 52, 54, 54, 14);
  ctx.fillStyle = '#FF4D1C';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('S', 81, 90);

  // Brand name
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('SaranSepatu', 134, 89);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('saransepatu.id', W - 64, 88);
  ctx.textAlign = 'left';

  // Main Headline
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Top 3 Rekomendasi Sepatu Lari', 64, 162);

  // Filter summary pills
  const pills = buildFilterPills(answers);
  const displayPills = pills.length > 0 ? pills : ['Semua Kriteria · Pilihan Terpopuler'];
  let px = 64;
  ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
  for (const pill of displayPills) {
    const tw = ctx.measureText(pill).width + 30;
    if (px + tw > W - 64) break;
    drawRoundedRect(ctx, px, 184, tw, 36, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(pill, px + 15, 208);
    px += tw + 12;
  }

  // Load top 3 images concurrently
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
  const items = topResults.slice(0, 3);
  const images = await Promise.all(
    items.map((item) => loadImage(`${basePath}/images/shoes/${item.shoe.slug}.webp`))
  );

  // Draw 3 cards
  const cardX = 64;
  const cardW = W - 128;
  const cardH = 296;
  const gap = 30;
  let cardY = 286;

  items.forEach((item, idx) => {
    const isFirst = idx === 0;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = isFirst ? 4 : 2;
    ctx.strokeStyle = isFirst ? '#FF4D1C' : '#E5E7EB';
    ctx.stroke();

    // Image stage
    drawRoundedRect(ctx, cardX + 24, cardY + 24, 300, cardH - 48, 20);
    ctx.fillStyle = '#F1F5F9';
    ctx.fill();

    // Rank badge inside image box
    drawRoundedRect(ctx, cardX + 38, cardY + 38, 128, 36, 18);
    ctx.fillStyle = isFirst ? '#FF4D1C' : '#111318';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 18px "JetBrains Mono", monospace';
    ctx.fillText(`#${idx + 1} · ${item.score}%`, cardX + 54, cardY + 62);

    const img = images[idx];
    if (img) {
      const boxW = 264;
      const boxH = 165;
      const scale = Math.min(boxW / img.naturalWidth, boxH / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const dx = cardX + 24 + (300 - dw) / 2;
      const dy = cardY + 76 + (190 - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    // Details column
    const tx = cardX + 356;
    const maxTw = cardW - 384;

    // Origin badge + Brand
    const originText = item.shoe.brandOrigin === 'local' ? 'LOKAL ID' : 'GLOBAL';
    ctx.font = '800 15px "JetBrains Mono", monospace';
    const ow = ctx.measureText(originText).width + 20;
    drawRoundedRect(ctx, tx, cardY + 36, ow, 28, 14);
    ctx.fillStyle = item.shoe.brandOrigin === 'local' ? '#ECFDF5' : '#F1F5F9';
    ctx.fill();
    ctx.fillStyle = item.shoe.brandOrigin === 'local' ? '#047857' : '#475569';
    ctx.fillText(originText, tx + 10, cardY + 55);

    ctx.fillStyle = '#64748B';
    ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(item.shoe.brand.toUpperCase(), tx + ow + 14, cardY + 56);

    // Promo badge if promoInBudget
    if (item.promoInBudget) {
      const promoLabel = 'MASUK SAAT PROMO';
      ctx.font = '800 14px "JetBrains Mono", monospace';
      const pw = ctx.measureText(promoLabel).width + 20;
      drawRoundedRect(ctx, cardX + cardW - pw - 28, cardY + 36, pw, 28, 14);
      ctx.fillStyle = '#FEF3C7';
      ctx.fill();
      ctx.fillStyle = '#B45309';
      ctx.fillText(promoLabel, cardX + cardW - pw - 18, cardY + 55);
    }

    // Shoe name
    ctx.fillStyle = '#111318';
    ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, item.shoe.name, maxTw), tx, cardY + 108);

    // Price range
    ctx.fillStyle = '#FF4D1C';
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText(formatPriceRange(item.shoe), tx, cardY + 150);

    // Spec line
    ctx.fillStyle = '#334155';
    ctx.font = '600 19px "JetBrains Mono", monospace';
    const specLine = `${formatWeight(item.shoe.weightGrams)} · Drop ${formatMm(item.shoe.dropMm)} · Stack ${formatMm(item.shoe.stackHeelMm)}`;
    ctx.fillText(truncateText(ctx, specLine, maxTw), tx, cardY + 190);

    // Top reason
    const reason = item.reasons[0] ?? item.shoe.prosId[0] ?? '';
    ctx.fillStyle = '#475569';
    ctx.font = '500 19px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, `✓ ${reason}`, maxTw), tx, cardY + 236);

    cardY += cardH + gap;
  });

  // Footer
  ctx.fillStyle = '#64748B';
  ctx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(PRICE_DISCLAIMER_SHORT, W / 2, H - 72);
  ctx.fillStyle = '#111318';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('Bandingkan & cek harga live di saransepatu.id', W / 2, H - 40);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gagal membuat gambar PNG'));
    }, 'image/png');
  });
}

export async function shareOrDownloadTop3Card(
  topResults: MatchResult[],
  answers: FinderAnswers
): Promise<'shared' | 'downloaded'> {
  const blob = await generateTop3ShareCardBlob(topResults, answers);
  const file = new File([blob], 'saransepatu-top3.png', { type: 'image/png' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: 'Top 3 Rekomendasi Sepatu Lari — SaranSepatu',
        text: 'Ini Top 3 rekomendasi sepatu lari hasil pencocokan di SaranSepatu!',
        files: [file],
      });
      return 'shared';
    } catch {
      // Fall through to PNG download if user cancels/browser rejects share
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'saransepatu-top3.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

export function buildWhatsAppShareUrl(
  topResults: MatchResult[],
  answers: FinderAnswers
): string {
  const pills = buildFilterPills(answers);
  const criteria = pills.length > 0 ? pills.join(', ') : 'Semua Kriteria';
  const lines = topResults.slice(0, 3).map((item, idx) => {
    const reason = item.reasons[0] ? ` — ${item.reasons[0]}` : '';
    return `${idx + 1}. ${item.shoe.brand} ${item.shoe.name} (${item.score}% cocok · ${formatPriceRange(item.shoe)})${reason}`;
  });
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}${serializeAnswersToHash(answers)}`
      : `https://saransepatu.id/${serializeAnswersToHash(answers)}`;

  const message = [
    '*Top 3 Rekomendasi Sepatu Lari — SaranSepatu*',
    `Kriteria: ${criteria}`,
    '',
    ...lines,
    '',
    `Lihat & bandingkan lengkap: ${shareUrl}`,
  ].join('\n');

  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
