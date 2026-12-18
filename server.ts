import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

interface IncomingCommentPayload {
  id: string;
  username: string;
  text: string;
  eventType: "comment" | "gift" | "join" | "like";
  giftName?: string;
  giftCoins?: number;
  timestamp: string;
}

interface ProductInput {
  name: string;
  sku: string;
  price: number;
  promoPrice: number;
  stock: number;
  highlights: string;
  pinnedInLive: boolean;
}

interface BotConfigInput {
  storeName: string;
  hostName: string;
  tiktokHandle: string;
  personaTone: "ramah" | "energik" | "profesional" | "santai";
  customInstructions: string;
}

interface ReplyRequestBody {
  comment?: {
    username?: string;
    text?: string;
    eventType?: "comment" | "gift" | "join" | "like";
    giftName?: string;
    giftCoins?: number;
  };
  botConfig?: BotConfigInput;
  products?: ProductInput[];
  recentContext?: Array<{ username: string; text: string; reply?: string }>;
}

interface SummaryRequestBody {
  sessionInfo?: {
    title?: string;
    tiktokHandle?: string;
    durationSeconds?: number;
    peakViewers?: number;
    totalLikes?: number;
    totalGifts?: number;
  };
  comments?: Array<{
    username: string;
    text: string;
    eventType: string;
    replyText?: string;
    intent?: string;
    sentiment?: string;
    giftName?: string;
    giftCoins?: number;
  }>;
  products?: ProductInput[];
}

// In-memory SSE subscribers keyed by roomId so external TikTok webhook bridges can stream live comments
const sseClients = new Map<string, Set<express.Response>>();

function broadcastRoomEvent(roomId: string, payload: IncomingCommentPayload): void {
  const clients = sseClients.get(roomId);
  if (!clients) return;
  const serialized = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    res.write(serialized);
  }
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("API_KEY_INVALID") || raw.includes("PERMISSION_DENIED") || raw.includes("403") || raw.includes("401")) {
    return {
      status: 401,
      message: "Kunci API Gemini belum valid atau belum dikonfigurasi. Periksa panel Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message: "Batas kuota Gemini API sementara tercapai. Tunggu beberapa saat sebelum mencoba lagi.",
    };
  }
  return {
    status: 500,
    message: `Gagal memproses permintaan Gemini AI: ${raw}`,
  };
}

