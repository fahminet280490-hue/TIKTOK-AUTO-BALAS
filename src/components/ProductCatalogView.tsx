import React, { useState } from "react";
import { Pencil, Pin, Plus, Search, Trash2, X } from "lucide-react";
import type { ProductItem } from "../types";

interface ProductCatalogViewProps {
  products: ProductItem[];
  onSaveProduct: (product: Omit<ProductItem, "id"> & { id?: string }) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onTogglePin: (productId: string) => Promise<void>;
}

function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function ProductCatalogView({
  products,
  onSaveProduct,
  onDeleteProduct,
  onTogglePin,
}: ProductCatalogViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [price, setPrice] = useState("100000");
  const [promoPrice, setPromoPrice] = useState("79000");
  const [stock, setStock] = useState("25");
  const [highlights, setHighlights] = useState("");
  const [pinnedInLive, setPinnedInLive] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filtered = products.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.highlights.toLowerCase().includes(q)
    );
  });

  const openCreate = () => {
    setEditingId(undefined);
    setName("");
    setSku(`SKU-${products.length + 1}`);
    setPrice("120000");
    setPromoPrice("89000");
    setStock("30");
    setHighlights("");
    setPinnedInLive(false);
    setErrorMsg(null);
    setIsFormOpen(true);
  };

  const openEdit = (p: ProductItem) => {
    setEditingId(p.id);
    setName(p.name);
    setSku(p.sku);
    setPrice(String(p.price));
    setPromoPrice(String(p.promoPrice));
    setStock(String(p.stock));
    setHighlights(p.highlights);
    setPinnedInLive(p.pinnedInLive);
    setErrorMsg(null);
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sku.trim()) {
      setErrorMsg("Nama produk dan SKU wajib diisi.");
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSaveProduct({
        id: editingId,
        name: name.trim().slice(0, 120),
        sku: sku.trim().slice(0, 40),
        price: Math.max(0, Number(price) || 0),
        promoPrice: Math.max(0, Number(promoPrice) || 0),
        stock: Math.max(0, Math.round(Number(stock) || 0)),
        highlights: highlights.trim().slice(0, 500),
        pinnedInLive,
      });
      setIsFormOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan produk.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Etalase Produk &amp; Referensi Bot
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Bot membaca harga, stok, dan keunggulan produk di daftar ini untuk menjawab pertanyaan penonton.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari produk atau SKU..."
              className="pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
            />
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Produk</span>
          </button>
        </div>
      </div>

      {/* Product Modal / Inline Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-base font-semibold text-slate-900">
              {editingId ? "Edit Produk Etalase" : "Tambah Produk Baru"}
            </h3>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Produk (maks 120 karakter)
              </label>
              <input
                type="text"
                maxLength={120}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Serum Vitamin C 20ml"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kode SKU / No. Etalase
              </label>
              <input
                type="text"
                maxLength={40}
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Stok Tersedia</label>
              <input
                type="number"
                min={0}
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Harga Normal (Rp)
              </label>
              <input
                type="number"
                min={0}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Harga Promo Live (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={promoPrice}
                onChange={(e) => setPromoPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="sm:col-span-2 flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinnedInLive}
                  onChange={(e) => setPinnedInLive(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span>Sematkan sebagai produk utama saat ini</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Poin Keunggulan &amp; Info Penting untuk Bot ({highlights.length}/500)
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={highlights}
              onChange={(e) => setHighlights(e.target.value)}
              placeholder="Contoh: Etalase No. 1, aman untuk kulit sensitif dan bumil, sudah BPOM, tekstur ringan tidak lengket."
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 text-sm font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700 disabled:opacity-50"
            >
              {isSaving ? "Menyimpan..." : "Simpan Produk"}
            </button>
          </div>
        </form>
      )}

      {/* High-density Product Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">Belum ada produk di etalase</p>
            <p className="text-xs text-slate-500 mt-1">
              Tambahkan produk agar bot asisten dapat menjawab harga, stok, dan detail keunggulan secara akurat.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
            >
              Tambah Produk Pertama
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Produk</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4 text-right">Harga Normal</th>
                  <th className="py-3 px-4 text-right">Harga Live</th>
                  <th className="py-3 px-4 text-right">Stok</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 max-w-md">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900">{item.name}</span>
                        {item.pinnedInLive && (
                          <span className="text-xs font-medium text-rose-700">
                            · Disematkan
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                        {item.highlights || "Tidak ada catatan detail"}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {item.sku}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatRupiah(item.price)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {formatRupiah(item.promoPrice > 0 ? item.promoPrice : item.price)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {item.stock}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void onTogglePin(item.id)}
                          title={item.pinnedInLive ? "Lepas sematan" : "Sematkan di live"}
                          className={`p-1.5 rounded-md border transition-colors ${
                            item.pinnedInLive
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-white text-slate-500 border-slate-200 hover:text-slate-900"
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          title="Edit produk"
                          className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteProduct(item.id)}
                          title="Hapus produk"
                          className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-rose-700 hover:border-rose-200"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
