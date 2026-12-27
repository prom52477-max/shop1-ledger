import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CatalogProduct,
  CreditEntry,
  CustomerCreditSummary,
  DailyChartPoint,
  ShelfItem,
  ShopMeta,
  ShopState,
  ToastNotice,
  Transaction,
  ZoneSummary,
} from '../types/shop';
import { generateId, getCurrentTimeHHMM, getDaysMeta, getTodayISO } from '../utils/format';
import {
  clearFirebaseSparkConfig,
  INITIAL_CLOUD_STATUS,
  loadFirebaseSparkConfig,
  parseFirebaseConfigInput,
  pushShopStateToFirebase,
  saveFirebaseSparkConfig,
  signInFirebaseSpark,
  signOutFirebaseSpark,
  startFirebaseCloudSession,
  type CloudSyncStatus,
  type FirebaseSparkConfig,
} from '../utils/firebaseSync';
import { appendAuditLog } from '../utils/security';

const STORAGE_KEY = 'shop1_pro_ledger_v1';

function createEmptyRealState(shopName = 'ร้านค้า 1', dailyGoal = 0): ShopState {
  return {
    version: 1,
    meta: {
      shopName,
      dailyGoal,
      updatedAt: '',
    },
    transactions: [],
    credits: [],
    shelfItems: [],
    catalog: [],
  };
}

function loadInitialState(): ShopState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyRealState();
    const parsed = JSON.parse(raw) as Partial<ShopState>;
    if (
      parsed &&
      parsed.version === 1 &&
      Array.isArray(parsed.transactions) &&
      Array.isArray(parsed.credits) &&
      Array.isArray(parsed.shelfItems) &&
      parsed.meta
    ) {
      return {
        version: 1,
        meta: parsed.meta,
        transactions: parsed.transactions,
        credits: parsed.credits,
        shelfItems: parsed.shelfItems,
        catalog: Array.isArray(parsed.catalog) ? parsed.catalog : [],
      };
    }
    return createEmptyRealState();
  } catch {
    return createEmptyRealState();
  }
}

