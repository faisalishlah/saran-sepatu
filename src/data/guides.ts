import type { FinderAnswers, MatchResult, RunningShoe } from '@/lib/types';
import { matchRunningShoes } from '@/lib/matching/running-matcher';
import shoesData from './categories/running/shoes.json';

const LOCAL_SHOE_COUNT = shoesData.filter((s) => s.brandOrigin === 'local').length;
const BUDGET_500K_COUNT = shoesData.filter((s) => s.priceIdr <= 500_000).length;

export interface ShoeGuide {
  slug: string;
  badge: string;
  title: string;
  shortTitle: string;
  metaTitle: string;
  metaDescription: string;
  heroLead: string;
  buyingTips: string[];
  finderAnswers: FinderAnswers;
  strictInBudget?: boolean;
  limit?: number;
  faqs: Array<{ q: string; a: string }>;
}

export const RUNNING_GUIDES: ShoeGuide[] = [
  {
    slug: 'sepatu-lari-lokal-terbaik',
    badge: 'Brand Lokal ID',
    title: 'Sepatu Lari Lokal Terbaik 2026: Ortuseight, 910, Mills, Kanky & Ardiles',
    shortTitle: 'Lokal Terbaik',
    metaTitle: 'Sepatu Lari Lokal Terbaik 2026 (Ortuseight, 910, Mills, Kanky, Ardiles)',
    metaDescription:
      'Kurasi sepatu lari brand lokal Indonesia terbaik berdasarkan berat, bantalan, dan kisaran harga pasaran. Lengkap dengan panduan ukuran & kekurangan jujur.',
    heroLead: `Kualitas sepatu lari lokal Indonesia kini mampu bersaing di level latihan harian hingga race day dengan harga jauh lebih ramah kantong. Berikut pilihan terkurasi dari ${LOCAL_SHOE_COUNT} model lokal yang ada di database Saran Sepatu.`,
    buyingTips: [
      'Cek panduan ukuran per model — beberapa brand lokal memakai sizing EU sedikit lebih ramping pada seri tempo/race.',
      'Untuk lari santai harian, prioritaskan sepatu non-plat agar otot kaki tetap adaptif dan awet dipakai tiap hari.',
      'Selalu utamakan Official Store / Mall di marketplace untuk menghindari produk tiruan (KW) dan memudahkan retur ukuran.',
    ],
    finderAnswers: { brandOrigin: 'local', terrain: 'road' },
    limit: 8,
    faqs: [
      {
        q: 'Apakah sepatu lari lokal cukup awet untuk latihan rutin?',
        a: 'Banyak daily trainer lokal dari Ortuseight, 910, Mills, Ardiles, dan Kanky memakai karet outsole solid dan midsole EVA/TPU modern yang nyaman dipakai ratusan kilometer untuk lari harian di aspal.',
      },
      {
        q: 'Apa beda sepatu lari lokal 300 ribuan vs 600–900 ribuan?',
        a: 'Di kelas Rp 300–450rb fokusnya pada kenyamanan dasar dan bobot seimbang untuk pemula. Di kelas Rp 550–900rb biasanya Anda sudah mendapat busa lebih responsif (supercritical/bounce) atau tambahan plat nylon/karbon.',
      },
      {
        q: 'Mana yang lebih baik untuk pemula: brand lokal atau global?',
        a: 'Jika anggaran di bawah Rp 1 juta, brand lokal umumnya memberi nilai bantalan dan bobot lebih baik per rupiah dibanding seri entry-level global.',
      },
    ],
  },
  {
    slug: 'sepatu-lari-budget-500-ribu',
    badge: 'Budget ≤ 500rb',
    title: 'Sepatu Lari Terbaik Budget 300rb–500 Ribu untuk Pemula & Harian',
    shortTitle: 'Budget ≤ 500rb',
    metaTitle: 'Rekomendasi Sepatu Lari Budget 300rb – 500 Ribu Terbaik 2026',
    metaDescription:
      'Daftar sepatu lari original di bawah Rp 500.000 untuk jogging, lari harian, dan pemula. Semua harga normal acuan ≤ Rp 500rb lengkap dengan perbandingan spek.',
    heroLead:
      'Tidak perlu langsung membeli sepatu jutaan untuk mulai konsisten berlari. Daftar ini dikunci ketat pada model yang harga normal pasarannya berada di kisaran ≤ Rp 500.000 agar ramah kantong tanpa kompromi kenyamanan dasar.',
    buyingTips: [
      'Pilih bantalan empuk atau seimbang dengan stack memadai untuk meredam benturan di aspal.',
      'Hindari tergoda sepatu "plat karbon" palsu di harga murah — lebih aman pilih non-plat original dari Official Store.',
      'Sisakan ruang sekitar setengah hingga satu jari di ujung depan sepatu agar kuku tidak terbentur saat lari agak lama.',
    ],
    finderAnswers: { budgetMax: 500_000, terrain: 'road', use: 'daily' },
    strictInBudget: true,
    limit: 8,
    faqs: [
      {
        q: 'Apakah ada sepatu lari original yang bagus di bawah Rp 500 ribu?',
        a: `Ada banyak. Database Saran Sepatu memuat ${BUDGET_500K_COUNT} model original ≤ Rp 500.000 dari brand lokal seperti 910 Nineten, Kanky, Mills, Ardiles, dan Specs.`,
      },
      {
        q: 'Kenapa harga di marketplace bisa berbeda dari angka di panduan?',
        a: 'Harga promo, voucher tanggal kembar, dan stok ukuran berubah setiap hari. Kami selalu menampilkan kisaran pasaran dan menautkan ke pencarian Mall / Official Store agar Anda bisa cek harga live.',
      },
      {
        q: 'Bisakah sepatu budget 500rb dipakai lari 10K atau Half Marathon?',
        a: 'Bisa untuk jarak 5K–10K hingga penyelesaian Half Marathon santai, selama ukuran pas dan otot kaki sudah terbiasa bertahap.',
      },
    ],
  },
  {
    slug: 'sepatu-lari-kaki-lebar',
    badge: 'Wide Toe-Box',
    title: 'Sepatu Lari Terbaik untuk Kaki Lebar (Wide Toe-Box & Nyaman)',
    shortTitle: 'Kaki Lebar',
    metaTitle: 'Rekomendasi Sepatu Lari untuk Kaki Lebar (Wide Friendly) 2026',
    metaDescription:
      'Pilihan sepatu lari ramah kaki lebar agar jari tidak terjepit atau lecet. Tersedia opsi brand lokal Indonesia dan global dengan panduan ukuran.',
    heroLead:
      'Kaki melebar saat berlari lebih dari 30 menit — sepatu yang terlalu sempit memicu lecet di sisi kelingking dan mati rasa di telapak. Semua model di bawah memiliki ruang kaki (toe-box) yang lebih bersahabat untuk kaki lebar.',
    buyingTips: [
      'Ukur panjang dan lebar kaki di sore hari saat ukuran kaki sedang sedikit mengembang.',
      'Perhatikan badge panduan ukuran (True to Size vs Upsize +0,5) pada tiap kartu sepatu sebelum checkout.',
      'Gunakan teknik tali sepatu heel-lock (runner’s knot) jika bagian depan sudah pas namun tumit terasa agak longgar.',
    ],
    finderAnswers: { footWidth: 'wide', terrain: 'road' },
    limit: 8,
    faqs: [
      {
        q: 'Apakah kaki lebar selalu wajib upsize +0,5?',
        a: 'Tidak selalu. Jika sepatu sudah memiliki versi/potongan wide-friendly, cukup ambil ukuran sesuai CM kaki. Namun pada model berpotongan standar agak ramping, upsize +0,5 biasanya jauh lebih nyaman.',
      },
      {
        q: 'Ciri sepatu lari yang nyaman untuk kaki lebar itu seperti apa?',
        a: 'Upper berbahan engineered mesh yang lentur, area forefoot (depan) tidak meruncing tajam, dan midsole bagian tengah cukup lebar untuk menopang telapak kaki.',
      },
      {
        q: 'Bagaimana jika kaki saya lebar sekaligus telapak datar (flat foot)?',
        a: 'Buka Finder dengan filter Kaki Lebar + Stabilitas agar mesin pencocokan mengutamakan sepatu wide-friendly dengan penopang arch yang lebih mantap.',
      },
    ],
  },
  {
    slug: 'sepatu-lari-bb-80-kg',
    badge: 'BB > 80 kg',
    title: 'Sepatu Lari Aman untuk BB > 80 kg & Proteksi Lutut',
    shortTitle: 'BB > 80 kg',
    metaTitle: 'Rekomendasi Sepatu Lari untuk Berat Badan > 80 kg (Empuk & Stabil) 2026',
    metaDescription:
      'Pilihan sepatu lari berbantalan tebal dan stabil untuk pelari berbobot ≥ 80 kg agar lutut lebih terlindungi dan midsole tidak cepat kempes.',
    heroLead:
      'Pelari dengan bobot di atas 80 kg memberi beban kompresi lebih besar di setiap pendaratan. Daftar ini mengutamakan sepatu non-plat yang punya midsole cukup tebal, tapak stabil, dan lebih tahan dipakai rutin tanpa cepat terasa ambles.',
    buyingTips: [
      'Utamakan stack tumit tebal (umumnya ≥ 34 mm) dan platform midsole yang lebar agar pendaratan lebih mantap.',
      'Untuk latihan harian, hindari sepatu super-ringan berplat karbon kaku karena kurang stabil saat otot kaki mulai lelah.',
      'Kombinasikan 2 sepatu (rotasi) bila lari > 3x seminggu supaya busa punya waktu pulih (rebound) 24–48 jam.',
    ],
    finderAnswers: { runnerWeight: 'heavy', terrain: 'road', plate: 'none' },
    limit: 8,
    faqs: [
      {
        q: 'Apakah sepatu yang sangat empuk (plush) selalu aman untuk BB > 80 kg?',
        a: 'Tidak harus paling lembek. Busa yang terlalu lembek tanpa lebar tapak stabil justru bisa terasa goyang di pergelangan kaki. Kombinasi bantalan tebal namun tetap stabil adalah pilihan paling aman.',
      },
      {
        q: 'Kenapa sepatu berplat karbon tidak disarankan untuk harian bagi BB > 80 kg?',
        a: 'Plat karbon kaku didesain untuk lomba kecepatan tinggi dan umumnya punya tapak tumit lebih sempit. Saat dipakai jogging santai oleh pelari berbobot lebih berat, risikonya otot betis cepat tegang dan pendaratan kurang stabil.',
      },
      {
        q: 'Berapa umur pakai ideal sepatu lari untuk bobot > 80 kg?',
        a: 'Rata-rata sekitar 450–650 km tergantung tipe busa, berat badan, dan permukaan aspal. Segera ganti jika bantalan terasa mati atau muncul pegal tidak biasa di lutut.',
      },
    ],
  },
  {
    slug: 'sepatu-marathon-pemula',
    badge: '5K – 42K Pemula',
    title: 'Sepatu Lari Terbaik untuk Pemula hingga Marathon Pertama',
    shortTitle: 'Pemula & Marathon',
    metaTitle: 'Rekomendasi Sepatu Lari Pemula hingga Half & Full Marathon Pertama 2026',
    metaDescription:
      'Kurasi daily trainer serba bisa untuk pelari pemula yang ingin naik kelas dari 5K, 10K, hingga Half & Full Marathon pertama tanpa cedera.',
    heroLead:
      'Untuk 5K hingga marathon pertama, target utamanya adalah menyelesaikan jarak dengan nyaman dan sehat — bukan mengejar 1% lebih cepat dengan sepatu karbon yang tidak stabil. Ini 8 daily trainer paling aman untuk membangun jam terbang.',
    buyingTips: [
      'Pilih satu daily trainer serba bisa yang nyaman dipakai easy run 30 menit sekaligus long run 2+ jam.',
      'Untuk marathon pertama, beri waktu adaptasi minimal 3–4 minggu sebelum hari lomba — jangan pernah pakai sepatu baru di race day.',
      'Jika nanti ingin menambah sepatu kedua untuk latihan speed, cek fitur Rotasi 2 Sepatu agar total budget tetap terkontrol.',
    ],
    finderAnswers: { use: 'daily', terrain: 'road', plate: 'none', budgetMax: 2_200_000 },
    limit: 8,
    faqs: [
      {
        q: 'Apakah pemula wajib memakai sepatu plat karbon untuk marathon pertama?',
        a: 'Tidak wajib sama sekali. Banyak pelari menyelesaikan marathon pertama jauh lebih nyaman dengan daily trainer non-plat yang berbantalan empuk dan stabil sepanjang kilometer 30–42.',
      },
      {
        q: 'Berapa anggaran ideal untuk sepatu lari pertama?',
        a: 'Mulai dari Rp 350rb–600rb (brand lokal) sudah sangat cukup untuk membangun konsistensi. Jika ada budget lebih di kisaran Rp 1,5–2,2 jt, daily trainer global memberi daya tahan dan kenyamanan ekstra untuk long run.',
      },
      {
        q: 'Kapan sebaiknya mulai memakai sistem rotasi 2 sepatu?',
        a: 'Ketika frekuensi lari sudah mencapai 3–4 kali per minggu atau Anda mulai memisahkan sesi easy run santai dan latihan tempo/interval.',
      },
    ],
  },
];

