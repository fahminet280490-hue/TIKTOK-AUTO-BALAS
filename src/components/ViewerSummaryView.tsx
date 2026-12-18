import React, { useState } from "react";
import {
  BookmarkCheck,
  Check,
  Copy,
  FileText,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type {
  LiveCommentItem,
  SavedSessionRecord,
  ViewerSummaryData,
} from "../types";

interface ViewerSummaryViewProps {
  comments: LiveCommentItem[];
  summary: ViewerSummaryData | null;
  isGenerating: boolean;
  summaryError: string | null;
  savedSessions: SavedSessionRecord[];
  isSignedIn: boolean;
  isSavingSession: boolean;
  onGenerateSummary: () => void;
  onSaveSession: (title: string) => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<void>;
  onSignIn: () => Promise<void>;
}

export function ViewerSummaryView({
  comments,
  summary,
  isGenerating,
  summaryError,
  savedSessions,
  isSignedIn,
  isSavingSession,
  onGenerateSummary,
  onSaveSession,
  onDeleteSession,
  onSignIn,
}: ViewerSummaryViewProps) {
  const [sessionTitle, setSessionTitle] = useState(
    `Sesi Live ${new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
    })}`
  );
  const [copiedReport, setCopiedReport] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  const handleCopyReport = () => {
    if (!summary) return;
    const lines = [
      `RINGKASAN INTERAKSI TIKTOK LIVE — ${sessionTitle}`,
      "",
      `Ringkasan Utama:`,
      summary.ringkasanUtama,
      "",
      `Sentimen Penonton: Positif ${summary.sentimen.positifPersen}% · Netral ${summary.sentimen.netralPersen}% · Negatif ${summary.sentimen.negatifPersen}%`,
      summary.sentimen.catatanSentimen,
      "",
      `Pertanyaan Paling Sering Muncul:`,
      ...summary.topPertanyaan.map(
        (q, i) => `${i + 1}. ${q.topik} (${q.jumlahSebutan}x) — Contoh: "${q.contohKomentar}"`
      ),
      "",
      `Rekomendasi Aksi Host:`,
      ...summary.rekomendasiAksi.map((r, i) => `${i + 1}. [${r.prioritas}] ${r.judul}: ${r.langkah}`),
    ];
    void navigator.clipboard.writeText(lines.join("\n"));
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2000);
  };

  const handleSaveClick = async () => {
    setSaveFeedback(null);
    if (!isSignedIn) {
      await onSignIn();
      return;
    }
    await onSaveSession(sessionTitle.trim() || "Sesi Live TikTok");
    setSaveFeedback("Ringkasan sesi tersimpan ke riwayat.");
    setTimeout(() => setSaveFeedback(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Ringkasan Interaksi Penonton
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Analisis otomatis sentimen penonton, pertanyaan terbanyak, minat produk, dan saran aksi untuk host dari {comments.length} interaksi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isGenerating || comments.length === 0}
            onClick={onGenerateSummary}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700 disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            <span>{summary ? "Perbarui Ringkasan" : "Buat Ringkasan Interaksi"}</span>
          </button>

          {summary && (
            <button
              type="button"
              onClick={handleCopyReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              {copiedReport ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Salin Laporan</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {summaryError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800">
          {summaryError}
        </div>
      )}

      {/* Save Session Bar when summary exists */}
      {summary && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2.5">
            <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Judul Sesi:
            </label>
            <input
              type="text"
              maxLength={140}
              value={sessionTitle}
              onChange={(e) => setSessionTitle(e.target.value)}
              className="flex-1 max-w-md px-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
            {saveFeedback && (
              <span className="text-xs font-medium text-emerald-700">{saveFeedback}</span>
            )}
          </div>
          <button
            type="button"
            disabled={isSavingSession}
            onClick={() => void handleSaveClick()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <BookmarkCheck className="w-4 h-4" />
            <span>
              {isSavingSession
                ? "Menyimpan..."
                : isSignedIn
                  ? "Simpan ke Riwayat"
                  : "Masuk Google & Simpan"}
            </span>
          </button>
        </div>
      )}

      {/* Empty or Loading State */}
      {!summary && !isGenerating && (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <FileText className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-semibold text-slate-900">
            {comments.length === 0
              ? "Belum ada data interaksi live untuk dianalisis"
              : "Siap menyusun ringkasan interaksi penonton"}
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {comments.length === 0
              ? "Jalankan simulasi atau kirim komentar di Studio Live terlebih dahulu agar bot dapat merangkum pola pertanyaan dan sentimen penonton."
              : `Terdapat ${comments.length} komentar & gift tercatat di sesi ini. Klik tombol Buat Ringkasan Interaksi di atas.`}
          </p>
        </div>
      )}

      {isGenerating && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
          <div className="h-5 w-1/3 bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-5/6 bg-slate-100 rounded animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="h-28 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-28 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        </div>
      )}

      {/* Populated Summary Report */}
      {summary && !isGenerating && (
        <div className="space-y-6">
          {/* Executive Summary + Sentiment Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Ringkasan Utama Sesi</h3>
              <p className="text-sm text-slate-700 leading-relaxed">{summary.ringkasanUtama}</p>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Distribusi Sentimen</h3>
              <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
                <div
                  className="bg-emerald-600 h-full"
                  style={{ width: `${summary.sentimen.positifPersen}%` }}
                />
                <div
                  className="bg-slate-400 h-full"
                  style={{ width: `${summary.sentimen.netralPersen}%` }}
                />
                <div
                  className="bg-rose-600 h-full"
                  style={{ width: `${summary.sentimen.negatifPersen}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-700">
                <span>Positif {summary.sentimen.positifPersen}%</span>
                <span>Netral {summary.sentimen.netralPersen}%</span>
                <span>Negatif {summary.sentimen.negatifPersen}%</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {summary.sentimen.catatanSentimen}
              </p>
            </div>
          </div>

          {/* Top Viewer Questions Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Pertanyaan &amp; Keberatan Paling Sering Ditanyakan
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Topik</th>
                    <th className="py-3 px-4 text-right">Frekuensi</th>
                    <th className="py-3 px-4">Contoh Komentar</th>
                    <th className="py-3 px-4">Saran Jawaban Host</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {summary.topPertanyaan.map((q, idx) => (
                    <tr key={idx}>
                      <td className="py-3.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {q.topik}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {q.jumlahSebutan}x
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 italic">"{q.contohKomentar}"</td>
                      <td className="py-3.5 px-4 text-slate-700">{q.saranJawaban}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Products & Active Viewers + Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Produk Paling Diminati</h3>
              <div className="divide-y divide-slate-100">
                {summary.produkPalingDiminati.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Belum ada produk spesifik yang menonjol.
                  </p>
                ) : (
                  summary.produkPalingDiminati.map((prod, idx) => (
                    <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900">
                          {prod.namaProduk}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-600">
                          {prod.jumlahMinat} sebutan
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{prod.alasanKetertarikan}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">Penonton Paling Aktif</h3>
                <div className="divide-y divide-slate-100">
                  {summary.penontonAktif.map((viewer, idx) => (
                    <div key={idx} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-900">@{viewer.username}</span>
                        <span aria-hidden="true">·</span>
                        <span>{viewer.peran}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">{viewer.catatan}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Rekomendasi Aksi untuk Live Berikutnya
              </h3>
              <div className="divide-y divide-slate-100">
                {summary.rekomendasiAksi.map((rec, idx) => (
                  <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900">{rec.judul}</span>
                      <span
                        className={`text-xs font-medium capitalize ${
                          rec.prioritas === "tinggi" ? "text-rose-700" : "text-slate-600"
                        }`}
                      >
                        Prioritas {rec.prioritas}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{rec.langkah}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Saved Sessions History from Firestore */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Riwayat Sesi Tersimpan</h3>
            <p className="text-xs text-slate-500">
              {isSignedIn
                ? "Tersinkronisasi dengan akun Google Anda di Firestore"
                : "Masuk dengan Google untuk melihat dan menyimpan riwayat sesi lintas perangkat"}
            </p>
          </div>
          {!isSignedIn && (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
            >
              Masuk Google
            </button>
          )}
        </div>

        {savedSessions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Belum ada sesi yang disimpan ke riwayat.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {savedSessions.map((sess) => {
              const expanded = expandedSessionId === sess.id;
              return (
                <div key={sess.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSessionId(expanded ? null : sess.id)
                        }
                        className="text-sm font-semibold text-slate-900 hover:text-rose-700 text-left"
                      >
                        {sess.title}
                      </button>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        <span>{sess.tiktokHandle}</span>
                        <span aria-hidden="true">·</span>
                        <span>{sess.createdAtLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{sess.totalComments} komentar</span>
                        <span aria-hidden="true">·</span>
                        <span>{sess.autoRepliedCount} dibalas</span>
                        <span aria-hidden="true">·</span>
                        <span>{sess.totalGifts} gift</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSessionId(expanded ? null : sess.id)
                        }
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                      >
                        {expanded ? "Tutup Detail" : "Lihat Ringkasan"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteSession(sess.id)}
                        title="Hapus sesi"
                        className="p-1.5 text-slate-400 hover:text-rose-700 border border-slate-200 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="pt-2 border-t border-slate-100 text-xs text-slate-700 space-y-2 leading-relaxed">
                      <p>{sess.summaryText}</p>
                      <p className="text-slate-600">{sess.sentimentSummary}</p>
                      {sess.topQuestionsText && (
                        <div>
                          <span className="font-semibold text-slate-900">Top Pertanyaan: </span>
                          <span>{sess.topQuestionsText}</span>
                        </div>
                      )}
                      {sess.actionItemsText && (
                        <div>
                          <span className="font-semibold text-slate-900">Rekomendasi: </span>
                          <span>{sess.actionItemsText}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
