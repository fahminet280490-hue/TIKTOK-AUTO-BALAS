import type { BotWorkspaceConfig, LiveEventType, ProductItem } from "../types";

export const DEFAULT_WORKSPACE_CONFIG: BotWorkspaceConfig = {
  storeName: "NusaGlow Studio",
  hostName: "Nadia Putri",
  tiktokHandle: "@nusaglow.live",
  personaTone: "ramah",
  autoReplyEnabled: true,
  replyDelayMs: 1200,
  customInstructions:
    "Gratis ongkir seluruh Indonesia minimal belanja Rp99.000. Pengiriman setiap hari jam 17.00 WIB dari Jakarta Barat. Tersedia bayar di tempat (COD) dan garansi 100% produk asli BPOM.",
};

export const DEFAULT_PRODUCTS: ProductItem[] = [
  {
    id: "prod_serum_vitc",
    name: "NusaGlow Brightening Serum Vit C 20ml",
    sku: "NG-SRM-01",
    price: 139000,
    promoPrice: 89000,
    stock: 48,
    highlights:
      "Etalase No. 1. Mengandung 10% Niacinamide + Vitamin C stabil untuk mencerahkan bekas jerawat. Aman untuk kulit sensitif & bumil, sudah BPOM.",
    pinnedInLive: true,
  },
  {
    id: "prod_sunscreen_gel",
    name: "AquaShield UV Sunscreen Gel SPF 50 PA++++",
    sku: "NG-SUN-02",
    price: 115000,
    promoPrice: 75000,
    stock: 64,
    highlights:
      "Etalase No. 2. Tekstur water-gel ringan tanpa whitecast, tidak perih di mata, cocok untuk kulit berminyak dan berjerawat.",
    pinnedInLive: false,
  },
  {
    id: "prod_lip_velvet",
    name: "Velvet Dew Lip Tint Shade Terracotta",
    sku: "NG-LIP-03",
    price: 79000,
    promoPrice: 54000,
    stock: 32,
    highlights:
      "Etalase No. 3. Ringan di bibir, tahan hingga 8 jam, tidak bikin bibir kering, tersedia 5 shade natural untuk kulit sawo matang.",
    pinnedInLive: false,
  },
  {
    id: "prod_bundle_glow",
    name: "Paket Duo Glowing (Serum + Sunscreen)",
    sku: "NG-BND-04",
    price: 254000,
    promoPrice: 149000,
    stock: 19,
    highlights:
      "Etalase No. 4. Hemat Rp105.000 khusus jam live. Sudah termasuk bonus pouch mini selama persediaan masih ada.",
    pinnedInLive: false,
  },
];

export interface SimulatedViewerEvent {
  username: string;
  text: string;
  eventType: LiveEventType;
  giftName?: string;
  giftCoins?: number;
}

export const SIMULATED_VIEWER_SCRIPT: SimulatedViewerEvent[] = [
  {
    username: "rina_maharani",
    text: "Kak etalase 1 serum vit c harganya lagi promo berapa ya?",
    eventType: "comment",
  },
  {
    username: "dinda.aulia",
    text: "Apakah aman buat kulit sensitif sama yang lagi berjerawat kak?",
    eventType: "comment",
  },
  {
    username: "bayu_pratama99",
    text: "Mengirim Mawar",
    eventType: "gift",
    giftName: "Mawar",
    giftCoins: 1,
  },
  {
    username: "siti_nurhaliza21",
    text: "Bisa COD gak kak ke Surabaya? Ongkirnya berapa?",
    eventType: "comment",
  },
  {
    username: "maya_kurnia",
    text: "Sunscreen gel etalase 2 ada whitecast nya gak kak kalo dipakai di kulit sawo matang?",
    eventType: "comment",
  },
  {
    username: "promo_gacor_xyz88",
    text: "cek bio yuk kak cuan instan tiap hari klik link di profil",
    eventType: "comment",
  },
  {
    username: "nabila.fitri",
    text: "Kemarin paket duo glowing ku udah nyampe, serumnya beneran ringan gak lengket!",
    eventType: "comment",
  },
  {
    username: "tania_widya",
    text: "Stok paket duo glowing etalase 4 masih banyak kah kak? Mau checkout 2 paket",
    eventType: "comment",
  },
  {
    username: "farah_aziza",
    text: "Mengirim Parfum",
    eventType: "gift",
    giftName: "Parfum",
    giftCoins: 20,
  },
  {
    username: "dewi.lestari",
    text: "Lip tint shade terracotta cocok buat bibir agak gelap gak kak?",
    eventType: "comment",
  },
  {
    username: "andri_wijaya",
    text: "Kalau checkout sekarang dikirimnya hari ini juga?",
    eventType: "comment",
  },
  {
    username: "putri_ayu88",
    text: "Kak ulang dong info gratis ongkirnya minimal berapa?",
    eventType: "comment",
  },
];