export function getGuideBySlug(slug: string): ShoeGuide | undefined {
  return RUNNING_GUIDES.find((guide) => guide.slug === slug);
}

export function getGuideCuratedShoes(
  guide: ShoeGuide,
  allShoes: RunningShoe[]
): MatchResult[] {
  const limit = guide.limit ?? 8;
  const output = matchRunningShoes(allShoes, guide.finderAnswers);

  const pool =
    guide.strictInBudget && guide.finderAnswers.budgetMax && guide.finderAnswers.budgetMax > 0
      ? output.results.filter((item) => item.shoe.priceIdr <= guide.finderAnswers.budgetMax!)
      : output.results;

  // Apply gentle brand diversity (max 2 shoes per brand) so curated guides showcase variety
  const selected: MatchResult[] = [];
  const brandCounts = new Map<string, number>();

  for (const item of pool) {
    if (selected.length >= limit) break;
    const count = brandCounts.get(item.shoe.brand) ?? 0;
    if (count < 2) {
      selected.push(item);
      brandCounts.set(item.shoe.brand, count + 1);
    }
  }

  // Fill remaining slots if brand diversity left gaps
  if (selected.length < limit) {
    const usedIds = new Set(selected.map((s) => s.shoe.id));
    for (const item of pool) {
      if (selected.length >= limit) break;
      if (!usedIds.has(item.shoe.id)) {
        selected.push(item);
      }
    }
  }

  return selected;
}
