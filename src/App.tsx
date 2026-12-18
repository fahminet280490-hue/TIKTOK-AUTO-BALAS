import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import {
  BarChart3,
  LogIn,
  LogOut,
  Menu,
  Package,
  Radio,
  Settings,
  X,
} from "lucide-react";
import { BotSettingsView } from "./components/BotSettingsView";
import { LiveStudioView } from "./components/LiveStudioView";
import { ProductCatalogView } from "./components/ProductCatalogView";
import { ViewerSummaryView } from "./components/ViewerSummaryView";
import {
  DEFAULT_PRODUCTS,
  DEFAULT_WORKSPACE_CONFIG,
  SIMULATED_VIEWER_SCRIPT,
} from "./data/presets";
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from "./lib/firebase";
import type {
  BotWorkspaceConfig,
  LiveCommentItem,
  LiveEventType,
  ProductItem,
  SavedSessionRecord,
  ViewerSummaryData,
} from "./types";

type ActiveTab = "studio" | "products" | "summary" | "settings";

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("studio");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);

  // Workspace & Catalog state
  const [config, setConfig] = useState<BotWorkspaceConfig>(DEFAULT_WORKSPACE_CONFIG);
  const [products, setProducts] = useState<ProductItem[]>(DEFAULT_PRODUCTS);
  const [savedSessions, setSavedSessions] = useState<SavedSessionRecord[]>([]);

  // Live Studio state
  const [comments, setComments] = useState<LiveCommentItem[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simSpeed, setSimSpeed] = useState<"lambat" | "normal" | "ramai">("normal");
  const [sseConnected, setSseConnected] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [peakViewers, setPeakViewers] = useState(142);
  const [totalLikes, setTotalLikes] = useState(1280);
  const [totalGifts, setTotalGifts] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [tiktokConnected, setTiktokConnected] = useState(false);
  const [tiktokConnecting, setTiktokConnecting] = useState(false);
  const [tiktokError, setTiktokError] = useState<string | null>(null);
  const [tiktokStatusNote, setTiktokStatusNote] = useState<string | null>(null);

  // Summary state
  const [summary, setSummary] = useState<ViewerSummaryData | null>(null);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [isSavingSession, setIsSavingSession] = useState(false);

  // Refs for latest closures during async simulation/timers
  const configRef = useRef(config);
  configRef.current = config;
  const productsRef = useRef(products);
  productsRef.current = products;
  const commentsRef = useRef(comments);
  commentsRef.current = comments;
  const simCursorRef = useRef(0);
  const voiceEnabledRef = useRef(voiceEnabled);
  voiceEnabledRef.current = voiceEnabled;

  const roomId = useMemo(() => (user?.uid ? `room_${user.uid.slice(0, 12)}` : "default"), [user?.uid]);

  // Listen for Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadSessions = useCallback(async (uid: string) => {
    const sessionsPath = `workspaces/${uid}/sessions`;
    try {
      const q = query(
        collection(db, sessionsPath),
        orderBy("createdAt", "desc"),
        limit(20)
      );
      const snap = await getDocs(q);
      const rows: SavedSessionRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const created = data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date();
        return {
          id: d.id,
          title: String(data.title || "Sesi Live"),
          tiktokHandle: String(data.tiktokHandle || "@tokolive"),
          status: data.status === "completed" ? "completed" : "active",
          totalComments: Number(data.totalComments || 0),
          autoRepliedCount: Number(data.autoRepliedCount || 0),
          totalLikes: Number(data.totalLikes || 0),
          totalGifts: Number(data.totalGifts || 0),
          peakViewers: Number(data.peakViewers || 0),
          summaryText: String(data.summaryText || ""),
          sentimentSummary: String(data.sentimentSummary || ""),
          topQuestionsText: String(data.topQuestionsText || ""),
          actionItemsText: String(data.actionItemsText || ""),
          createdAtLabel: created.toLocaleString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
      });
      setSavedSessions(rows);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, sessionsPath);
    }
  }, []);

  const loadProducts = useCallback(async (uid: string) => {
    const prodPath = `workspaces/${uid}/products`;
    try {
      const q = query(collection(db, prodPath), limit(50));
      const snap = await getDocs(q);
      const items: ProductItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ""),
          sku: String(data.sku || ""),
          price: Number(data.price || 0),
          promoPrice: Number(data.promoPrice || 0),
          stock: Number(data.stock || 0),
          highlights: String(data.highlights || ""),
          pinnedInLive: Boolean(data.pinnedInLive),
        };
      });
      setProducts(items);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, prodPath);
    }
  }, []);

  // Load workspace data when authenticated
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setConfig(DEFAULT_WORKSPACE_CONFIG);
      setProducts(DEFAULT_PRODUCTS);
      setSavedSessions([]);
      return;
    }

    const uid = user.uid;
    const workspacePath = `workspaces/${uid}`;

    const bootstrapWorkspace = async () => {
      try {
        const wsRef = doc(db, "workspaces", uid);
        const wsSnap = await getDoc(wsRef);

        if (!wsSnap.exists()) {
          // One-time atomic seed on brand-new user workspace creation
          const batch = writeBatch(db);
          batch.set(wsRef, {
            ownerId: uid,
            storeName: DEFAULT_WORKSPACE_CONFIG.storeName,
            hostName: DEFAULT_WORKSPACE_CONFIG.hostName,
            tiktokHandle: DEFAULT_WORKSPACE_CONFIG.tiktokHandle,
            personaTone: DEFAULT_WORKSPACE_CONFIG.personaTone,
            autoReplyEnabled: DEFAULT_WORKSPACE_CONFIG.autoReplyEnabled,
            replyDelayMs: DEFAULT_WORKSPACE_CONFIG.replyDelayMs,
            customInstructions: DEFAULT_WORKSPACE_CONFIG.customInstructions,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          for (const prod of DEFAULT_PRODUCTS) {
            const pRef = doc(db, "workspaces", uid, "products", prod.id);
            batch.set(pRef, {
              ownerId: uid,
              name: prod.name,
              sku: prod.sku,
              price: prod.price,
              promoPrice: prod.promoPrice,
              stock: prod.stock,
              highlights: prod.highlights,
              pinnedInLive: prod.pinnedInLive,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          await batch.commit();
          setConfig(DEFAULT_WORKSPACE_CONFIG);
          setProducts(DEFAULT_PRODUCTS);
        } else {
          const data = wsSnap.data();
          setConfig({
            storeName: String(data.storeName || DEFAULT_WORKSPACE_CONFIG.storeName),
            hostName: String(data.hostName || DEFAULT_WORKSPACE_CONFIG.hostName),
            tiktokHandle: String(data.tiktokHandle || DEFAULT_WORKSPACE_CONFIG.tiktokHandle),
            personaTone: (data.personaTone as BotWorkspaceConfig["personaTone"]) || "ramah",
            autoReplyEnabled: Boolean(data.autoReplyEnabled),
            replyDelayMs: Number(data.replyDelayMs ?? 1200),
            customInstructions: String(data.customInstructions || ""),
          });
          await loadProducts(uid);
        }

        await loadSessions(uid);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, workspacePath);
      }
    };

    void bootstrapWorkspace();
  }, [authReady, user, loadProducts, loadSessions]);

  // Core Gemini Auto-Reply caller
  const triggerAiReply = useCallback(async (commentItem: LiveCommentItem, delayMs: number) => {
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    const recentContext = commentsRef.current
      .filter((c) => c.id !== commentItem.id && c.status === "replied")
      .slice(0, 5)
      .map((c) => ({
        username: c.username,
        text: c.text,
        reply: c.replyText,
      }));

    try {
      const response = await fetch("/api/bot/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          comment: {
            username: commentItem.username,
            text: commentItem.text,
            eventType: commentItem.eventType,
            giftName: commentItem.giftName,
            giftCoins: commentItem.giftCoins,
          },
          botConfig: configRef.current,
          products: productsRef.current,
          recentContext,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Gagal menghubungi layanan asisten AI.");
      }

      setComments((prev) =>
        prev.map((item) => {
          if (item.id !== commentItem.id) return item;
          if (!data.shouldReply) {
            return {
              ...item,
              status: "skipped",
              intent: data.intent,
              sentiment: data.sentiment,
              priority: data.priority,
              skipReason: data.skipReason || "Tidak memerlukan balasan",
            };
          }
          if (voiceEnabledRef.current && data.replyText && typeof window !== "undefined" && "speechSynthesis" in window) {
            try {
              const utter = new SpeechSynthesisUtterance(String(data.replyText));
              utter.lang = "id-ID";
              utter.rate = 1.05;
              window.speechSynthesis.speak(utter);
            } catch {
              // Ignore browser TTS unavailability
            }
          }
          return {
            ...item,
            status: "replied",
            replyText: data.replyText,
            intent: data.intent,
            sentiment: data.sentiment,
            matchedProduct: data.matchedProduct || undefined,
            priority: data.priority,
          };
        })
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan jaringan.";
      setComments((prev) =>
        prev.map((item) =>
          item.id === commentItem.id
            ? { ...item, status: "error", errorMessage: msg }
            : item
        )
      );
    }
  }, []);

  const enqueueIncomingEvent = useCallback(
    (
      payload: {
        username: string;
        text: string;
        eventType: LiveEventType;
        giftName?: string;
        giftCoins?: number;
      },
      source: "simulator" | "manual" | "webhook"
    ) => {
      const newComment: LiveCommentItem = {
        id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        username: payload.username.replace(/^@+/, ""),
        text: payload.text,
        eventType: payload.eventType,
        giftName: payload.giftName,
        giftCoins: payload.giftCoins,
        timestamp: new Date().toISOString(),
        status: configRef.current.autoReplyEnabled ? "processing" : "pending",
        source,
      };

      setComments((prev) => [newComment, ...prev].slice(0, 200));

      if (payload.eventType === "gift") {
        setTotalGifts((g) => g + 1);
      }
      setTotalLikes((l) => l + Math.floor(Math.random() * 14) + 3);
      setPeakViewers((v) => Math.max(v, 140 + Math.floor(Math.random() * 45)));

      if (configRef.current.autoReplyEnabled) {
        void triggerAiReply(newComment, configRef.current.replyDelayMs);
      }
    },
    [triggerAiReply]
  );

  // Real-time SSE listener for direct TikTok host connection & external webhook bridges
  useEffect(() => {
    const evtSource = new EventSource(`/api/stream/events?roomId=${encodeURIComponent(roomId)}`);

    evtSource.addEventListener("connected", () => {
      setSseConnected(true);
    });

    evtSource.addEventListener("metrics", (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          likeDelta?: number;
          viewerCount?: number;
        };
        if (typeof payload.likeDelta === "number" && payload.likeDelta > 0) {
          setTotalLikes((l) => l + payload.likeDelta!);
        }
        if (typeof payload.viewerCount === "number" && payload.viewerCount > 0) {
          setPeakViewers((v) => Math.max(v, payload.viewerCount!));
        }
      } catch {
        // Ignore malformed metrics event
      }
    });

    evtSource.addEventListener("tiktok_status", (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          connected: boolean;
          uniqueId?: string | null;
          viewerCount?: number;
          reason?: string;
        };
        setTiktokConnected(Boolean(payload.connected));
        if (payload.connected && payload.uniqueId) {
          setTiktokError(null);
          setTiktokStatusNote(`Terhubung langsung ke siaran @${payload.uniqueId}`);
          if (typeof payload.viewerCount === "number" && payload.viewerCount > 0) {
            setPeakViewers((v) => Math.max(v, payload.viewerCount!));
          }
        } else if (payload.reason) {
          setTiktokStatusNote(payload.reason);
        }
      } catch {
        // Ignore malformed status event
      }
    });

    evtSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as {
          username: string;
          text: string;
          eventType: LiveEventType;
          giftName?: string;
          giftCoins?: number;
        };
        enqueueIncomingEvent(payload, "webhook");
      } catch {
        // Ignore malformed SSE ping/payload
      }
    };

    evtSource.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      evtSource.close();
      setSseConnected(false);
    };
  }, [roomId, enqueueIncomingEvent]);

  // Live session elapsed timer (runs during direct TikTok Live OR simulation)
  useEffect(() => {
    if (!isSimulating && !tiktokConnected) return;
    const elapsedTimer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(elapsedTimer);
  }, [isSimulating, tiktokConnected]);

  // Simulation comment wave timer
  useEffect(() => {
    if (!isSimulating) return;

    const intervalMs =
      simSpeed === "ramai" ? 2200 : simSpeed === "normal" ? 4000 : 6500;

    const emitNext = () => {
      const idx = simCursorRef.current % SIMULATED_VIEWER_SCRIPT.length;
      simCursorRef.current += 1;
      enqueueIncomingEvent(SIMULATED_VIEWER_SCRIPT[idx], "simulator");
      setTotalLikes((l) => l + Math.floor(Math.random() * 5) + 1);
    };

    if (commentsRef.current.length === 0) {
      emitNext();
    }

    const simTimer = setInterval(emitNext, intervalMs);

    return () => {
      clearInterval(simTimer);
    };
  }, [isSimulating, simSpeed, enqueueIncomingEvent]);

  const handleRetryBotReply = (commentId: string) => {
    const target = commentsRef.current.find((c) => c.id === commentId);
    if (!target) return;
    setComments((prev) =>
      prev.map((item) =>
        item.id === commentId ? { ...item, status: "processing", errorMessage: undefined } : item
      )
    );
    void triggerAiReply(target, 0);
  };

  const handleReplyAllPending = () => {
    const pendingList = commentsRef.current.filter((c) => c.status === "pending");
    if (pendingList.length === 0) return;
    const pendingIds = new Set(pendingList.map((c) => c.id));
    setComments((prev) =>
      prev.map((item) =>
        pendingIds.has(item.id) ? { ...item, status: "processing", errorMessage: undefined } : item
      )
    );
    pendingList.forEach((item, index) => {
      void triggerAiReply(item, index * 350);
    });
  };

  const handleSaveManualReply = (commentId: string, replyText: string) => {
    setComments((prev) =>
      prev.map((item) =>
        item.id === commentId ? { ...item, status: "replied", replyText } : item
      )
    );
  };

  // Config & Product CRUD handlers (with Firestore sync when authenticated)
  const handleSaveConfig = async (nextConfig: BotWorkspaceConfig) => {
    setConfig(nextConfig);
    if (!user) return;
    const path = `workspaces/${user.uid}`;
    try {
      await updateDoc(doc(db, "workspaces", user.uid), {
        storeName: nextConfig.storeName,
        hostName: nextConfig.hostName,
        tiktokHandle: nextConfig.tiktokHandle,
        personaTone: nextConfig.personaTone,
        autoReplyEnabled: nextConfig.autoReplyEnabled,
        replyDelayMs: nextConfig.replyDelayMs,
        customInstructions: nextConfig.customInstructions,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleToggleAutoReply = () => {
    void handleSaveConfig({
      ...config,
      autoReplyEnabled: !config.autoReplyEnabled,
    });
  };

  const ensureBotAutoActive = useCallback(
    async (overrideHandle?: string) => {
      const normalizedHandle = overrideHandle
        ? `@${overrideHandle.replace(/^@+/, "")}`
        : configRef.current.tiktokHandle;
      const nextConfig: BotWorkspaceConfig = {
        ...configRef.current,
        tiktokHandle: normalizedHandle,
        autoReplyEnabled: true,
      };
      configRef.current = nextConfig;
      setConfig(nextConfig);

      if (user) {
        const path = `workspaces/${user.uid}`;
        try {
          await updateDoc(doc(db, "workspaces", user.uid), {
            tiktokHandle: nextConfig.tiktokHandle,
            autoReplyEnabled: true,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    },
    [user]
  );

  const handleToggleSimulation = () => {
    setIsSimulating((prev) => {
      const next = !prev;
      if (next) {
        setTiktokError(null);
        void ensureBotAutoActive();
      }
      return next;
    });
  };

  const handleConnectHost = async (handleInput: string) => {
    const clean = handleInput.trim().replace(/^@+/, "");
    if (!clean) {
      setTiktokError("Masukkan username akun TikTok host terlebih dahulu.");
      return;
    }

    setTiktokConnecting(true);
    setTiktokError(null);
    setTiktokStatusNote(null);

    // Bot auto-activates immediately when starting live with host account
    await ensureBotAutoActive(clean);

    try {
      const response = await fetch("/api/tiktok/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId, uniqueId: clean }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Gagal terhubung ke siaran langsung TikTok.");
      }

      setIsSimulating(false);
      setTiktokConnected(true);
      setTiktokStatusNote(`Terhubung langsung ke siaran @${data.uniqueId || clean}. Bot auto-balas aktif.`);
      if (typeof data.viewerCount === "number" && data.viewerCount > 0) {
        setPeakViewers((v) => Math.max(v, data.viewerCount));
      }
    } catch (err) {
      setTiktokConnected(false);
      setTiktokError(
        err instanceof Error ? err.message : "Gagal menghubungkan akun TikTok Live."
      );
    } finally {
      setTiktokConnecting(false);
    }
  };

  const handleDisconnectHost = async () => {
    try {
      await fetch("/api/tiktok/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId }),
      });
    } catch {
      // Ignore disconnect network errors
    } finally {
      setTiktokConnected(false);
      setTiktokStatusNote("Koneksi live host diputuskan.");
    }
  };

  const handleSaveProduct = async (
    input: Omit<ProductItem, "id"> & { id?: string }
  ) => {
    const id = input.id || `prod_${Date.now()}`;
    const savedItem: ProductItem = {
      id,
      name: input.name,
      sku: input.sku,
      price: input.price,
      promoPrice: input.promoPrice,
      stock: input.stock,
      highlights: input.highlights,
      pinnedInLive: input.pinnedInLive,
    };

    if (!user) {
      setProducts((prev) => {
        const cleaned = savedItem.pinnedInLive
          ? prev.map((p) => ({ ...p, pinnedInLive: false }))
          : prev;
        const exists = cleaned.some((p) => p.id === id);
        return exists
          ? cleaned.map((p) => (p.id === id ? savedItem : p))
          : [savedItem, ...cleaned];
      });
      return;
    }

    const uid = user.uid;
    const docPath = `workspaces/${uid}/products/${id}`;
    try {
      const batch = writeBatch(db);
      if (savedItem.pinnedInLive) {
        for (const p of products) {
          if (p.id !== id && p.pinnedInLive) {
            batch.update(doc(db, "workspaces", uid, "products", p.id), {
              pinnedInLive: false,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      const targetRef = doc(db, "workspaces", uid, "products", id);
      if (input.id) {
        batch.update(targetRef, {
          name: savedItem.name,
          sku: savedItem.sku,
          price: savedItem.price,
          promoPrice: savedItem.promoPrice,
          stock: savedItem.stock,
          highlights: savedItem.highlights,
          pinnedInLive: savedItem.pinnedInLive,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(targetRef, {
          ownerId: uid,
          name: savedItem.name,
          sku: savedItem.sku,
          price: savedItem.price,
          promoPrice: savedItem.promoPrice,
          stock: savedItem.stock,
          highlights: savedItem.highlights,
          pinnedInLive: savedItem.pinnedInLive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await loadProducts(uid);
    } catch (err) {
      handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, docPath);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!user) {
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      return;
    }
    const path = `workspaces/${user.uid}/products/${productId}`;
    try {
      await deleteDoc(doc(db, "workspaces", user.uid, "products", productId));
      await loadProducts(user.uid);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleTogglePinProduct = async (productId: string) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const nextPinned = !target.pinnedInLive;

    if (!user) {
      setProducts((prev) =>
        prev.map((p) => ({
          ...p,
          pinnedInLive: p.id === productId ? nextPinned : nextPinned ? false : p.pinnedInLive,
        }))
      );
      return;
    }

    const uid = user.uid;
    const path = `workspaces/${uid}/products/${productId}`;
    try {
      const batch = writeBatch(db);
      for (const p of products) {
        if (p.id === productId) {
          batch.update(doc(db, "workspaces", uid, "products", p.id), {
            pinnedInLive: nextPinned,
            updatedAt: serverTimestamp(),
          });
        } else if (nextPinned && p.pinnedInLive) {
          batch.update(doc(db, "workspaces", uid, "products", p.id), {
            pinnedInLive: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      await loadProducts(uid);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  // Generate AI Interaction Summary
  const handleGenerateSummary = async () => {
    if (comments.length === 0) return;
    setIsGeneratingSummary(true);
    setSummaryError(null);
    setActiveTab("summary");

    try {
      const response = await fetch("/api/bot/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionInfo: {
            title: `Siaran Live ${config.storeName}`,
            tiktokHandle: config.tiktokHandle,
            durationSeconds: elapsedSeconds,
            peakViewers,
            totalLikes,
            totalGifts,
          },
          comments: comments.map((c) => ({
            username: c.username,
            text: c.text,
            eventType: c.eventType,
            replyText: c.replyText,
            intent: c.intent,
            sentiment: c.sentiment,
            giftName: c.giftName,
            giftCoins: c.giftCoins,
          })),
          products,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Gagal membuat ringkasan interaksi.");
      }
      setSummary(data as ViewerSummaryData);
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : "Gagal membuat ringkasan.");
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  const handleSaveSession = async (title: string) => {
    if (!user || !summary) return;
    setIsSavingSession(true);
    const sessionId = `sess_${Date.now()}`;
    const path = `workspaces/${user.uid}/sessions/${sessionId}`;

    const autoRepliedCount = comments.filter((c) => c.status === "replied").length;
    const sentimentSummary = `Positif ${summary.sentimen.positifPersen}% · Netral ${summary.sentimen.netralPersen}% · Negatif ${summary.sentimen.negatifPersen}% — ${summary.sentimen.catatanSentimen}`;
    const topQuestionsText = summary.topPertanyaan
      .map((q) => `${q.topik} (${q.jumlahSebutan}x)`)
      .join("; ");
    const actionItemsText = summary.rekomendasiAksi
      .map((a) => `${a.judul}: ${a.langkah}`)
      .join(" | ");

    try {
      await setDoc(doc(db, "workspaces", user.uid, "sessions", sessionId), {
        ownerId: user.uid,
        title: title.slice(0, 140),
        tiktokHandle: config.tiktokHandle.slice(0, 60),
        status: "completed",
        totalComments: comments.length,
        autoRepliedCount,
        totalLikes,
        totalGifts,
        peakViewers,
        summaryText: summary.ringkasanUtama.slice(0, 4000),
        sentimentSummary: sentimentSummary.slice(0, 600),
        topQuestionsText: topQuestionsText.slice(0, 2000),
        actionItemsText: actionItemsText.slice(0, 2000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await loadSessions(user.uid);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setIsSavingSession(false);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!user) return;
    const path = `workspaces/${user.uid}/sessions/${sessionId}`;
    try {
      await deleteDoc(doc(db, "workspaces", user.uid, "sessions", sessionId));
      await loadSessions(user.uid);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error("Google Sign-In failed:", err);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
    } finally {
      setAuthBusy(false);
    }
  };

  const navItems: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: "studio", label: "Studio Live", icon: <Radio className="w-4 h-4" /> },
    { id: "products", label: "Etalase Produk", icon: <Package className="w-4 h-4" /> },
    { id: "summary", label: "Ringkasan Penonton", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "settings", label: "Pengaturan Bot", icon: <Settings className="w-4 h-4" /> },
  ];

  const tabTitles: Record<ActiveTab, string> = {
    studio: "Studio Live",
    products: "Etalase Produk",
    summary: "Ringkasan Interaksi Penonton",
    settings: "Pengaturan Bot",
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Sidebar Navigation (260px on desktop) */}
      <aside className="hidden lg:flex lg:w-[260px] lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab("studio")}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            BalasLive
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Account & Sync Footer in Sidebar */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3">
            {!avatarImgFailed ? (
              <img
                src={
                  user?.photoURL ||
                  "/src/assets/images/creator_profile_avatar_1797597760727.jpg"
                }
                alt={user?.displayName || config.hostName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarImgFailed(true)}
                className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-semibold shrink-0">
                {(user?.displayName || config.hostName).slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900 truncate">
                {user ? user.displayName || "Host TikTok" : config.hostName}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {user ? "Tersinkron ke cloud" : "Mode lokal aktif"}
              </p>
            </div>
          </div>

          {user ? (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleSignOut()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Akun</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={authBusy || !authReady}
              onClick={() => void handleSignIn()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Masuk Google</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-[260px] flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-8 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Menu navigasi"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-900 whitespace-nowrap shrink-0 lg:hidden">
                BalasLive
              </span>
              <span className="text-slate-400 lg:hidden" aria-hidden="true">/</span>
              <span className="hidden lg:inline text-slate-500 whitespace-nowrap shrink-0">
                {config.storeName}
              </span>
              <span className="hidden lg:inline text-slate-400" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {tabTitles[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {comments.length > 0 && activeTab !== "summary" ? (
              <button
                type="button"
                onClick={() => void handleGenerateSummary()}
                className="px-4 py-2 text-xs font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
              >
                Ringkas Interaksi
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setActiveTab("studio");
                  handleToggleSimulation();
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {isSimulating ? "Hentikan Simulasi" : "Mulai Simulasi Live"}
              </button>
            )}
          </div>
        </header>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg ${
                  activeTab === item.id
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                {user ? user.displayName || user.email : "Mode lokal"}
              </span>
              {user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="text-xs font-medium text-slate-700"
                >
                  Keluar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="text-xs font-medium text-rose-700"
                >
                  Masuk Google
                </button>
              )}
            </div>
          </div>
        )}

        {/* Active Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {activeTab === "studio" && (
            <LiveStudioView
              config={config}
              products={products}
              comments={comments}
              isSimulating={isSimulating}
              simSpeed={simSpeed}
              sseConnected={sseConnected}
              tiktokConnected={tiktokConnected}
              tiktokConnecting={tiktokConnecting}
              tiktokError={tiktokError}
              tiktokStatusNote={tiktokStatusNote}
              peakViewers={peakViewers}
              totalLikes={totalLikes}
              totalGifts={totalGifts}
              elapsedSeconds={elapsedSeconds}
              voiceEnabled={voiceEnabled}
              onConnectHost={(handle) => void handleConnectHost(handle)}
              onDisconnectHost={() => void handleDisconnectHost()}
              onToggleSimulation={handleToggleSimulation}
              onChangeSimSpeed={setSimSpeed}
              onTriggerSingleSimEvent={() => {
                if (!configRef.current.autoReplyEnabled) {
                  void ensureBotAutoActive();
                }
                const idx = simCursorRef.current % SIMULATED_VIEWER_SCRIPT.length;
                simCursorRef.current += 1;
                enqueueIncomingEvent(SIMULATED_VIEWER_SCRIPT[idx], "simulator");
              }}
              onToggleAutoReply={handleToggleAutoReply}
              onToggleVoice={() => {
                setVoiceEnabled((prev) => {
                  if (prev && typeof window !== "undefined" && "speechSynthesis" in window) {
                    window.speechSynthesis.cancel();
                  }
                  return !prev;
                });
              }}
              onSendManualEvent={(payload) => enqueueIncomingEvent(payload, "manual")}
              onRetryBotReply={handleRetryBotReply}
              onReplyAllPending={handleReplyAllPending}
              onSaveManualReply={handleSaveManualReply}
              onTogglePinProduct={(productId) => void handleTogglePinProduct(productId)}
              onOpenSummary={() => void handleGenerateSummary()}
            />
          )}

          {activeTab === "products" && (
            <ProductCatalogView
              products={products}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onTogglePin={handleTogglePinProduct}
            />
          )}

          {activeTab === "summary" && (
            <ViewerSummaryView
              comments={comments}
              summary={summary}
              isGenerating={isGeneratingSummary}
              summaryError={summaryError}
              savedSessions={savedSessions}
              isSignedIn={Boolean(user)}
              isSavingSession={isSavingSession}
              onGenerateSummary={() => void handleGenerateSummary()}
              onSaveSession={handleSaveSession}
              onDeleteSession={handleDeleteSession}
              onSignIn={handleSignIn}
            />
          )}

          {activeTab === "settings" && (
            <BotSettingsView
              config={config}
              roomId={roomId}
              sseConnected={sseConnected}
              onSaveConfig={handleSaveConfig}
            />
          )}
        </main>
      </div>
    </div>
  );
}
