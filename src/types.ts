export type PersonaTone = "ramah" | "energik" | "profesional" | "santai";

export type LiveEventType = "comment" | "gift" | "join" | "like";

export type CommentStatus = "pending" | "processing" | "replied" | "skipped" | "error";

export type CommentIntent =
  | "harga"
  | "stok"
  | "pengiriman"
  | "promo"
  | "pujian"
  | "keluhan"
  | "sapaan"
  | "gift"
  | "lainnya";

export type CommentSentiment = "positif" | "netral" | "negatif";

export interface BotWorkspaceConfig {
  storeName: string;
  hostName: string;
  tiktokHandle: string;
  personaTone: PersonaTone;
  autoReplyEnabled: boolean;
  replyDelayMs: number;
  customInstructions: string;
}

export interface ProductItem {
  id: string;
  name: string;
  sku: string;
  price: number;
  promoPrice: number;
  stock: number;
  highlights: string;
  pinnedInLive: boolean;
}

export interface LiveCommentItem {
  id: string;
  username: string;
  text: string;
  eventType: LiveEventType;
  giftName?: string;
  giftCoins?: number;
  timestamp: string;
  status: CommentStatus;
  replyText?: string;
  intent?: CommentIntent;
  sentiment?: CommentSentiment;
  matchedProduct?: string;
  priority?: "tinggi" | "normal" | "rendah";
  skipReason?: string;
  errorMessage?: string;
  source: "simulator" | "manual" | "webhook";
}

export interface ViewerSummaryData {
  ringkasanUtama: string;
  sentimen: {
    positifPersen: number;
    netralPersen: number;
    negatifPersen: number;
    catatanSentimen: string;
  };
  topPertanyaan: Array<{
    topik: string;
    jumlahSebutan: number;
    contohKomentar: string;
    saranJawaban: string;
  }>;
  produkPalingDiminati: Array<{
    namaProduk: string;
    jumlahMinat: number;
    alasanKetertarikan: string;
  }>;
  penontonAktif: Array<{
    username: string;
    peran: string;
    catatan: string;
  }>;
  rekomendasiAksi: Array<{
    judul: string;
    langkah: string;
    prioritas: "tinggi" | "sedang";
  }>;
}

export interface SavedSessionRecord {
  id: string;
  title: string;
  tiktokHandle: string;
  status: "active" | "completed";
  totalComments: number;
  autoRepliedCount: number;
  totalLikes: number;
  totalGifts: number;
  peakViewers: number;
  summaryText: string;
  sentimentSummary: string;
  topQuestionsText: string;
  actionItemsText: string;
  createdAtLabel: string;
}
