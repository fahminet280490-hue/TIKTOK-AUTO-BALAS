import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Gift,
  Heart,
  Link2,
  Loader2,
  MessageSquare,
  Pin,
  Play,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Square,
  Unplug,
  Users,
  Video,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  BotWorkspaceConfig,
  LiveCommentItem,
  LiveEventType,
  ProductItem,
} from "../types";

interface LiveStudioViewProps {
  config: BotWorkspaceConfig;
  products: ProductItem[];
  comments: LiveCommentItem[];
  isSimulating: boolean;
  simSpeed: "lambat" | "normal" | "ramai";
  sseConnected: boolean;
  tiktokConnected: boolean;
  tiktokConnecting: boolean;
  tiktokError: string | null;
  tiktokStatusNote: string | null;
  peakViewers: number;
  totalLikes: number;
  totalGifts: number;
  elapsedSeconds: number;
  voiceEnabled: boolean;
  onConnectHost: (handle: string) => void;
  onDisconnectHost: () => void;
  onToggleSimulation: () => void;
  onChangeSimSpeed: (speed: "lambat" | "normal" | "ramai") => void;
  onTriggerSingleSimEvent: () => void;
  onToggleAutoReply: () => void;
  onToggleVoice: () => void;
  onSendManualEvent: (payload: {
    username: string;
    text: string;
    eventType: LiveEventType;
    giftName?: string;
    giftCoins?: number;
  }) => void;
  onRetryBotReply: (commentId: string) => void;
  onReplyAllPending: () => void;
  onSaveManualReply: (commentId: string, replyText: string) => void;
  onTogglePinProduct: (productId: string) => void;
  onOpenSummary: () => void;
}

function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "--:--:--";
  }
}