async function createServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // SSE endpoint for real-time webhook-driven TikTok Live feeds
  app.get("/api/stream/events", (req, res) => {
    const roomId = typeof req.query.roomId === "string" && req.query.roomId.trim()
      ? req.query.roomId.trim().slice(0, 128)
      : "default";

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    if (!sseClients.has(roomId)) {
      sseClients.set(roomId, new Set());
    }
    sseClients.get(roomId)!.add(res);

    res.write(`event: connected\ndata: ${JSON.stringify({ roomId })}\n\n`);

    const keepAlive = setInterval(() => {
      res.write(": ping\n\n");
    }, 20000);

    req.on("close", () => {
      clearInterval(keepAlive);
      const set = sseClients.get(roomId);
      if (set) {
        set.delete(res);
        if (set.size === 0) {
          sseClients.delete(roomId);
        }
      }
    });
  });

  // Webhook endpoint for TikTok Live bridges (e.g., TikFinity, Live Studio scripts, curl tests)
  app.post("/api/webhook/tiktok", (req, res) => {
    const body = req.body as {
      roomId?: string;
      username?: string;
      text?: string;
      eventType?: "comment" | "gift" | "join" | "like";
      giftName?: string;
      giftCoins?: number;
    };

    const roomId = typeof body?.roomId === "string" && body.roomId.trim()
      ? body.roomId.trim().slice(0, 128)
      : "default";
    const username = typeof body?.username === "string" && body.username.trim()
      ? body.username.trim().slice(0, 60)
      : "penonton_tiktok";
    const text = typeof body?.text === "string" ? body.text.trim().slice(0, 500) : "";
    const eventType = body?.eventType && ["comment", "gift", "join", "like"].includes(body.eventType)
      ? body.eventType
      : "comment";

    if (!text && eventType === "comment") {
      res.status(400).json({ error: "Field 'text' wajib diisi untuk event komentar." });
      return;
    }

    const eventPayload: IncomingCommentPayload = {
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      username,
      text: text || (eventType === "gift" ? `Mengirim ${body.giftName || "Hadiah"}` : "Bergabung ke live"),
      eventType,
      giftName: body.giftName,
      giftCoins: typeof body.giftCoins === "number" ? body.giftCoins : undefined,
      timestamp: new Date().toISOString(),
    };

    broadcastRoomEvent(roomId, eventPayload);
    res.json({ accepted: true, event: eventPayload });
  });

  // Auto-reply endpoint powered by Gemini Interactions API
  app.post("/api/bot/reply", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "GEMINI_API_KEY belum tersedia di lingkungan server. Atur di panel Settings > Secrets.",
      });
      return;
    }

    const body = (req.body || {}) as ReplyRequestBody;
    const commentText = body.comment?.text?.trim() || "";
    const username = body.comment?.username?.trim() || "penonton";
    const eventType = body.comment?.eventType || "comment";

    if (!commentText && eventType === "comment") {
      res.status(400).json({ error: "Komentar tidak boleh kosong." });
      return;
    }

    const config: BotConfigInput = {
      storeName: body.botConfig?.storeName || "Toko Live",
      hostName: body.botConfig?.hostName || "Host",
      tiktokHandle: body.botConfig?.tiktokHandle || "@tokolive",
      personaTone: body.botConfig?.personaTone || "ramah",
      customInstructions: body.botConfig?.customInstructions || "",
    };

    const toneGuides: Record<BotConfigInput["personaTone"], string> = {
      ramah: "Ramah, hangat, sopan pakai sapaan 'Kak', natural seperti host TikTok Indonesia yang membantu.",
      energik: "Antusias, semangat live flash sale, ringkas dan persuasif, tetap natural tanpa berlebihan.",
      profesional: "Jelas, informatif, terstruktur, meyakinkan, dan fokus pada detail produk serta solusi.",
      santai: "Santai, akrab, gaya obrolan kasual TikTok Indonesia yang sopan dan cepat nyambung.",
    };

    const products = Array.isArray(body.products) ? body.products.slice(0, 20) : [];
    const catalogContext = products.length > 0
      ? products
          .map((p, idx) => {
            const activeTag = p.pinnedInLive ? " [SEDANG DISEMATKAN DI ETALASE]" : "";
            const priceText = p.promoPrice > 0 && p.promoPrice < p.price
              ? `Harga normal ${formatRupiah(p.price)}, Harga Live Promo ${formatRupiah(p.promoPrice)}`
              : `Harga ${formatRupiah(p.price)}`;
            return `${idx + 1}. ${p.name} (SKU: ${p.sku})${activeTag} | ${priceText} | Stok: ${p.stock} | Keunggulan: ${p.highlights}`;
          })
          .join("\n")
      : "Belum ada produk di etalase.";

    const recentHistory = Array.isArray(body.recentContext) && body.recentContext.length > 0
      ? body.recentContext
          .slice(-5)
          .map((item) => `- @${item.username}: "${item.text}"${item.reply ? ` -> Bot: "${item.reply}"` : ""}`)
          .join("\n")
      : "Belum ada konteks sebelumnya.";

    const systemInstruction = `Kamu adalah asisten bot pintar untuk siaran TikTok Live milik "${config.storeName}" (${config.tiktokHandle}) dengan host bernama ${config.hostName}.
Tugasmu: Membaca komentar/interaksi penonton secara langsung, menentukan apakah komentar perlu dibalas, mengklasifikasikan maksud & sentimennya, dan menulis balasan singkat siap tampil di live chat TikTok (maksimal 2 kalimat, maksimal 200 karakter, Bahasa Indonesia alami).

Gaya bahasa: ${toneGuides[config.personaTone]}
Instruksi tambahan dari host: ${config.customInstructions || "Tidak ada."}

Daftar Produk Etalase:
${catalogContext}

Aturan Penting:
1. Jika penonton menanyakan harga, stok, varian, atau keunggulan produk yang ada di etalase, jawab akurat sesuai data etalase dan sebutkan nomor/nama produk agar penonton mudah klik keranjang kuning.
2. Jika komentar berupa spam tidak bermakna, ajakan judi/tautan aneh, atau karakter acak tanpa konteks, set shouldReply = false dan tulis alasan singkat di skipReason.
3. Jika eventType adalah "gift", berikan ucapan terima kasih tulus dengan menyebut username dan nama gift-nya.
4. Jangan mengarang diskon atau stok jika tidak tercantum di etalase atau instruksi host. Arahkan ke keranjang kuning jika relevan.
5. Jangan pernah menyebut dirimu sebagai AI atau model bahasa.`;

    const promptInput = `Interaksi masuk:
- Username: @${username}
- Tipe event: ${eventType}${body.comment?.giftName ? ` (Gift: ${body.comment.giftName}, ${body.comment.giftCoins ?? 0} koin)` : ""}
- Isi pesan: "${commentText}"

Konteks obrolan terakhir:
${recentHistory}`;

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-3.5-flash-lite",
        system_instruction: systemInstruction,
        input: promptInput,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              shouldReply: {
                type: "boolean",
                description: "True jika layak dibalas, false jika spam atau tidak perlu dibalas.",
              },
              replyText: {
                type: "string",
                description: "Teks balasan singkat dalam Bahasa Indonesia alami untuk live chat TikTok.",
              },
              intent: {
                type: "string",
                enum: ["harga", "stok", "pengiriman", "promo", "pujian", "keluhan", "sapaan", "gift", "lainnya"],
              },
              sentiment: {
                type: "string",
                enum: ["positif", "netral", "negatif"],
              },
              matchedProduct: {
                type: "string",
                description: "Nama produk yang dibahas jika relevan, atau string kosong.",
              },
              priority: {
                type: "string",
                enum: ["tinggi", "normal", "rendah"],
              },
              skipReason: {
                type: "string",
                description: "Alasan jika shouldReply bernilai false, atau string kosong.",
              },
            },
            required: ["shouldReply", "replyText", "intent", "sentiment", "matchedProduct", "priority", "skipReason"],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Model tidak mengembalikan respons JSON." });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Viewer Interaction Summary endpoint powered by Gemini Interactions API
  app.post("/api/bot/summary", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "GEMINI_API_KEY belum tersedia di lingkungan server. Atur di panel Settings > Secrets.",
      });
      return;
    }

    const body = (req.body || {}) as SummaryRequestBody;
    const comments = Array.isArray(body.comments) ? body.comments.slice(-150) : [];

    if (comments.length === 0) {
      res.status(400).json({ error: "Belum ada interaksi penonton untuk diringkas." });
      return;
    }

    const products = Array.isArray(body.products) ? body.products : [];
    const session = body.sessionInfo || {};

    const transcript = comments
      .map((c, i) => {
        const meta = [c.eventType, c.intent, c.sentiment].filter(Boolean).join("/");
        const giftPart = c.giftName ? ` [Gift: ${c.giftName} (${c.giftCoins ?? 0} koin)]` : "";
        const replyPart = c.replyText ? ` | Dibalas bot: "${c.replyText}"` : "";
        return `${i + 1}. @${c.username} (${meta})${giftPart}: "${c.text}"${replyPart}`;
      })
      .join("\n");

    const productNames = products.map((p) => `${p.name} (stok ${p.stock})`).join(", ") || "Tidak ada daftar produk";

    const systemInstruction = `Kamu adalah analis performa siaran TikTok Live Commerce berbahasa Indonesia.
Analisislah log komentar, pertanyaan, gift, dan balasan bot dari sesi live ini untuk menghasilkan ringkasan interaksi penonton yang tajam, akurat berdasarkan data log, dan langsung dapat ditindaklanjuti oleh host atau pemilik toko.`;

    const promptInput = `Data Sesi Live:
- Judul Sesi: ${session.title || "Sesi Live TikTok"}
- Akun: ${session.tiktokHandle || "@tokolive"}
- Durasi: ${Math.round((session.durationSeconds || 0) / 60)} menit
- Penonton Puncak: ${session.peakViewers ?? 0}
- Total Likes: ${session.totalLikes ?? 0}
- Total Gift: ${session.totalGifts ?? 0}
- Katalog Produk: ${productNames}

Log Interaksi Penonton (${comments.length} entri):
${transcript}`;

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-3.5-flash-lite",
        system_instruction: systemInstruction,
        input: promptInput,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              ringkasanUtama: {
                type: "string",
                description: "Ringkasan eksekutif 2-4 kalimat mengenai dinamika penonton dan peluang penjualan selama sesi live.",
              },
              sentimen: {
                type: "object",
                properties: {
                  positifPersen: { type: "integer" },
                  netralPersen: { type: "integer" },
                  negatifPersen: { type: "integer" },
                  catatanSentimen: { type: "string" },
                },
                required: ["positifPersen", "netralPersen", "negatifPersen", "catatanSentimen"],
              },
              topPertanyaan: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    topik: { type: "string" },
                    jumlahSebutan: { type: "integer" },
                    contohKomentar: { type: "string" },
                    saranJawaban: { type: "string" },
                  },
                  required: ["topik", "jumlahSebutan", "contohKomentar", "saranJawaban"],
                },
              },
              produkPalingDiminati: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    namaProduk: { type: "string" },
                    jumlahMinat: { type: "integer" },
                    alasanKetertarikan: { type: "string" },
                  },
                  required: ["namaProduk", "jumlahMinat", "alasanKetertarikan"],
                },
              },
              penontonAktif: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    username: { type: "string" },
                    peran: { type: "string" },
                    catatan: { type: "string" },
                  },
                  required: ["username", "peran", "catatan"],
                },
              },
              rekomendasiAksi: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    judul: { type: "string" },
                    langkah: { type: "string" },
                    prioritas: { type: "string", enum: ["tinggi", "sedang"] },
                  },
                  required: ["judul", "langkah", "prioritas"],
                },
              },
            },
            required: [
              "ringkasanUtama",
              "sentimen",
              "topPertanyaan",
              "produkPalingDiminati",
              "penontonAktif",
              "rekomendasiAksi",
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Model tidak mengembalikan ringkasan." });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  const distDir = path.resolve(__dirname, "dist");
  const isProd = process.env.NODE_ENV === "production" && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BalasLive server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
