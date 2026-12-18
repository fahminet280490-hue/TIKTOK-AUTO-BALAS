import React, { useEffect, useState } from "react";
import { Check, Copy, Save } from "lucide-react";
import type { BotWorkspaceConfig, PersonaTone } from "../types";

interface BotSettingsViewProps {
  config: BotWorkspaceConfig;
  roomId: string;
  sseConnected: boolean;
  onSaveConfig: (nextConfig: BotWorkspaceConfig) => Promise<void>;
}

const TONE_OPTIONS: Array<{
  value: PersonaTone;
  label: string;
  example: string;
}> = [
  {
    value: "ramah",
    label: "Ramah & Hangat",
    example: "Halo Kak, untuk Serum Vit C etalase 1 lagi promo Rp89.000 aja nih, stok aman!",
  },
  {
    value: "energik",
    label: "Energik Flash Sale",
    example: "Gaspol Kak! Etalase 1 lagi harga live Rp89.000, yuk langsung check out sebelum kehabisan!",
  },
  {
    value: "profesional",
    label: "Profesional & Informatif",
    example: "Selamat bergabung Kak. Etalase 1 tersedia di harga Rp89.000 dan sudah terdaftar BPOM.",
  },
  {
    value: "santai",
    label: "Santai & Akrab",
    example: "Masih aman Kak stoknya! Klik keranjang kuning nomor 1 ya, lagi turun ke Rp89.000.",
  },
];

export function BotSettingsView({
  config,
  roomId,
  sseConnected,
  onSaveConfig,
}: BotSettingsViewProps) {
  const [draft, setDraft] = useState<BotWorkspaceConfig>(config);

  useEffect(() => {
    setDraft(config);
  }, [config]);
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const originUrl =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const curlSnippet = `curl -X POST ${originUrl}/api/webhook/tiktok \\
  -H "Content-Type: application/json" \\
  -d '{"roomId":"${roomId}","username":"penonton_asli","eventType":"comment","text":"Kak etalase 1 ready?"}'`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.storeName.trim() || !draft.hostName.trim() || !draft.tiktokHandle.trim()) {
      setErrorMsg("Nama toko, nama host, dan username TikTok wajib diisi.");
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSaveConfig({
        ...draft,
        storeName: draft.storeName.trim().slice(0, 80),
        hostName: draft.hostName.trim().slice(0, 80),
        tiktokHandle: draft.tiktokHandle.trim().slice(0, 60),
        customInstructions: draft.customInstructions.slice(0, 1000),
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan pengaturan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyCurl = () => {
    void navigator.clipboard.writeText(curlSnippet);
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div className="border-b border-slate-100 pb-4 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Persona &amp; Aturan Balas Otomatis
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Atur identitas toko, gaya bicara asisten, dan instruksi promo yang harus dipatuhi bot.
            </p>
          </div>
          {savedNotice && (
            <span className="text-xs font-medium text-emerald-700">Pengaturan tersimpan</span>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nama Toko / Brand
            </label>
            <input
              type="text"
              maxLength={80}
              required
              value={draft.storeName}
              onChange={(e) => setDraft({ ...draft, storeName: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Host</label>
            <input
              type="text"
              maxLength={80}
              required
              value={draft.hostName}
              onChange={(e) => setDraft({ ...draft, hostName: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Akun TikTok Live
            </label>
            <input
              type="text"
              maxLength={60}
              required
              value={draft.tiktokHandle}
              onChange={(e) => setDraft({ ...draft, tiktokHandle: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        {/* Persona Tone Grid */}
        <div className="space-y-2.5">
          <label className="block text-xs font-medium text-slate-700">
            Gaya Bahasa Balasan Bot
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TONE_OPTIONS.map((opt) => {
              const active = draft.personaTone === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDraft({ ...draft, personaTone: opt.value })}
                  className={`text-left p-3.5 rounded-xl border transition-colors ${
                    active
                      ? "bg-rose-50/50 border-rose-500"
                      : "bg-slate-50/50 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900">{opt.label}</div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">"{opt.example}"</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Reply Delay */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Jeda Balas Otomatis
            </label>
            <select
              value={draft.replyDelayMs}
              onChange={(e) =>
                setDraft({ ...draft, replyDelayMs: Number(e.target.value) })
              }
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            >
              <option value={500}>0.5 detik (Instan)</option>
              <option value={1200}>1.2 detik (Natural)</option>
              <option value={2500}>2.5 detik (Sedang)</option>
              <option value={4000}>4.0 detik (Santai)</option>
            </select>
          </div>
          <div className="pt-4">
            <label className="inline-flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.autoReplyEnabled}
                onChange={(e) =>
                  setDraft({ ...draft, autoReplyEnabled: e.target.checked })
                }
                className="w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              <span>Aktifkan balasan otomatis saat komentar masuk</span>
            </label>
          </div>
        </div>

        {/* Custom Instructions */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Instruksi Khusus, Aturan Ongkir &amp; Info Promo ({draft.customInstructions.length}
            /1000)
          </label>
          <textarea
            rows={4}
            maxLength={1000}
            value={draft.customInstructions}
            onChange={(e) =>
              setDraft({ ...draft, customInstructions: e.target.value })
            }
            placeholder="Contoh: Gratis ongkir minimal Rp99.000, pengiriman dari Jakarta Barat setiap jam 17.00, tersedia COD..."
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900 leading-relaxed"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? "Menyimpan..." : "Simpan Pengaturan"}</span>
          </button>
        </div>
      </form>

      {/* External TikTok Live Webhook Bridge */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900">
            Koneksi Webhook TikTok Live Eksternal
          </h3>
          <span className="text-xs font-mono text-slate-600">
            {sseConnected ? "Stream SSE Terhubung" : "Menunggu Koneksi"} · Room: {roomId}
          </span>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          Jika Anda menggunakan bridge pihak ketiga seperti TikFinity, StreamElements, atau skrip TikTok Live Connector lokal, arahkan webhook komentar ke endpoint berikut agar otomatis masuk dan dibalas oleh bot:
        </p>

        <div className="relative bg-slate-950 text-slate-100 rounded-lg p-4 font-mono text-xs overflow-x-auto">
          <button
            type="button"
            onClick={handleCopyCurl}
            className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-xs"
          >
            {copiedCurl ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Disalin</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Salin cURL</span>
              </>
            )}
          </button>
          <pre className="pr-20 whitespace-pre-wrap break-all">{curlSnippet}</pre>
        </div>
      </div>
    </div>
  );
}