export function useShopStore() {
  const [state, setState] = useState<ShopState>(loadInitialState);
  const stateRef = useRef<ShopState>(state);
  const undoStackRef = useRef<ShopState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [firebaseConfig, setFirebaseConfig] = useState<FirebaseSparkConfig | null>(() =>
    loadFirebaseSparkConfig(),
  );
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>(() => ({
    ...INITIAL_CLOUD_STATUS,
    configured: Boolean(loadFirebaseSparkConfig()),
  }));
  const skipNextPushRef = useRef(false);
  const pushTimerRef = useRef<number | null>(null);

  useEffect(() => {
    stateRef.current = state;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    };
  }, []);

  // Attach lazy Firebase Spark real-time session ONLY when user saved a config
  useEffect(() => {
    if (!firebaseConfig) {
      setCloudStatus(INITIAL_CLOUD_STATUS);
      return undefined;
    }
    let cleanup: (() => void) | null = null;
    let active = true;
    startFirebaseCloudSession(firebaseConfig, {
      onStatus: (patch) => {
        if (active) setCloudStatus((prev) => ({ ...prev, ...patch }));
      },
      onRemoteState: (remoteState, remoteUpdatedAt) => {
        if (!active) return;
        const localUpdatedAt = stateRef.current.meta.updatedAt || '';
        if (!remoteUpdatedAt || remoteUpdatedAt >= localUpdatedAt) {
          skipNextPushRef.current = true;
          setState(remoteState);
        }
      },
      onRemoteEmpty: () => {
        if (!active) return;
        const cur = stateRef.current;
        if (cur.transactions.length > 0 || cur.credits.length > 0 || cur.shelfItems.length > 0 || cur.catalog.length > 0) {
          void pushShopStateToFirebase(firebaseConfig, cur);
        }
      },
    }).then((unsub) => {
      if (active) cleanup = unsub;
      else unsub();
    });
    return () => {
      active = false;
      cleanup?.();
    };
  }, [firebaseConfig]);

  // Debounced push to Cloud Firestore when local state changes while signed in
  useEffect(() => {
    if (!firebaseConfig || !cloudStatus.signedIn) return undefined;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return undefined;
    }
    if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    pushTimerRef.current = window.setTimeout(() => {
      setCloudStatus((prev) => ({ ...prev, syncing: true }));
      void pushShopStateToFirebase(firebaseConfig, state).then((res) => {
        if (res.ok) {
          setCloudStatus((prev) => ({
            ...prev,
            syncing: false,
            lastSyncedAt: res.updatedAt,
            error: null,
          }));
        } else {
          setCloudStatus((prev) => ({ ...prev, syncing: false, error: res.error }));
        }
      });
    }, 700);
    return () => {
      if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    };
  }, [state, firebaseConfig, cloudStatus.signedIn]);

  const showToast = useCallback(
    (message: string, tone: ToastNotice['tone'] = 'slate', snapshotForUndo?: ShopState) => {
      undoStackRef.current = snapshotForUndo ?? null;
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: Date.now(),
        message,
        tone,
        canUndo: Boolean(snapshotForUndo),
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, snapshotForUndo ? 5200 : 3000);
    },
    [],
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(null);
  }, []);

  const undoLastAction = useCallback(() => {
    if (!undoStackRef.current) return;
    const prev = undoStackRef.current;
    undoStackRef.current = null;
    setState(prev);
    showToast('ย้อนกลับการเปลี่ยนแปลงล่าสุดแล้ว', 'slate');
  }, [showToast]);

  // --- Transactions ---
  const addTransaction = useCallback(
    (input: Omit<Transaction, 'id'>) => {
      setState((prev) => {
        showToast(
          input.type === 'income'
            ? `บันทึกรายรับ +฿${input.amount.toLocaleString('th-TH')} แล้ว`
            : `บันทึกรายจ่าย ฿${input.amount.toLocaleString('th-TH')} แล้ว`,
          input.type === 'income' ? 'emerald' : 'rose',
          prev,
        );
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          transactions: [{ ...input, id: generateId('tx') }, ...prev.transactions],
        };
      });
    },
    [showToast],
  );

  const importTransactionsBulk = useCallback(
    (rows: Omit<Transaction, 'id'>[]) => {
      if (rows.length === 0) return;
      setState((prev) => {
        showToast(`นำเข้ารายการบัญชีจริง ${rows.length} รายการแล้ว`, 'emerald', prev);
        const mapped = rows.map((r) => ({ ...r, id: generateId('tx') }));
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          transactions: [...mapped, ...prev.transactions],
        };
      });
    },
    [showToast],
  );

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Omit<Transaction, 'id'>>) => {
      setState((prev) => {
        showToast('บันทึกการแก้ไขรายการบัญชีแล้ว', 'slate', prev);
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        };
      });
    },
    [showToast],
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setState((prev) => {
        showToast('ลบรายการบัญชีแล้ว', 'rose', prev);
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          transactions: prev.transactions.filter((t) => t.id !== id),
        };
      });
    },
    [showToast],
  );

  // --- Credits ("สมุดเซ็นของ") ---
  const addCredit = useCallback(
    (input: Omit<CreditEntry, 'id' | 'paidAmount' | 'status' | 'totalAmount'> & { totalAmount?: number }) => {
      const total = input.totalAmount ?? Math.max(0, input.quantity * input.unitPrice);
      const entry: CreditEntry = {
        ...input,
        id: generateId('cr'),
        totalAmount: total,
        paidAmount: 0,
        status: 'unpaid',
      };
      setState((prev) => {
        showToast(`บันทึกรายการเซ็นของ "${entry.customerName}" แล้ว`, 'amber', prev);
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          credits: [entry, ...prev.credits],
        };
      });
    },
    [showToast],
  );

  const addCreditsBulk = useCallback(
    (
      entries: Array<
        Omit<CreditEntry, 'id' | 'paidAmount' | 'status' | 'totalAmount'> & {
          totalAmount?: number;
        }
      >,
    ) => {
      if (entries.length === 0) return;
      const mapped: CreditEntry[] = entries.map((input) => ({
        ...input,
        id: generateId('cr'),
        totalAmount: input.totalAmount ?? Math.max(0, input.quantity * input.unitPrice),
        paidAmount: 0,
        status: 'unpaid',
      }));
      const uniqueCustomers = new Set(mapped.map((e) => e.customerName.trim())).size;
      setState((prev) => {
        showToast(
          `บันทึกบิลเซ็นของ ${mapped.length} รายการ (${uniqueCustomers} คน) ลงสมุดแล้ว`,
          'amber',
          prev,
        );
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          credits: [...mapped, ...prev.credits],
        };
      });
    },
    [showToast],
  );

  const updateCredit = useCallback(
    (id: string, patch: Partial<Omit<CreditEntry, 'id'>>) => {
      setState((prev) => {
        showToast('อัปเดตข้อมูลบิลเซ็นของแล้ว', 'slate', prev);
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          credits: prev.credits.map((c) => {
            if (c.id !== id) return c;
            const merged = { ...c, ...patch };
            const total = Math.max(0, merged.totalAmount);
            const paid = Math.min(total, Math.max(0, merged.paidAmount));
            const status = paid >= total && total > 0 ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
            return { ...merged, totalAmount: total, paidAmount: paid, status };
          }),
        };
      });
    },
    [showToast],
  );

  const updateCreditNote = useCallback(
    (id: string, note: string) => {
      setState((prev) => {
        showToast('อัปเดตโน๊ตค้างจ่ายแล้ว', 'slate', prev);
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          credits: prev.credits.map((c) => (c.id === id ? { ...c, note: note.trim() } : c)),
        };
      });
    },
    [showToast],
  );

  const recordCreditPayment = useCallback(
    (id: string, payAmount: number, logToIncome = true) => {
      setState((prev) => {
        const target = prev.credits.find((c) => c.id === id);
        if (!target || payAmount <= 0) return prev;
        const remaining = Math.max(0, target.totalAmount - target.paidAmount);
        const applied = Math.min(remaining, payAmount);
        if (applied <= 0) return prev;

        const newPaid = target.paidAmount + applied;
        const isFullyPaid = newPaid >= target.totalAmount;
        const today = getTodayISO();

        const updatedCredits = prev.credits.map((c) =>
          c.id === id
            ? {
                ...c,
                paidAmount: newPaid,
                status: isFullyPaid ? ('paid' as const) : ('partial' as const),
                paidAt: isFullyPaid ? today : c.paidAt,
              }
            : c,
        );

        const nextTransactions = logToIncome
          ? [
              {
                id: generateId('tx'),
                type: 'income' as const,
                title: isFullyPaid
                  ? `${target.customerName} ชำระครบค่า${target.itemName}`
                  : `${target.customerName} ทยอยชำระค่า${target.itemName}`,
                category: 'เก็บเงินเซ็นของ',
                amount: applied,
                date: today,
                time: getCurrentTimeHHMM(),
                note: target.note || undefined,
                linkedCreditId: target.id,
              },
              ...prev.transactions,
            ]
          : prev.transactions;

        showToast(
          isFullyPaid
            ? logToIncome
              ? `ปิดบิล "${target.customerName}" และลงรายรับ +฿${applied.toLocaleString('th-TH')} แล้ว`
              : `ปิดบิล "${target.customerName}" แล้ว`
            : `รับชำระบางส่วน +฿${applied.toLocaleString('th-TH')} (คงเหลือ ฿${(target.totalAmount - newPaid).toLocaleString('th-TH')})`,
          'emerald',
          prev,
        );

        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          credits: updatedCredits,
          transactions: nextTransactions,
        };
      });
    },
    [showToast],
  );

  const settleCreditFull = useCallback(
    (id: string, logToIncome = true) => {
      const target = state.credits.find((c) => c.id === id);
      if (!target) return;
      const remaining = Math.max(0, target.totalAmount - target.paidAmount);
      if (remaining <= 0) return;
      recordCreditPayment(id, remaining, logToIncome);
    },
    [state.credits, recordCreditPayment],
  );

  const settleAllCustomerCredits = useCallback(
    (customerName: string, logToIncome = true) => {
      setState((prev) => {
        const owedItems = prev.credits.filter(
          (c) => c.customerName === customerName && c.status !== 'paid',
        );
        if (owedItems.length === 0) return prev;
        const today = getTodayISO();
        let totalCollected = 0;
        const owedIds = new Set(owedItems.map((i) => i.id));
        const nextCredits = prev.credits.map((c) => {
          if (!owedIds.has(c.id)) return c;
          totalCollected += Math.max(0, c.totalAmount - c.paidAmount);
          return { ...c, paidAmount: c.totalAmount, status: 'paid' as const, paidAt: today };
        });

        const nextTransactions =
          logToIncome && totalCollected > 0
            ? [
                {
                  id: generateId('tx'),
                  type: 'income' as const,
                  title: `${customerName} ชำระบิลเซ็นของทั้งหมด (${owedItems.length} รายการ)`,
                  category: 'เก็บเงินเซ็นของ',
                  amount: totalCollected,
                  date: today,
                  time: getCurrentTimeHHMM(),
                },
                ...prev.transactions,
              ]
            : prev.transactions;

        showToast(
          `เคลียร์บิลของ ${customerName} ครบแล้ว +฿${totalCollected.toLocaleString('th-TH')}`,
          'emerald',
          prev,
        );

        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          credits: nextCredits,
          transactions: nextTransactions,
        };
      });
    },
    [showToast],
  );

  const deleteCredit = useCallback(
    (id: string) => {
      setState((prev) => {
        showToast('ลบรายการเซ็นของแล้ว', 'rose', prev);
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          credits: prev.credits.filter((c) => c.id !== id),
        };
      });
    },
    [showToast],
  );

  // --- Shelf Tracker ("ของรอวางขาย") ---
  const addShelfItem = useCallback(
    (input: Omit<ShelfItem, 'id' | 'status' | 'placedAt'> & { status?: ShelfItem['status'] }) => {
      const item: ShelfItem = {
        ...input,
        id: generateId('sh'),
        status: input.status ?? 'backstock',
      };
      setState((prev) => {
        showToast(`เพิ่ม "${item.name}" เข้ารายการรอวางขายแล้ว`, 'slate', prev);
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          shelfItems: [item, ...prev.shelfItems],
        };
      });
    },
    [showToast],
  );

  const addShelfItemsBulk = useCallback(
    (items: Array<Omit<ShelfItem, 'id' | 'status' | 'placedAt'>>) => {
      if (items.length === 0) return;
      setState((prev) => {
        const mapped: ShelfItem[] = items.map((it) => ({
          ...it,
          id: generateId('sh'),
          status: 'backstock',
        }));
        showToast(`ส่งสินค้า ${mapped.length} รายการเข้าของรอวางขายแล้ว`, 'emerald', prev);
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          shelfItems: [...mapped, ...prev.shelfItems],
        };
      });
    },
    [showToast],
  );

  const updateShelfItem = useCallback(
    (id: string, patch: Partial<Omit<ShelfItem, 'id'>>) => {
      setState((prev) => {
        showToast('อัปเดตข้อมูลสินค้าแล้ว', 'slate', prev);
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          shelfItems: prev.shelfItems.map((s) => (s.id === id ? { ...s, ...patch } : s)),
        };
      });
    },
    [showToast],
  );

  const toggleShelfStatus = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.shelfItems.find((s) => s.id === id);
        if (!target) return prev;
        const goingToShelf = target.status === 'backstock';
        const today = getTodayISO();
        const nextItems = prev.shelfItems.map((s) =>
          s.id === id
            ? {
                ...s,
                status: goingToShelf ? ('on_shelf' as const) : ('backstock' as const),
                placedAt: goingToShelf ? today : undefined,
              }
            : s,
        );
        showToast(
          goingToShelf
            ? `ย้าย "${target.name}" ขึ้นวางหน้าร้านแล้ว`
            : `ย้าย "${target.name}" กลับหลังร้านแล้ว`,
          goingToShelf ? 'emerald' : 'slate',
          prev,
        );
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          shelfItems: nextItems,
        };
      });
    },
    [showToast],
  );

  const deleteShelfItem = useCallback(
    (id: string) => {
      setState((prev) => {
        showToast('ลบรายการสินค้าแล้ว', 'rose', prev);
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          shelfItems: prev.shelfItems.filter((s) => s.id !== id),
        };
      });
    },
    [showToast],
  );

  // --- Shop Price Catalog ("คลังราคาสินค้า") ---
  const addCatalogProduct = useCallback(
    (input: Omit<CatalogProduct, 'id' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const existing = prev.catalog.find(
          (c) => c.name.trim().toLowerCase() === input.name.trim().toLowerCase(),
        );
        if (existing) {
          showToast(`อัปเดตราคา "${input.name}" ในคลังแล้ว`, 'slate', prev);
          return {
            ...prev,
            meta: { ...prev.meta, updatedAt: now },
            catalog: prev.catalog.map((c) =>
              c.id === existing.id ? { ...c, ...input, updatedAt: now } : c,
            ),
          };
        }
        showToast(`เพิ่ม "${input.name}" เข้าคลังราคาสินค้าแล้ว`, 'emerald', prev);
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: now },
          catalog: [{ ...input, id: generateId('cat'), updatedAt: now }, ...prev.catalog],
        };
      });
    },
    [showToast],
  );

  const upsertCatalogProducts = useCallback(
    (items: Array<Omit<CatalogProduct, 'id' | 'updatedAt'>>) => {
      if (items.length === 0) return;
      const now = new Date().toISOString();
      setState((prev) => {
        const nextCatalog = [...prev.catalog];
        for (const input of items) {
          const idx = nextCatalog.findIndex(
            (c) => c.name.trim().toLowerCase() === input.name.trim().toLowerCase(),
          );
          if (idx >= 0) {
            nextCatalog[idx] = {
              ...nextCatalog[idx],
              sellingPrice: input.sellingPrice > 0 ? input.sellingPrice : nextCatalog[idx].sellingPrice,
              costPrice: input.costPrice ?? nextCatalog[idx].costPrice,
              unit: input.unit || nextCatalog[idx].unit,
              category: input.category || nextCatalog[idx].category,
              updatedAt: now,
            };
          } else {
            nextCatalog.unshift({ ...input, id: generateId('cat'), updatedAt: now });
          }
        }
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: now },
          catalog: nextCatalog,
        };
      });
    },
    [],
  );

  const importCatalogBulk = useCallback(
    (rows: Array<Omit<CatalogProduct, 'id' | 'updatedAt'>>) => {
      if (rows.length === 0) return;
      const now = new Date().toISOString();
      setState((prev) => {
        const nextCatalog = [...prev.catalog];
        for (const input of rows) {
          const idx = nextCatalog.findIndex(
            (c) => c.name.trim().toLowerCase() === input.name.trim().toLowerCase(),
          );
          if (idx >= 0) nextCatalog[idx] = { ...nextCatalog[idx], ...input, updatedAt: now };
          else nextCatalog.unshift({ ...input, id: generateId('cat'), updatedAt: now });
        }
        showToast(`นำเข้าสินค้าเข้าคลัง ${rows.length} รายการแล้ว`, 'emerald', prev);
        return { ...prev, meta: { ...prev.meta, updatedAt: now }, catalog: nextCatalog };
      });
    },
    [showToast],
  );

  const updateCatalogProduct = useCallback(
    (id: string, patch: Partial<Omit<CatalogProduct, 'id'>>) => {
      const now = new Date().toISOString();
      setState((prev) => {
        showToast('แก้ไขข้อมูลสินค้าในคลังแล้ว', 'slate', prev);
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: now },
          catalog: prev.catalog.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: now } : c)),
        };
      });
    },
    [showToast],
  );

  const deleteCatalogProduct = useCallback(
    (id: string) => {
      setState((prev) => {
        showToast('ลบสินค้าออกจากคลังแล้ว', 'rose', prev);
        return {
          ...prev,
          meta: { ...prev.meta, updatedAt: new Date().toISOString() },
          catalog: prev.catalog.filter((c) => c.id !== id),
        };
      });
    },
    [showToast],
  );

  // --- Meta & Backup ---
  const updateMeta = useCallback(
    (patch: Partial<ShopMeta>) => {
      setState((prev) => ({
        ...prev,
        meta: { ...prev.meta, ...patch, updatedAt: new Date().toISOString() },
      }));
      showToast('บันทึกการตั้งค่าร้านเรียบร้อยแล้ว', 'emerald');
    },
    [showToast],
  );

  const importState = useCallback(
    (next: ShopState) => {
      setState((prev) => {
        showToast('นำเข้าข้อมูลสำรองเรียบร้อยแล้ว', 'emerald', prev);
        return {
          ...next,
          catalog: Array.isArray(next.catalog) ? next.catalog : [],
          meta: { ...next.meta, updatedAt: new Date().toISOString() },
        };
      });
    },
    [showToast],
  );

  const clearAllData = useCallback(() => {
    setState((prev) => {
      showToast('ล้างข้อมูลทั้งหมดเรียบร้อยแล้ว', 'amber', prev);
      return createEmptyRealState(prev.meta.shopName, prev.meta.dailyGoal);
    });
  }, [showToast]);

  // --- Derived Business Metrics ---
  const derived = useMemo(() => {
    const today = getTodayISO();
    const monthPrefix = today.slice(0, 7);

    let todayIncome = 0;
    let todayExpense = 0;
    let monthIncome = 0;
    let monthExpense = 0;
    let totalIncome = 0;
    let totalExpense = 0;

    const txByDate = new Map<string, { income: number; expense: number }>();

    for (const tx of state.transactions) {
      const bucket = txByDate.get(tx.date) ?? { income: 0, expense: 0 };
      if (tx.type === 'income') {
        totalIncome += tx.amount;
        bucket.income += tx.amount;
        if (tx.date === today) todayIncome += tx.amount;
        if (tx.date.startsWith(monthPrefix)) monthIncome += tx.amount;
      } else {
        totalExpense += tx.amount;
        bucket.expense += tx.amount;
        if (tx.date === today) todayExpense += tx.amount;
        if (tx.date.startsWith(monthPrefix)) monthExpense += tx.amount;
      }
      txByDate.set(tx.date, bucket);
    }

    const buildSeries = (days: 7 | 30): DailyChartPoint[] =>
      getDaysMeta(days).map((m) => {
        const b = txByDate.get(m.date) ?? { income: 0, expense: 0 };
        return { ...m, income: b.income, expense: b.expense, net: b.income - b.expense };
      });

    const daily7ChartData = buildSeries(7);
    const daily30ChartData = buildSeries(30);

    // Credit summaries
    const activeCredits = state.credits.filter((c) => c.status !== 'paid');
    const totalUnpaidCredit = activeCredits.reduce(
      (sum, c) => sum + Math.max(0, c.totalAmount - c.paidAmount),
      0,
    );

    const customerMap = new Map<string, CustomerCreditSummary>();
    for (const c of state.credits) {
      const existing = customerMap.get(c.customerName) ?? {
        customerName: c.customerName,
        phoneOrTag: c.phoneOrTag,
        totalOwed: 0,
        totalPaid: 0,
        unpaidCount: 0,
        items: [],
      };
      if (!existing.phoneOrTag && c.phoneOrTag) existing.phoneOrTag = c.phoneOrTag;
      if (c.status !== 'paid') {
        existing.totalOwed += Math.max(0, c.totalAmount - c.paidAmount);
        existing.unpaidCount += 1;
      }
      existing.totalPaid += c.paidAmount;
      existing.items.push(c);
      customerMap.set(c.customerName, existing);
    }
    const customerCreditSummaries = Array.from(customerMap.values()).sort(
      (a, b) => b.totalOwed - a.totalOwed,
    );
    const uniqueDebtorsCount = customerCreditSummaries.filter((c) => c.unpaidCount > 0).length;

    // Shelf items & Zone summaries
    const backstockItems = state.shelfItems.filter((s) => s.status === 'backstock');
    const onShelfItems = state.shelfItems.filter((s) => s.status === 'on_shelf');
    const urgentBackstockCount = backstockItems.filter((s) => s.priority === 'urgent').length;
    const shelfCompletionPct =
      state.shelfItems.length === 0
        ? 0
        : Math.round((onShelfItems.length / state.shelfItems.length) * 100);

    const zoneMap = new Map<string, { total: number; onShelf: number; backstock: number; urgent: number }>();
    for (const s of state.shelfItems) {
      const entry = zoneMap.get(s.shelfZone) ?? { total: 0, onShelf: 0, backstock: 0, urgent: 0 };
      entry.total += 1;
      if (s.status === 'on_shelf') entry.onShelf += 1;
      else {
        entry.backstock += 1;
        if (s.priority === 'urgent') entry.urgent += 1;
      }
      zoneMap.set(s.shelfZone, entry);
    }
    const zoneSummaries: ZoneSummary[] = Array.from(zoneMap.entries())
      .map(([zone, v]) => ({
        zone,
        ...v,
        pct: v.total > 0 ? Math.round((v.onShelf / v.total) * 100) : 0,
      }))
      .sort((a, b) => b.backstock - a.backstock || b.total - a.total);

    return {
      todayIncome,
      todayExpense,
      todayNet: todayIncome - todayExpense,
      monthIncome,
      monthExpense,
      monthNet: monthIncome - monthExpense,
      totalIncome,
      totalExpense,
      totalNet: totalIncome - totalExpense,
      activeCredits,
      unpaidCreditCount: activeCredits.length,
      totalUnpaidCredit,
      uniqueDebtorsCount,
      customerCreditSummaries,
      backstockItems,
      onShelfItems,
      urgentBackstockCount,
      shelfCompletionPct,
      zoneSummaries,
      daily7ChartData,
      daily30ChartData,
      dailyGoalPct:
        state.meta.dailyGoal > 0
          ? Math.min(100, Math.round((todayIncome / state.meta.dailyGoal) * 100))
          : 0,
    };
  }, [state]);

  const connectFirebaseSpark = useCallback(
    async (rawConfig: string): Promise<{ ok: boolean; error?: string }> => {
      const parsed = parseFirebaseConfigInput(rawConfig);
      if (!parsed.ok) return { ok: false, error: parsed.error };
      const authRes = await signInFirebaseSpark(parsed.config);
      if (!authRes.ok) return { ok: false, error: authRes.error };
      saveFirebaseSparkConfig(parsed.config);
      setFirebaseConfig(parsed.config);
      showToast('เชื่อมต่อ Firebase Spark และเข้าสู่ระบบแล้ว', 'emerald');
      return { ok: true };
    },
    [showToast],
  );

  const syncCloudNow = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!firebaseConfig) return { ok: false, error: 'ยังไม่ได้ตั้งค่า Firebase Spark' };
    setCloudStatus((prev) => ({ ...prev, syncing: true, error: null }));
    const res = await pushShopStateToFirebase(firebaseConfig, stateRef.current);
    if (res.ok) {
      setCloudStatus((prev) => ({ ...prev, syncing: false, lastSyncedAt: res.updatedAt, error: null }));
      showToast('ซิงก์ข้อมูลขึ้น Firebase Spark แล้ว', 'emerald');
      return { ok: true };
    }
    setCloudStatus((prev) => ({ ...prev, syncing: false, error: res.error }));
    return { ok: false, error: res.error };
  }, [firebaseConfig, showToast]);

  const disconnectFirebaseSpark = useCallback(async () => {
    await signOutFirebaseSpark();
    clearFirebaseSparkConfig();
    setFirebaseConfig(null);
    setCloudStatus(INITIAL_CLOUD_STATUS);
    appendAuditLog('ตัดการเชื่อมต่อ Firebase Spark', 'กลับไปเก็บข้อมูลเฉพาะในเครื่องนี้', 'info');
    showToast('ตัดการเชื่อมต่อคลาวด์แล้ว (ข้อมูลในเครื่องยังอยู่ครบ)', 'slate');
  }, [showToast]);

  return {
    state,
    derived,
    toast,
    dismissToast,
    undoLastAction,
    cloudStatus,
    firebaseConfig,
    connectFirebaseSpark,
    syncCloudNow,
    disconnectFirebaseSpark,
    addTransaction,
    importTransactionsBulk,
    updateTransaction,
    deleteTransaction,
    addCredit,
    addCreditsBulk,
    updateCredit,
    updateCreditNote,
    recordCreditPayment,
    settleCreditFull,
    settleAllCustomerCredits,
    deleteCredit,
    addShelfItem,
    addShelfItemsBulk,
    updateShelfItem,
    toggleShelfStatus,
    deleteShelfItem,
    addCatalogProduct,
    upsertCatalogProducts,
    importCatalogBulk,
    updateCatalogProduct,
    deleteCatalogProduct,
    updateMeta,
    importState,
    clearAllData,
  };
}