export function LiveStudioView({
  config,
  products,
  comments,
  isSimulating,
  simSpeed,
  sseConnected,
  tiktokConnected,
  tiktokConnecting,
  tiktokError,
  tiktokStatusNote,
  peakViewers,
  totalLikes,
  totalGifts,
  elapsedSeconds,
  voiceEnabled,
  onConnectHost,
  onDisconnectHost,
  onToggleSimulation,
  onChangeSimSpeed,
  onTriggerSingleSimEvent,
  onToggleAutoReply,
  onToggleVoice,
  onSendManualEvent,
  onRetryBotReply,
  onReplyAllPending,
  onSaveManualReply,
  onTogglePinProduct,
  onOpenSummary,
}: LiveStudioViewProps) {
  const [filterStatus, setFilterStatus] = useState<"semua" | "replied" | "pending" | "skipped">("semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [hostHandleInput, setHostHandleInput] = useState(config.tiktokHandle);
  const [manualUser, setManualUser] = useState("sari_puspita");
  const [manualType, setManualType] = useState<LiveEventType>("comment");
  const [manualText, setManualText] = useState("");
  const [manualGiftName, setManualGiftName] = useState("Mawar");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [studioImgFailed, setStudioImgFailed] = useState(false);

  useEffect(() => {
    setHostHandleInput(config.tiktokHandle);
  }, [config.tiktokHandle]);

  const pinnedProduct = useMemo(
    () => products.find((p) => p.pinnedInLive) || products[0],
    [products]
  );

  const repliedCount = useMemo(
    () => comments.filter((c) => c.status === "replied").length,
    [comments]
  );

  const pendingCount = useMemo(
    () => comments.filter((c) => c.status === "pending").length,
    [comments]
  );

  const replyRate = comments.length > 0 ? Math.round((repliedCount / comments.length) * 100) : 0;

  const filteredComments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return comments.filter((item) => {
      if (filterStatus === "replied" && item.status !== "replied") return false;
      if (filterStatus === "pending" && item.status !== "pending" && item.status !== "processing") return false;
      if (filterStatus === "skipped" && item.status !== "skipped" && item.status !== "error") return false;
      if (!q) return true;
      return (
        item.username.toLowerCase().includes(q) ||
        item.text.toLowerCase().includes(q) ||
        (item.replyText && item.replyText.toLowerCase().includes(q))
      );
    });
  }, [comments, filterStatus, searchQuery]);

  const handleCopyReply = (id: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
  };

  const handleSubmitManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualType === "comment" && !manualText.trim()) return;
    onSendManualEvent({
      username: manualUser.trim() || "penonton_live",
      text:
        manualType === "gift"
          ? `Mengirim ${manualGiftName}`
          : manualText.trim(),
      eventType: manualType,
      giftName: manualType === "gift" ? manualGiftName : undefined,
      giftCoins: manualType === "gift" ? 10 : undefined,
    });
    if (manualType === "comment") {
      setManualText("");
    }
  };

  return (
    <div className="space-y-6">
      {/* 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Penonton Puncak</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {peakViewers.toLocaleString("id-ID")}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {formatDuration(elapsedSeconds)}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Komentar Masuk</span>
            <MessageSquare className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {comments.length}
            </span>
            <span className="text-xs text-slate-500">
              {sseConnected ? "Webhook aktif" : "Studio siap"}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Dibalas Otomatis</span>
            <Sparkles className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {repliedCount}
            </span>
            <span className="text-xs font-medium text-emerald-700 font-mono tabular-nums">
              {replyRate}% terbalas
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Likes &amp; Gift</span>
            <Heart className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {totalLikes.toLocaleString("id-ID")}
            </span>
            <span className="text-xs text-slate-600 font-mono tabular-nums">
              {totalGifts} gift
            </span>
          </div>
        </div>
      </div>

      {/* Main 2-column Live Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Broadcast Monitor & Controls */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Monitor Preview Frame */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="relative aspect-[4/3] bg-slate-900">
              {!studioImgFailed ? (
                <img
                  src="/src/assets/images/live_host_studio_1797597761521.jpg"
                  alt={`Preview studio siaran ${config.hostName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setStudioImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 text-slate-200 p-6 text-center">
                  <Video className="w-10 h-10 mb-2 text-slate-400" />
                  <p className="text-sm font-medium">{config.storeName}</p>
                  <p className="text-xs text-slate-400 mt-1">{config.tiktokHandle}</p>
                </div>
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />

              {/* Top Overlay Metadata */}
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 bg-slate-950/70 backdrop-blur-sm text-white px-2.5 py-1.5 rounded-lg text-xs font-medium">
                  {(isSimulating || tiktokConnected) && (
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
                  )}
                  <span className="truncate">{config.tiktokHandle}</span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {tiktokConnected
                      ? "TERHUBUNG LIVE"
                      : isSimulating
                        ? "SIMULASI AKTIF"
                        : "STANDBY"}
                  </span>
                </div>
                <span className="bg-slate-950/70 backdrop-blur-sm text-slate-100 px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums">
                  {formatDuration(elapsedSeconds)}
                </span>
              </div>

              {/* Bottom Pinned Product Overlay */}
              {pinnedProduct && (
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <p className="text-xs text-slate-300">
                    Disematkan di Etalase · Stok {pinnedProduct.stock}
                  </p>
                  <div className="mt-0.5 flex items-baseline justify-between gap-3">
                    <p className="text-sm font-semibold truncate">{pinnedProduct.name}</p>
                    <p className="text-sm font-mono tabular-nums font-semibold text-rose-300 shrink-0">
                      {formatRupiah(
                        pinnedProduct.promoPrice > 0
                          ? pinnedProduct.promoPrice
                          : pinnedProduct.price
                      )}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Control Deck */}
            <div className="p-4 space-y-4">
              {/* Direct TikTok Host Connection */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (tiktokConnected) {
                    onDisconnectHost();
                  } else {
                    onConnectHost(hostHandleInput);
                  }
                }}
                className="space-y-2.5 pb-4 border-b border-slate-100"
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-900">
                    Sambungkan Akun Host TikTok Live
                  </label>
                  <span className="text-xs text-slate-500">
                    Bot otomatis aktif saat live
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={hostHandleInput}
                    disabled={tiktokConnected || tiktokConnecting}
                    onChange={(e) => setHostHandleInput(e.target.value)}
                    placeholder="@username_host_tiktok"
                    className="flex-1 min-w-0 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 disabled:opacity-60"
                  />
                  {tiktokConnected ? (
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Unplug className="w-3.5 h-3.5" />
                      <span>Putuskan</span>
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={tiktokConnecting || !hostHandleInput.trim()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      {tiktokConnecting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5" />
                      )}
                      <span>{tiktokConnecting ? "Menghubungkan..." : "Hubungkan & Live"}</span>
                    </button>
                  )}
                </div>

                {tiktokStatusNote && !tiktokError && (
                  <p className="text-xs text-emerald-700">{tiktokStatusNote}</p>
                )}

                {tiktokError && (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
                    <p className="text-xs text-amber-900 leading-relaxed">{tiktokError}</p>
                    {!isSimulating && (
                      <button
                        type="button"
                        onClick={onToggleSimulation}
                        className="text-xs font-medium text-rose-700 hover:text-rose-900 underline underline-offset-2"
                      >
                        Jalankan Mode Simulasi Live sekarang
                      </button>
                    )}
                  </div>
                )}
              </form>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">Balas Komentar Otomatis</p>
                  <p className="text-xs text-slate-500">
                    Gaya {config.personaTone} · Jeda {(config.replyDelayMs / 1000).toFixed(1)} dtk
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onToggleVoice}
                    title={voiceEnabled ? "Matikan suara balasan AI" : "Bacakan balasan AI dengan suara"}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      voiceEnabled
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {voiceEnabled ? (
                      <Volume2 className="w-3.5 h-3.5" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                    <span>Suara AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleAutoReply}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      config.autoReplyEnabled
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                        : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    {config.autoReplyEnabled ? "Aktif" : "Dijeda"}
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700">
                    Simulasi Penonton Live
                  </span>
                  <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                    {(["lambat", "normal", "ramai"] as const).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => onChangeSimSpeed(spd)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                          simSpeed === spd
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {spd}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleSimulation}
                    className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      isSimulating
                        ? "bg-slate-900 text-white hover:bg-slate-800"
                        : "bg-rose-600 text-white hover:bg-rose-700"
                    }`}
                  >
                    {isSimulating ? (
                      <>
                        <Square className="w-4 h-4" />
                        <span>Hentikan Simulasi</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        <span>Mulai Simulasi Live</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onTriggerSingleSimEvent}
                    className="px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    +1 Penonton
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Manual Comment / Gift Injector */}
          <form
            onSubmit={handleSubmitManual}
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Uji Komentar Penonton Langsung
              </h3>
              <span className="text-xs text-slate-500">Respons AI Instan</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Username</label>
                <input
                  type="text"
                  value={manualUser}
                  onChange={(e) => setManualUser(e.target.value)}
                  placeholder="username_tiktok"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Tipe Interaksi</label>
                <select
                  value={manualType}
                  onChange={(e) => setManualType(e.target.value as LiveEventType)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                >
                  <option value="comment">Komentar</option>
                  <option value="gift">Kirim Gift</option>
                </select>
              </div>
            </div>

            {manualType === "comment" ? (
              <div>
                <label className="block text-xs text-slate-600 mb-1">Pesan Komentar</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder="Contoh: Kak serumnya ready dan bisa COD?"
                    className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                  <button
                    type="submit"
                    disabled={!manualText.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span>Kirim</span>
                  </button>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {[
                    "Kak etalase 1 harganya berapa?",
                    "Bisa COD ke luar Jawa gak?",
                    "Aman buat kulit sensitif?",
                    "Stok paket bundling masih ada?",
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() =>
                        onSendManualEvent({
                          username: manualUser.trim() || "penonton_live",
                          text: sample,
                          eventType: "comment",
                        })
                      }
                      className="px-2.5 py-1 text-xs text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-xs text-slate-600 mb-1">Nama Gift</label>
                  <select
                    value={manualGiftName}
                    onChange={(e) => setManualGiftName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  >
                    <option value="Mawar">Mawar (1 Koin)</option>
                    <option value="Kopi">Kopi (10 Koin)</option>
                    <option value="Parfum">Parfum (20 Koin)</option>
                    <option value="Topi TikTok">Topi TikTok (99 Koin)</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Gift className="w-4 h-4" />
                  <span>Kirim Gift</span>
                </button>
              </div>
            )}
          </form>

          {/* Quick Etalase Pin Selector */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Etalase Aktif Live</h3>
              <span className="text-xs text-slate-500">{products.length} produk</span>
            </div>
            <div className="divide-y divide-slate-100">
              {products.slice(0, 4).map((prod) => (
                <div
                  key={prod.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{prod.name}</p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {formatRupiah(prod.promoPrice > 0 ? prod.promoPrice : prod.price)} · Stok{" "}
                      {prod.stock}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTogglePinProduct(prod.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      prod.pinnedInLive
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                    <span>{prod.pinnedInLive ? "Disematkan" : "Sematkan"}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Live Comments & Auto-Reply Stream */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[640px] max-h-[820px]">
          <div className="p-4 border-b border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Aliran Komentar &amp; Balasan Bot
                </h2>
                <p className="text-xs text-slate-500">
                  Komentar penonton dievaluasi langsung dan dibalas sesuai data etalase
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {pendingCount > 0 && (
                  <button
                    type="button"
                    onClick={onReplyAllPending}
                    className="px-3.5 py-2 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Balas {pendingCount} Menunggu dengan AI
                  </button>
                )}
                {comments.length > 0 && (
                  <button
                    type="button"
                    onClick={onOpenSummary}
                    className="px-3.5 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Buat Ringkasan Interaksi
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                {(
                  [
                    { key: "semua", label: "Semua" },
                    { key: "replied", label: "Dibalas" },
                    { key: "pending", label: "Menunggu" },
                    { key: "skipped", label: "Dilewati" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterStatus(tab.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      filterStatus === tab.key
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari komentar atau user..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
            </div>
          </div>

          {/* Feed Body */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredComments.length === 0 ? (
              <div className="h-full min-h-[360px] flex flex-col items-center justify-center p-8 text-center">
                <MessageSquare className="w-9 h-9 text-slate-300 mb-3" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {comments.length === 0
                    ? "Belum ada komentar live masuk"
                    : "Tidak ada komentar yang cocok dengan filter"}
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mt-1 leading-relaxed">
                  {comments.length === 0
                    ? "Klik Mulai Simulasi Live atau ketik komentar uji coba di panel kiri untuk melihat bot membalas secara otomatis."
                    : "Coba ubah kata kunci pencarian atau pilih tab filter Semua."}
                </p>
                {comments.length === 0 && (
                  <button
                    type="button"
                    onClick={onToggleSimulation}
                    className="mt-4 px-4 py-2 text-xs font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700 transition-colors whitespace-nowrap"
                  >
                    Mulai Simulasi Live
                  </button>
                )}
              </div>
            ) : (
              filteredComments.map((item) => (
                <div key={item.id} className="p-4 space-y-2.5 hover:bg-slate-50/60 transition-colors">
                  {/* Unboxed Metadata Header */}
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-slate-900 truncate">
                        @{item.username}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.eventType === "gift" ? "Gift" : "Komentar"}</span>
                      {item.intent && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{item.intent}</span>
                        </>
                      )}
                      {item.sentiment && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              item.sentiment === "positif"
                                ? "text-emerald-700"
                                : item.sentiment === "negatif"
                                  ? "text-rose-700"
                                  : "text-slate-600"
                            }
                          >
                            Sentimen {item.sentiment}
                          </span>
                        </>
                      )}
                    </div>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatTime(item.timestamp)}
                    </span>
                  </div>

                  {/* Viewer Message */}
                  <p className="text-sm text-slate-900 leading-relaxed">
                    {item.eventType === "gift" && (
                      <span className="font-medium text-amber-700 mr-1.5">
                        [Mengirim {item.giftName || "Gift"}]
                      </span>
                    )}
                    {item.text}
                  </p>

                  {/* Bot Reply Status Area */}
                  {item.status === "processing" && (
                    <div className="text-xs text-slate-500 bg-slate-100 rounded-lg px-3 py-2">
                      Menyusun balasan otomatis sesuai etalase...
                    </div>
                  )}

                  {item.status === "pending" && (
                    <div className="flex items-center justify-between gap-3 bg-slate-100 rounded-lg px-3 py-2">
                      <span className="text-xs text-slate-600">
                        Menunggu balasan (otomatis dijeda)
                      </span>
                      <button
                        type="button"
                        onClick={() => onRetryBotReply(item.id)}
                        className="text-xs font-medium text-rose-700 hover:text-rose-800 whitespace-nowrap"
                      >
                        Balas dengan AI
                      </button>
                    </div>
                  )}

                  {item.status === "skipped" && (
                    <div className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-200/70 rounded-lg px-3 py-2">
                      <span className="text-xs text-amber-900">
                        Dilewati bot: {item.skipReason || "Komentar terdeteksi spam / tidak relevan"}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRetryBotReply(item.id)}
                        className="text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
                      >
                        Paksa Balas
                      </button>
                    </div>
                  )}

                  {item.status === "error" && (
                    <div className="flex items-center justify-between gap-3 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                      <span className="text-xs text-rose-800">
                        {item.errorMessage || "Gagal memproses balasan AI."}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRetryBotReply(item.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:text-rose-900 whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Coba Lagi</span>
                      </button>
                    </div>
                  )}

                  {item.status === "replied" && item.replyText && (
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          Balasan Bot{item.matchedProduct ? ` · Produk: ${item.matchedProduct}` : ""}
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item.id);
                              setEditDraft(item.replyText || "");
                            }}
                            className="hover:text-slate-900 transition-colors"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyReply(item.id, item.replyText || "")}
                            className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="text-emerald-700">Tersalin</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Salin</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {editingId === item.id ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (editDraft.trim()) {
                                onSaveManualReply(item.id, editDraft.trim());
                              }
                              setEditingId(null);
                            }}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md"
                          >
                            Simpan
                          </button>
                        </div>
                      ) : (
                        <p className="text-sm text-slate-800 leading-relaxed">{item.replyText}</p>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
