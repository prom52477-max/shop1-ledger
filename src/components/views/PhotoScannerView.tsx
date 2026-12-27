import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpenCheck,
  Boxes,
  Camera,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Loader2,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  SHELF_CATEGORIES,
  SHELF_ZONES,
  type CatalogProduct,
  type CreditDraft,
  type CreditEntry,
  type CreditScanItem,
  type NoteSheetPayload,
  type ScanLineItem,
  type ScanMode,
  type ShelfItem,
  type Transaction,
} from '../../types/shop';
import {
  COLAB_NOTEBOOK_URL,
  GEMINI_MODELS,
  analyzeCreditPhoto,
  analyzeProductImage,
  compressImageToBase64,
  loadAiProvider,
  loadColabPin,
  loadColabUrl,
  loadGeminiApiKey,
  loadGeminiModel,
  saveAiProvider,
  saveColabPin,
  saveColabUrl,
  saveGeminiApiKey,
  saveGeminiModel,
  testColabConnection,
  testGeminiConnection,
  type AiVisionProvider,
  type CompressedImage,
  type GeminiVisionModel,
} from '../../utils/aiVision';
import {
  exportCatalogCSV,
  formatBaht,
  generateId,
  getCurrentTimeHHMM,
  getTodayISO,
  parseCatalogCSV,
} from '../../utils/format';
import { buildCheckoutNotePayload, buildCreditScanNotePayload } from '../../utils/pastelNotePdf';
import { appendAuditLog, useSubmitGuard, validateColabHttpsUrl } from '../../utils/security';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Modal } from '../ui/Modal';
import { StatusBadge, type BadgeTone } from '../ui/StatusBadge';

type VatMode = 'none' | 'add7' | 'included7';
type SubTab = 'scan' | 'catalog';

interface PhotoScannerViewProps {
  shopName: string;
  catalog: CatalogProduct[];
  existingCustomers: string[];
  initialMode?: ScanMode;
  modeSignal?: number;
  onAddTransaction: (payload: Omit<Transaction, 'id'>) => void;
  onOpenCreditWithDraft: (draft: CreditDraft) => void;
  onAddCreditsBulk: (
    entries: Array<
      Omit<CreditEntry, 'id' | 'paidAmount' | 'status' | 'totalAmount'> & {
        totalAmount?: number;
      }
    >,
  ) => void;
  onAddShelfItemsBulk: (items: Array<Omit<ShelfItem, 'id' | 'status' | 'placedAt'>>) => void;
  onAddCatalogProduct: (item: Omit<CatalogProduct, 'id' | 'updatedAt'>) => void;
  onUpsertCatalogProducts: (items: Array<Omit<CatalogProduct, 'id' | 'updatedAt'>>) => void;
  onImportCatalogBulk: (items: Array<Omit<CatalogProduct, 'id' | 'updatedAt'>>) => void;
  onUpdateCatalogProduct: (id: string, patch: Partial<Omit<CatalogProduct, 'id'>>) => void;
  onDeleteCatalogProduct: (id: string) => void;
  onOpenNoteStudio: (payload: NoteSheetPayload) => void;
}

const PRICE_SOURCE_BADGE: Record<ScanLineItem['priceSource'], { label: string; tone: BadgeTone }> = {
  catalog: { label: 'ราคาคลังร้าน', tone: 'emerald' },
  image_label: { label: 'อ่านจากรูป', tone: 'blue' },
  receipt: { label: 'อ่านจากบิล', tone: 'blue' },
  suggested: { label: 'รอตรวจราคา', tone: 'amber' },
  manual: { label: 'กรอกเอง', tone: 'slate' },
};

const BANKNOTE_BUTTONS = [20, 50, 100, 500, 1000] as const;

export const PhotoScannerView: React.FC<PhotoScannerViewProps> = ({
  shopName,
  catalog,
  existingCustomers,
  initialMode = 'checkout',
  modeSignal = 0,
  onAddTransaction,
  onOpenCreditWithDraft,
  onAddCreditsBulk,
  onAddShelfItemsBulk,
  onAddCatalogProduct,
  onUpsertCatalogProducts,
  onImportCatalogBulk,
  onUpdateCatalogProduct,
  onDeleteCatalogProduct,
  onOpenNoteStudio,
}) => {
  const { runGuarded } = useSubmitGuard();
  const [subTab, setSubTab] = useState<SubTab>('scan');
  const [mode, setMode] = useState<ScanMode>(initialMode);

  useEffect(() => {
    setMode(initialMode);
    setSubTab('scan');
  }, [initialMode, modeSignal]);

  // Dual AI Provider config (Google Colab Free default + Gemini AI Studio fallback)
  const [provider, setProvider] = useState<AiVisionProvider>(() => loadAiProvider());
  const [colabUrl, setColabUrl] = useState<string>(() => loadColabUrl());
  const [colabPin, setColabPin] = useState<string>(() => loadColabPin());
  const [colabUrlDraft, setColabUrlDraft] = useState<string>(() => loadColabUrl());
  const [colabPinDraft, setColabPinDraft] = useState<string>(() => loadColabPin());
  const [showColabPin, setShowColabPin] = useState(false);

  const [apiKey, setApiKey] = useState<string>(() => loadGeminiApiKey());
  const [model, setModel] = useState<GeminiVisionModel>(() => loadGeminiModel());
  const [keyDraft, setKeyDraft] = useState<string>(() => loadGeminiApiKey());
  const [showGemKey, setShowGemKey] = useState(false);

  const [showKeyPanel, setShowKeyPanel] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [aiConnStatus, setAiConnStatus] = useState<{ ok: boolean; message: string } | null>(null);

  // Image & AI Scan state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const catalogCsvRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [image, setImage] = useState<CompressedImage | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<{ title: string; note: string } | null>(null);

  // Checkout / Receipt / Restock Cart state
  const [items, setItems] = useState<ScanLineItem[]>([]);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [discountVal, setDiscountVal] = useState('');
  const [discountType, setDiscountType] = useState<'thb' | 'pct'>('thb');
  const [vatMode, setVatMode] = useState<VatMode>('none');
  const [cashReceived, setCashReceived] = useState('');
  const [mName, setMName] = useState('');
  const [mQty, setMQty] = useState('1');
  const [mPrice, setMPrice] = useState('');
  const [mUnit, setMUnit] = useState('ชิ้น');

  // Photo-to-Credit-Book ("ถ่ายรูปบันทึกเซ็นของ") batch state
  const [creditScanItems, setCreditScanItems] = useState<CreditScanItem[]>([]);
  const [defaultCustomer, setDefaultCustomer] = useState('');
  const [creditSavedBanner, setCreditSavedBanner] = useState<{
    count: number;
    items: CreditScanItem[];
  } | null>(null);
  const [mcCustomer, setMcCustomer] = useState('');
  const [mcItem, setMcItem] = useState('');
  const [mcQty, setMcQty] = useState('1');
  const [mcPrice, setMcPrice] = useState('');
  const [mcNote, setMcNote] = useState('');

  // Catalog Management tab state
  const [catSearch, setCatSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [catCsvError, setCatCsvError] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cSell, setCSell] = useState('');
  const [cCost, setCCost] = useState('');
  const [cUnit, setCUnit] = useState('ชิ้น');
  const [cCategory, setCCategory] = useState<string>(SHELF_CATEGORIES[0]);
  const [editingCat, setEditingCat] = useState<CatalogProduct | null>(null);
  const [eName, setEName] = useState('');
  const [eSell, setESell] = useState('');
  const [eCost, setECost] = useState('');
  const [eUnit, setEUnit] = useState('ชิ้น');
  const [eCategory, setECategory] = useState<string>(SHELF_CATEGORIES[0]);

  const handleImageFile = async (file: File) => {
    setScanError(null);
    setAiSummary(null);
    try {
      const compressed = await compressImageToBase64(file);
      setImage(compressed);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'ไม่สามารถเปิดรูปภาพนี้ได้');
    }
  };

  useEffect(() => {
    if (subTab !== 'scan') return undefined;
    const onPaste = (e: ClipboardEvent) => {
      const list = e.clipboardData?.items;
      if (!list) return;
      for (let i = 0; i < list.length; i += 1) {
        const entry = list[i];
        if (entry.type.startsWith('image/')) {
          const file = entry.getAsFile();
          if (file) {
            e.preventDefault();
            void handleImageFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [subTab]);

  const handleSaveAndTestColab = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiConnStatus(null);
    const checked = validateColabHttpsUrl(colabUrlDraft);
    if (!checked.ok) {
      appendAuditLog('บล็อกลิงก์ Colab ไม่ปลอดภัย', colabUrlDraft.slice(0, 60), 'warn');
      setAiConnStatus({ ok: false, message: checked.error });
      return;
    }
    setTestingAi(true);
    saveAiProvider('colab');
    saveColabUrl(checked.url);
    saveColabPin(colabPinDraft);
    setProvider('colab');
    setColabUrl(checked.url);
    setColabPin(colabPinDraft.trim());
    const result = await testColabConnection(checked.url, colabPinDraft);
    setAiConnStatus(result);
    setTestingAi(false);
    if (result.ok) {
      window.setTimeout(() => setShowKeyPanel(false), 1100);
    }
  };

  const handleSaveAndTestGemini = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestingAi(true);
    setAiConnStatus(null);
    saveAiProvider('gemini');
    saveGeminiApiKey(keyDraft);
    saveGeminiModel(model);
    setProvider('gemini');
    setApiKey(keyDraft.trim());
    const result = await testGeminiConnection(keyDraft, model);
    setAiConnStatus(result);
    setTestingAi(false);
    if (result.ok) {
      window.setTimeout(() => setShowKeyPanel(false), 1100);
    }
  };

  const handleAnalyzeImage = async () => {
    if (!image || analyzing) return;
    if (provider === 'colab') {
      const liveUrl = colabUrl || loadColabUrl();
      if (!liveUrl) {
        setShowKeyPanel(true);
        setScanError('กรุณาใส่ลิงก์ Google Colab ฟรี (https://xxxx.trycloudflare.com) หรือสลับไปใช้ Gemini API');
        return;
      }
      const checked = validateColabHttpsUrl(liveUrl);
      if (!checked.ok) {
        appendAuditLog('บล็อกลิงก์ Colab ไม่ปลอดภัย', liveUrl.slice(0, 60), 'warn');
        setShowKeyPanel(true);
        setScanError(checked.error);
        return;
      }
    } else if (!(apiKey || loadGeminiApiKey())) {
      setShowKeyPanel(true);
      setScanError('กรุณาใส่ Gemini API Key ฟรีก่อนกดวิเคราะห์รูป หรือสลับใช้ Google Colab ฟรี');
      return;
    }

    setAnalyzing(true);
    setScanError(null);
    try {
      if (mode === 'credit_log') {
        const result = await analyzeCreditPhoto({
          provider,
          colabUrl: colabUrl || loadColabUrl(),
          colabPin: colabPin || loadColabPin(),
          apiKey: apiKey || loadGeminiApiKey(),
          model,
          base64: image.base64,
          mimeType: image.mimeType,
          catalog,
          existingCustomers,
          defaultCustomerName: defaultCustomer,
        });
        if (result.entries.length === 0) {
          setScanError('ไม่พบรายการเซ็นของในรูปภาพนี้ ลองถ่ายให้สว่างและชัดขึ้น หรือเพิ่มรายการเองด้านขวา');
        } else {
          setCreditScanItems((prev) => [...result.entries, ...prev]);
          setCreditSavedBanner(null);
          setAiSummary({ title: result.summaryTitle, note: result.aiNote });
        }
      } else {
        const result = await analyzeProductImage({
          provider,
          colabUrl: colabUrl || loadColabUrl(),
          colabPin: colabPin || loadColabPin(),
          apiKey: apiKey || loadGeminiApiKey(),
          model,
          base64: image.base64,
          mimeType: image.mimeType,
          mode,
          catalog,
        });
        if (result.items.length === 0) {
          setScanError('ไม่พบรายการสินค้าหรือราคาในรูปภาพนี้ ลองถ่ายให้ชัดขึ้น หรือเพิ่มรายการเองด้านขวา');
        } else {
          setItems((prev) => [...result.items, ...prev]);
          setAiSummary({ title: result.summaryTitle, note: result.aiNote });
          if (mode === 'receipt' && result.receiptDiscount > 0) {
            setDiscountType('thb');
            setDiscountVal(String(result.receiptDiscount));
          }
          if (mode === 'receipt' && result.receiptVatIncluded) {
            setVatMode('included7');
          }
        }
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการวิเคราะห์รูปภาพ');
    } finally {
      setAnalyzing(false);
    }
  };

  const addCatalogToCart = (product: CatalogProduct) => {
    if (mode === 'credit_log') {
      setCreditScanItems((prev) => [
        {
          id: generateId('crscan'),
          customerName: defaultCustomer.trim(),
          itemName: product.name,
          quantity: 1,
          unit: product.unit,
          unitPrice: product.sellingPrice,
          priceSource: 'catalog',
          matchedCatalogId: product.id,
          date: getTodayISO(),
          note: '',
        },
        ...prev,
      ]);
      setCreditSavedBanner(null);
      return;
    }

    setItems((prev) => {
      const existing = prev.find((it) => it.matchedCatalogId === product.id);
      if (existing) {
        return prev.map((it) => (it.id === existing.id ? { ...it, quantity: it.quantity + 1 } : it));
      }
      return [
        ...prev,
        {
          id: generateId('scan'),
          name: product.name,
          quantity: 1,
          unit: product.unit,
          unitPrice:
            mode === 'receipt' && product.costPrice !== undefined
              ? product.costPrice
              : product.sellingPrice,
          costPrice: product.costPrice,
          category: product.category,
          priceSource: 'catalog',
          matchedCatalogId: product.id,
          saveToCatalog: false,
        },
      ];
    });
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mName.trim()) return;
    const qty = Math.max(1, Number(mQty) || 1);
    const price = Number(mPrice);
    const safePrice = Number.isFinite(price) && price > 0 ? price : 0;
    setItems((prev) => [
      ...prev,
      {
        id: generateId('scan'),
        name: mName.trim(),
        quantity: qty,
        unit: mUnit.trim() || 'ชิ้น',
        unitPrice: safePrice,
        category: SHELF_CATEGORIES[0],
        priceSource: 'manual',
        saveToCatalog: safePrice > 0 && mode !== 'receipt',
      },
    ]);
    setMName('');
    setMQty('1');
    setMPrice('');
  };

  const handleManualCreditAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mcItem.trim()) return;
    const qty = Math.max(1, Number(mcQty) || 1);
    const price = Number(mcPrice);
    const safePrice = Number.isFinite(price) && price > 0 ? price : 0;
    setCreditScanItems((prev) => [
      {
        id: generateId('crscan'),
        customerName: mcCustomer.trim() || defaultCustomer.trim(),
        itemName: mcItem.trim(),
        quantity: qty,
        unit: 'ชิ้น',
        unitPrice: safePrice,
        priceSource: 'manual',
        date: getTodayISO(),
        note: mcNote.trim(),
      },
      ...prev,
    ]);
    setCreditSavedBanner(null);
    setMcItem('');
    setMcQty('1');
    setMcPrice('');
    setMcNote('');
  };

  const updateLine = (id: string, patch: Partial<ScanLineItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };
  const removeLine = (id: string) => setItems((prev) => prev.filter((it) => it.id !== id));

  const updateCreditLine = (id: string, patch: Partial<CreditScanItem>) => {
    setCreditScanItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };
  const removeCreditLine = (id: string) => {
    setCreditScanItems((prev) => prev.filter((it) => it.id !== id));
  };

  const fillBlankCustomerNames = () => {
    const clean = defaultCustomer.trim();
    if (!clean) return;
    setCreditScanItems((prev) =>
      prev.map((it) => (it.customerName.trim() ? it : { ...it, customerName: clean })),
    );
  };

  const creditTotals = useMemo(() => {
    const customers = new Set(creditScanItems.map((it) => it.customerName.trim()).filter(Boolean)).size;
    const total = creditScanItems.reduce(
      (s, it) => s + Math.max(1, it.quantity) * Math.max(0, it.unitPrice),
      0,
    );
    return { customers, total: Math.round(total * 100) / 100 };
  }, [creditScanItems]);

  const handleSaveCreditBatch = () => {
    void runGuarded('save-credit-batch', () => {
      if (creditScanItems.length === 0) return;
      const missingCustomer = creditScanItems.some((it) => !it.customerName.trim());
      if (missingCustomer) {
        setScanError('กรุณากรอกชื่อลูกค้าให้ครบทุกรายการก่อนบันทึก (ช่องสีเหลืองคือรายการที่ยังไม่มีชื่อ)');
        return;
      }
      const zeroPrice = creditScanItems.some((it) => it.unitPrice <= 0);
      if (zeroPrice) {
        setScanError('กรุณาระบุราคาต่อหน่วยให้มากกว่า 0 บาททุกรายการก่อนบันทึก');
        return;
      }
      setScanError(null);
      const snapshot = [...creditScanItems];
      onAddCreditsBulk(
        snapshot.map((it) => ({
          customerName: it.customerName.trim(),
          phoneOrTag: it.phoneOrTag?.trim() || undefined,
          itemName: it.itemName.trim(),
          quantity: Math.max(1, it.quantity),
          unitPrice: it.unitPrice,
          note: it.note.trim(),
          date: it.date || getTodayISO(),
          dueDate: it.dueDate || undefined,
        })),
      );
      setCreditSavedBanner({ count: snapshot.length, items: snapshot });
      setCreditScanItems([]);
    });
  };

  const calc = useMemo(() => {
    const subtotal = items.reduce(
      (sum, it) => sum + Math.max(0, it.quantity) * Math.max(0, it.unitPrice),
      0,
    );
    const rawDisc = Number(discountVal);
    const discAmount =
      Number.isFinite(rawDisc) && rawDisc > 0
        ? discountType === 'pct'
          ? Math.min(subtotal, (subtotal * Math.min(100, rawDisc)) / 100)
          : Math.min(subtotal, rawDisc)
        : 0;
    const afterDiscount = Math.max(0, subtotal - discAmount);
    const vatAmount =
      vatMode === 'add7'
        ? afterDiscount * 0.07
        : vatMode === 'included7'
          ? (afterDiscount * 7) / 107
          : 0;
    const grandTotal = vatMode === 'add7' ? afterDiscount + vatAmount : afterDiscount;
    const round2 = (n: number) => Math.round(n * 100) / 100;

    let costTotal = 0;
    let hasCost = false;
    for (const it of items) {
      if (it.costPrice !== undefined && it.costPrice >= 0) {
        hasCost = true;
        costTotal += it.quantity * it.costPrice;
      }
    }
    const estProfit = hasCost ? afterDiscount - costTotal : null;
    const cash = Number(cashReceived);
    const hasCashInput = cashReceived.trim().length > 0 && Number.isFinite(cash) && cash >= 0;
    const change = hasCashInput ? cash - grandTotal : 0;

    return {
      subtotal: round2(subtotal),
      discAmount: round2(discAmount),
      afterDiscount: round2(afterDiscount),
      vatAmount: round2(vatAmount),
      grandTotal: round2(grandTotal),
      estProfit: estProfit !== null ? round2(estProfit) : null,
      hasCashInput,
      change: round2(change),
    };
  }, [items, discountVal, discountType, vatMode, cashReceived]);

  const saveMarkedToCatalog = () => {
    const toSave = items
      .filter((it) => it.saveToCatalog && it.name.trim() && it.unitPrice > 0)
      .map((it) => ({
        name: it.name.trim(),
        sellingPrice: it.unitPrice,
        costPrice: mode === 'receipt' ? it.unitPrice : it.costPrice,
        unit: it.unit || 'ชิ้น',
        category: it.category || SHELF_CATEGORIES[0],
      }));
    if (toSave.length > 0) onUpsertCatalogProducts(toSave);
  };

  const resetCart = () => {
    setItems([]);
    setDiscountVal('');
    setVatMode('none');
    setCashReceived('');
    setAiSummary(null);
  };

  const handleSaveAsIncome = () => {
    void runGuarded('save-income', () => {
      if (items.length === 0 || calc.grandTotal <= 0) return;
      saveMarkedToCatalog();
      const summaryText = items
        .map((it) => `${it.name} x${it.quantity}`)
        .slice(0, 3)
        .join(', ');
      const title =
        items.length > 3
          ? `ขายสินค้า (${summaryText} +อีก ${items.length - 3})`
          : `ขายสินค้า (${summaryText})`;
      const detailNote = items
        .map((it) => `${it.name} ${it.quantity} ${it.unit} × ${formatBaht(it.unitPrice)}`)
        .join(' | ');
      onAddTransaction({
        type: 'income',
        title,
        category: 'ขายหน้าร้าน',
        amount: calc.grandTotal,
        date: getTodayISO(),
        time: getCurrentTimeHHMM(),
        note:
          calc.discAmount > 0
            ? `${detailNote} (ส่วนลด ${formatBaht(calc.discAmount)})`
            : detailNote,
      });
      resetCart();
    });
  };

  const handleSendToCredit = () => {
    if (items.length === 0 || calc.grandTotal <= 0) return;
    saveMarkedToCatalog();
    const itemName = items.map((it) => `${it.name} x${it.quantity}`).join(', ');
    const detailNote = items
      .map((it) => `${it.name} ${it.quantity} ${it.unit} (${formatBaht(it.quantity * it.unitPrice)})`)
      .join(' + ');
    onOpenCreditWithDraft({
      itemName,
      quantity: 1,
      unitPrice: calc.grandTotal,
      note: `ยังไม่จ่ายค่า: ${detailNote}${calc.discAmount > 0 ? ` (ลดแล้ว ${formatBaht(calc.discAmount)})` : ''}`,
    });
  };

  const handleSaveAsExpense = (alsoRestock: boolean) => {
    void runGuarded('save-expense', () => {
      if (items.length === 0 || calc.grandTotal <= 0) return;
      saveMarkedToCatalog();
      const summaryText = items
        .map((it) => `${it.name} x${it.quantity}`)
        .slice(0, 3)
        .join(', ');
      const title = aiSummary?.title || `ซื้อของเข้าร้าน (${summaryText})`;
      const detailNote = items
        .map((it) => `${it.name} ${it.quantity} ${it.unit} × ${formatBaht(it.unitPrice)}`)
        .join(' | ');
      onAddTransaction({
        type: 'expense',
        title,
        category: 'รับของเข้าร้าน',
        amount: calc.grandTotal,
        date: getTodayISO(),
        time: getCurrentTimeHHMM(),
        note: detailNote,
      });
      if (alsoRestock) {
        onAddShelfItemsBulk(
          items.map((it) => ({
            name: it.name,
            category: it.category || SHELF_CATEGORIES[0],
            quantity: Math.max(1, it.quantity),
            unit: it.unit || 'ชิ้น',
            shelfZone: SHELF_ZONES[0],
            priority: 'normal',
            note: it.note || `รับเข้าจากบิลวันที่ ${getTodayISO()}`,
            addedDate: getTodayISO(),
          })),
        );
      }
      resetCart();
    });
  };

  const handleSendToShelfOnly = () => {
    void runGuarded('save-shelf', () => {
      if (items.length === 0) return;
      saveMarkedToCatalog();
      onAddShelfItemsBulk(
        items.map((it) => ({
          name: it.name,
          category: it.category || SHELF_CATEGORIES[0],
          quantity: Math.max(1, it.quantity),
          unit: it.unit || 'ชิ้น',
          shelfZone: SHELF_ZONES[0],
          priority: 'normal',
          note: it.note || (it.unitPrice > 0 ? `ราคา ${formatBaht(it.unitPrice)}/${it.unit}` : undefined),
          addedDate: getTodayISO(),
        })),
      );
      resetCart();
    });
  };

  const quickCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return catalog
      .filter((c) => (!q ? true : c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)))
      .slice(0, 18);
  }, [catalog, catalogSearch]);

  const filteredCatalog = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    return catalog
      .filter((c) => (catFilter === 'all' ? true : c.category === catFilter))
      .filter((c) =>
        !q
          ? true
          : c.name.toLowerCase().includes(q) ||
            c.category.toLowerCase().includes(q) ||
            (c.barcode ?? '').toLowerCase().includes(q),
      );
  }, [catalog, catFilter, catSearch]);

  const handleAddCatalogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sell = Number(cSell);
    if (!cName.trim() || !Number.isFinite(sell) || sell <= 0) return;
    const costRaw = cCost.trim() ? Number(cCost) : undefined;
    const costPrice = costRaw !== undefined && Number.isFinite(costRaw) && costRaw >= 0 ? costRaw : undefined;
    onAddCatalogProduct({
      name: cName.trim(),
      sellingPrice: sell,
      costPrice,
      unit: cUnit.trim() || 'ชิ้น',
      category: cCategory,
    });
    setCName('');
    setCSell('');
    setCCost('');
  };

  const openEditCatalog = (p: CatalogProduct) => {
    setEditingCat(p);
    setEName(p.name);
    setESell(String(p.sellingPrice));
    setECost(p.costPrice !== undefined ? String(p.costPrice) : '');
    setEUnit(p.unit);
    setECategory(p.category);
  };

  const submitEditCatalog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat) return;
    const sell = Number(eSell);
    if (!eName.trim() || !Number.isFinite(sell) || sell <= 0) return;
    const costRaw = eCost.trim() ? Number(eCost) : undefined;
    onUpdateCatalogProduct(editingCat.id, {
      name: eName.trim(),
      sellingPrice: sell,
      costPrice: costRaw !== undefined && Number.isFinite(costRaw) && costRaw >= 0 ? costRaw : undefined,
      unit: eUnit.trim() || 'ชิ้น',
      category: eCategory,
    });
    setEditingCat(null);
  };

  const handleCatalogCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCatCsvError(null);
    try {
      const rows = parseCatalogCSV(await file.text());
      onImportCatalogBulk(rows);
    } catch (err) {
      setCatCsvError(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ CSV คลังสินค้าได้');
    } finally {
      e.target.value = '';
    }
  };

  const aiReady = provider === 'colab' ? Boolean(colabUrl) : Boolean(apiKey);

  return (
    <div className="space-y-5">
      <datalist id="shop1-known-customers">
        {existingCustomers.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {/* Top Sub-Tab & 4-Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-[#F1F5F9] p-0.5 border border-[#E2E8F0]">
          {(
            [
              ['scan', 'สแกนรูปและคิดราคา'],
              ['catalog', `คลังราคาสินค้า (${catalog.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={[
                'relative px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md cursor-pointer transition-colors tabular-nums',
                subTab === id ? 'text-[#0F172A]' : 'text-[#64748B] hover:text-[#0F172A]',
              ].join(' ')}
            >
              {subTab === id && (
                <motion.span
                  layoutId="scanner-subtab-pill"
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 bg-white rounded-md shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                />
              )}
              <span className="relative z-10">{label}</span>
            </button>
          ))}
        </div>

        {subTab === 'scan' && (
          <div className="inline-flex rounded-lg bg-[#F1F5F9] p-0.5 border border-[#E2E8F0] overflow-x-auto max-w-full">
            {(
              [
                ['checkout', 'คิดเงินหน้าร้าน'],
                ['credit_log', 'ถ่ายรูปบันทึกเซ็นของ'],
                ['receipt', 'อ่านบิลซื้อของ'],
                ['restock', 'รับของเข้าหลังร้าน'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setScanError(null);
                  setAiSummary(null);
                }}
                className={[
                  'px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap transition-colors',
                  mode === m
                    ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-[#64748B] hover:text-[#0F172A]',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {subTab === 'scan' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: AI Config (Google Colab Free + Gemini) + Image Dropzone + Catalog Picker */}
          <div className="lg:col-span-5 space-y-4">
            <Card padding="sm" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={[
                      'w-2 h-2 rounded-full shrink-0',
                      aiReady ? 'bg-[#059669]' : 'bg-[#D97706]',
                    ].join(' ')}
                  />
                  <span className="text-xs font-medium text-[#0F172A] truncate">
                    {provider === 'colab'
                      ? aiReady
                        ? 'Google Colab GPU ฟรี พร้อมอ่านรูป'
                        : 'ยังไม่ได้ตั้งค่าลิงก์ Google Colab ฟรี'
                      : aiReady
                        ? `Gemini AI พร้อมอ่านรูป (${model})`
                        : 'ยังไม่ได้ตั้งค่า Gemini API Key'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowKeyPanel((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer shrink-0"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {showKeyPanel ? 'ซ่อน' : aiReady ? 'ตั้งค่า AI' : 'เชื่อมต่อ AI'}
                </button>
              </div>

              {showKeyPanel && (
                <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-3 text-xs">
                  <div className="inline-flex w-full rounded-md bg-[#E2E8F0]/70 p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProvider('colab');
                        saveAiProvider('colab');
                        setAiConnStatus(null);
                      }}
                      className={[
                        'flex-1 py-1 rounded text-[11px] font-semibold cursor-pointer',
                        provider === 'colab' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]',
                      ].join(' ')}
                    >
                      Google Colab ฟรี (แนะนำ)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProvider('gemini');
                        saveAiProvider('gemini');
                        setAiConnStatus(null);
                      }}
                      className={[
                        'flex-1 py-1 rounded text-[11px] font-semibold cursor-pointer',
                        provider === 'gemini' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]',
                      ].join(' ')}
                    >
                      Gemini API ฟรี
                    </button>
                  </div>

                  {provider === 'colab' ? (
                    <form onSubmit={handleSaveAndTestColab} className="space-y-2.5">
                      <p className="text-[#475569] leading-relaxed">
                        เปิดสมุด{' '}
                        <a
                          href={COLAB_NOTEBOOK_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#2563EB] font-semibold hover:underline inline-flex items-center gap-0.5"
                        >
                          Google Colab T4 GPU ฟรี
                          <ExternalLink className="w-3 h-3" />
                        </a>{' '}
                        -&gt; กด Run all -&gt; คัดลอกลิงก์ HTTPS และรหัส PIN มาวาง (฿0 ค่า API)
                      </p>
                      <input
                        type="url"
                        value={colabUrlDraft}
                        onChange={(e) => setColabUrlDraft(e.target.value)}
                        placeholder="https://xxxx.trycloudflare.com"
                        className="w-full h-9 px-3 rounded-lg bg-white border border-[#CBD5E1] text-xs focus:border-[#2563EB] focus:outline-none"
                      />
                      <div className="relative">
                        <input
                          type={showColabPin ? 'text' : 'password'}
                          value={colabPinDraft}
                          onChange={(e) => setColabPinDraft(e.target.value)}
                          placeholder="รหัส PIN จาก Colab (ACCESS_PIN)"
                          className="w-full h-9 pl-3 pr-9 rounded-lg bg-white border border-[#CBD5E1] text-xs focus:border-[#2563EB] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowColabPin((v) => !v)}
                          aria-label={showColabPin ? 'ซ่อน PIN' : 'แสดง PIN'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                        >
                          {showColabPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      <div className="flex justify-end">
                        <Button variant="primary" size="sm" type="submit" disabled={testingAi}>
                          {testingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                          บันทึกและทดสอบ
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleSaveAndTestGemini} className="space-y-2.5">
                      <p className="text-[#475569] leading-relaxed">
                        ขอ Key ฟรีจาก{' '}
                        <a
                          href="https://aistudio.google.com/apikey"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#2563EB] font-medium hover:underline inline-flex items-center gap-0.5"
                        >
                          Google AI Studio
                          <ExternalLink className="w-3 h-3" />
                        </a>{' '}
                        (เก็บในเครื่องนี้เท่านั้น)
                      </p>
                      <div className="relative">
                        <input
                          type={showGemKey ? 'text' : 'password'}
                          value={keyDraft}
                          onChange={(e) => setKeyDraft(e.target.value)}
                          placeholder="AIza..."
                          className="w-full h-9 pl-3 pr-9 rounded-lg bg-white border border-[#CBD5E1] text-xs focus:border-[#2563EB] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowGemKey((v) => !v)}
                          aria-label={showGemKey ? 'ซ่อน Key' : 'แสดง Key'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                        >
                          {showGemKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      <select
                        value={model}
                        onChange={(e) => setModel(e.target.value as GeminiVisionModel)}
                        aria-label="เลือกโมเดล Gemini"
                        className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#CBD5E1] text-xs font-medium focus:border-[#2563EB] focus:outline-none"
                      >
                        {GEMINI_MODELS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label} — {m.note}
                          </option>
                        ))}
                      </select>
                      <div className="flex justify-end">
                        <Button variant="primary" size="sm" type="submit" disabled={testingAi}>
                          {testingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                          บันทึกและทดสอบ
                        </Button>
                      </div>
                    </form>
                  )}

                  {aiConnStatus && (
                    <p
                      className={[
                        'rounded-md px-2.5 py-1.5 font-medium',
                        aiConnStatus.ok
                          ? 'bg-[#ECFDF5] text-[#065F46]'
                          : 'bg-[#FEF2F2] text-[#991B1B]',
                      ].join(' ')}
                    >
                      {aiConnStatus.message}
                    </p>
                  )}
                </div>
              )}
            </Card>

            {/* Upload / Camera Dropzone */}
            <Card padding="sm" className="space-y-3">
              {!image ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleImageFile(file);
                  }}
                  className={[
                    'rounded-xl border-2 border-dashed p-6 text-center transition-colors space-y-3',
                    dragActive ? 'border-[#2563EB] bg-[#EFF6FF]' : 'border-[#CBD5E1] bg-[#F8FAFC]',
                  ].join(' ')}
                >
                  <div className="w-11 h-11 rounded-full bg-white border border-[#E2E8F0] mx-auto flex items-center justify-center">
                    <Camera className="w-5 h-5 text-[#475569]" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#0F172A]">
                      {mode === 'credit_log'
                        ? 'ถ่ายรูปสมุดเซ็นของ กระดาษจดหนี้ หรือสินค้า'
                        : mode === 'receipt'
                          ? 'ถ่ายรูปหรือวางไฟล์ใบเสร็จ / บิลซื้อของ'
                          : mode === 'restock'
                            ? 'ถ่ายรูปสินค้า / ลังที่รับเข้าหลังร้าน'
                            : 'ถ่ายรูปสินค้าหน้าร้านเพื่อคิดราคา'}
                    </p>
                    <p className="text-xs text-[#64748B] mt-1">
                      รองรับ JPEG/PNG/WebP/HEIC สูงสุด 15 MB หรือกด Ctrl+V วางรูปได้ทันที
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <Button variant="primary" size="sm" onClick={() => cameraInputRef.current?.click()}>
                      <Camera className="w-3.5 h-3.5" />
                      ถ่ายรูปจากกล้อง
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
                      <Upload className="w-3.5 h-3.5" />
                      เลือกรูปภาพ
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#0F172A]">
                    <img
                      src={image.dataUrl}
                      alt="รูปภาพสินค้าที่รอวิเคราะห์"
                      className="w-full max-h-[260px] object-contain mx-auto"
                    />
                    {analyzing && (
                      <div className="absolute inset-0 bg-[#0F172A]/40 flex flex-col items-center justify-center">
                        <motion.div
                          className="absolute inset-x-0 h-0.5 bg-[#38BDF8] shadow-[0_0_12px_#38BDF8]"
                          initial={{ top: '8%' }}
                          animate={{ top: ['8%', '92%', '8%'] }}
                          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                        />
                        <div className="relative z-10 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0F172A]/90 text-white text-xs font-medium">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          กำลังอ่านรูปภาพด้วย AI...
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      size="md"
                      onClick={handleAnalyzeImage}
                      disabled={analyzing}
                      className="flex-1"
                    >
                      {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                      {analyzing
                        ? 'กำลังวิเคราะห์...'
                        : mode === 'credit_log'
                          ? 'อ่านรายชื่อและรายการเซ็นของ'
                          : 'วิเคราะห์รูปและคำนวณราคา'}
                    </Button>
                    <Button variant="secondary" size="md" onClick={() => fileInputRef.current?.click()} disabled={analyzing}>
                      เปลี่ยนรูป
                    </Button>
                    <Button
                      variant="ghost"
                      size="md"
                      onClick={() => {
                        setImage(null);
                        setScanError(null);
                      }}
                      disabled={analyzing}
                      aria-label="ลบรูปภาพ"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImageFile(f);
                  e.target.value = '';
                }}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImageFile(f);
                  e.target.value = '';
                }}
              />

              {scanError && (
                <p className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                  {scanError}
                </p>
              )}

              {aiSummary && (
                <div className="rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-2 text-xs text-[#1E3A8A] space-y-0.5">
                  <p className="font-semibold">{aiSummary.title}</p>
                  {aiSummary.note && <p className="text-[#1E40AF] leading-relaxed">{aiSummary.note}</p>}
                </div>
              )}
            </Card>

            {/* Quick Pick from Shop Price Catalog */}
            <Card padding="sm" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-[#0F172A]">กดเลือกจากคลังราคาสินค้า</h2>
                <button
                  type="button"
                  onClick={() => setSubTab('catalog')}
                  className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                >
                  จัดการคลัง ({catalog.length})
                </button>
              </div>
              {catalog.length === 0 ? (
                <p className="text-xs text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3 leading-relaxed">
                  ยังไม่มีราคาสินค้าในคลัง เพิ่มราคาจริงไว้ในแท็บ &ldquo;คลังราคาสินค้า&rdquo; เพื่อให้ AI จับคู่ราคาได้แม่นยำ 100%
                </p>
              ) : (
                <>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={catalogSearch}
                      onChange={(e) => setCatalogSearch(e.target.value)}
                      placeholder="ค้นหาสินค้าในคลัง..."
                      className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs focus:bg-white focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div className="max-h-[200px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
                    {quickCatalog.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => addCatalogToCart(p)}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-left cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#0F172A] truncate">{p.name}</p>
                          <p className="text-[11px] text-[#64748B]">{p.category} · /{p.unit}</p>
                        </div>
                        <span className="text-xs font-semibold text-[#059669] tabular-nums shrink-0">
                          {formatBaht(mode === 'receipt' && p.costPrice !== undefined ? p.costPrice : p.sellingPrice)}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </Card>
          </div>

          {/* RIGHT: Credit Photo Batch Review OR Cart & Calculator */}
          <div className="lg:col-span-7 space-y-4">
            {mode === 'credit_log' ? (
              <Card padding="none" className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
                  <div>
                    <h2 className="text-sm font-semibold text-[#0F172A]">
                      รายการเซ็นของที่จะบันทึก ({creditScanItems.length})
                    </h2>
                    <p className="text-[11px] text-[#64748B]">ตรวจชื่อลูกค้า ราคา และโน๊ตค้างจ่ายก่อนกดบันทึกเข้าสมุดเซ็นของ</p>
                  </div>
                  {creditScanItems.length > 0 && (
                    <Button variant="ghost" size="sm" onClick={() => setCreditScanItems([])}>
                      <RotateCcw className="w-3.5 h-3.5" />
                      ล้างรายการ
                    </Button>
                  )}
                </div>

                <div className="p-3.5 border-b border-[#E2E8F0] flex flex-wrap gap-2 items-center bg-white">
                  <input
                    type="text"
                    list="shop1-known-customers"
                    value={defaultCustomer}
                    onChange={(e) => setDefaultCustomer(e.target.value)}
                    placeholder="ชื่อลูกค้าหลัก (เช่น พี่สมชาย)"
                    className="flex-1 min-w-[180px] h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs focus:border-[#2563EB] focus:outline-none"
                  />
                  <Button variant="secondary" size="sm" onClick={fillBlankCustomerNames}>
                    ใส่ชื่อให้แถวที่ว่าง
                  </Button>
                </div>

                {creditScanItems.length === 0 ? (
                  <div className="px-5 py-10 text-center space-y-1">
                    <p className="text-sm font-medium text-[#334155]">ยังไม่มีรายการเซ็นของ</p>
                    <p className="text-xs text-[#64748B]">
                      ถ่ายรูปสมุดจดหนี้ให้ AI อ่าน กดเลือกสินค้าจากคลัง หรือพิมพ์เพิ่มเองด้านล่างได้เลย
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#F1F5F9] max-h-[340px] overflow-y-auto">
                    {creditScanItems.map((it) => (
                      <div key={it.id} className="p-3.5 space-y-2">
                        <div className="grid grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            list="shop1-known-customers"
                            value={it.customerName}
                            onChange={(e) => updateCreditLine(it.id, { customerName: e.target.value })}
                            placeholder="ระบุชื่อลูกค้า"
                            className={[
                              'col-span-5 h-8 px-2.5 rounded-md border text-xs font-semibold focus:border-[#2563EB] focus:outline-none',
                              !it.customerName.trim()
                                ? 'border-[#F59E0B] bg-[#FFFBEB]'
                                : 'border-[#E2E8F0] bg-white',
                            ].join(' ')}
                          />
                          <input
                            type="text"
                            value={it.itemName}
                            onChange={(e) => updateCreditLine(it.id, { itemName: e.target.value })}
                            placeholder="ชื่อสินค้า"
                            className="col-span-6 h-8 px-2.5 rounded-md border border-[#E2E8F0] text-xs font-medium focus:border-[#2563EB] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => removeCreditLine(it.id)}
                            aria-label="ลบรายการ"
                            className="col-span-1 flex items-center justify-center p-1.5 rounded text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="number"
                            min="1"
                            value={it.quantity}
                            onChange={(e) =>
                              updateCreditLine(it.id, { quantity: Math.max(1, Number(e.target.value) || 1) })
                            }
                            aria-label="จำนวน"
                            className="w-16 h-8 px-2 rounded-md border border-[#CBD5E1] text-xs font-semibold text-center tabular-nums"
                          />
                          <span className="text-xs text-[#64748B]">× ฿</span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={it.unitPrice || ''}
                            onChange={(e) =>
                              updateCreditLine(it.id, {
                                unitPrice: Math.max(0, Number(e.target.value) || 0),
                                priceSource: 'manual',
                              })
                            }
                            placeholder="0"
                            aria-label="ราคาต่อหน่วย"
                            className="w-20 h-8 px-2 rounded-md border border-[#CBD5E1] text-xs font-semibold tabular-nums"
                          />
                          {it.unitPrice === 0 && it.suggestedPrice !== undefined && (
                            <button
                              type="button"
                              onClick={() =>
                                updateCreditLine(it.id, {
                                  unitPrice: it.suggestedPrice!,
                                  priceSource: 'suggested',
                                })
                              }
                              className="px-2 py-0.5 rounded bg-[#FFFBEB] border border-[#FDE68A] text-[11px] font-medium text-[#92400E] cursor-pointer"
                            >
                              ใช้ราคาประมาณ {formatBaht(it.suggestedPrice)}
                            </button>
                          )}
                          <input
                            type="text"
                            value={it.note}
                            onChange={(e) => updateCreditLine(it.id, { note: e.target.value })}
                            placeholder="โน๊ตค้างจ่าย เช่น นัดจ่ายวันศุกร์"
                            className="flex-1 min-w-[140px] h-8 px-2.5 rounded-md border border-[#FDE68A] bg-[#FFFBEB] text-xs"
                          />
                          <span className="text-xs font-semibold text-[#0F172A] tabular-nums ml-auto">
                            {formatBaht(it.quantity * it.unitPrice)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={handleManualCreditAdd}
                  className="p-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] grid grid-cols-12 gap-2"
                >
                  <input
                    type="text"
                    list="shop1-known-customers"
                    value={mcCustomer}
                    onChange={(e) => setMcCustomer(e.target.value)}
                    placeholder="ชื่อลูกค้า"
                    className="col-span-3 h-8 px-2.5 rounded-lg bg-white border border-[#CBD5E1] text-xs"
                  />
                  <input
                    type="text"
                    value={mcItem}
                    onChange={(e) => setMcItem(e.target.value)}
                    placeholder="ของที่เซ็น"
                    required
                    className="col-span-3 h-8 px-2.5 rounded-lg bg-white border border-[#CBD5E1] text-xs"
                  />
                  <input
                    type="number"
                    min="1"
                    value={mcQty}
                    onChange={(e) => setMcQty(e.target.value)}
                    aria-label="จำนวน"
                    className="col-span-1 h-8 px-1.5 rounded-lg bg-white border border-[#CBD5E1] text-xs tabular-nums text-center"
                  />
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={mcPrice}
                    onChange={(e) => setMcPrice(e.target.value)}
                    placeholder="ราคา"
                    className="col-span-2 h-8 px-2 rounded-lg bg-white border border-[#CBD5E1] text-xs tabular-nums"
                  />
                  <input
                    type="text"
                    value={mcNote}
                    onChange={(e) => setMcNote(e.target.value)}
                    placeholder="โน๊ต"
                    className="col-span-2 h-8 px-2 rounded-lg bg-white border border-[#CBD5E1] text-xs"
                  />
                  <Button variant="secondary" size="sm" type="submit" className="col-span-1">
                    <Plus className="w-3.5 h-3.5" />
                  </Button>
                </form>

                <div className="p-4 border-t border-[#E2E8F0] space-y-3 bg-white">
                  <div className="flex flex-wrap items-center justify-between text-sm">
                    <span className="text-[#475569]">
                      รวม {creditTotals.customers} คน · {creditScanItems.length} รายการ
                    </span>
                    <span className="text-xl font-semibold text-[#0F172A] tabular-nums">
                      {formatBaht(creditTotals.total)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="amber"
                      size="lg"
                      onClick={handleSaveCreditBatch}
                      disabled={creditScanItems.length === 0}
                      className="flex-1 min-w-[200px]"
                    >
                      <BookOpenCheck className="w-4 h-4" />
                      บันทึกลงสมุดเซ็นของ ({creditScanItems.length} รายการ)
                    </Button>
                    <Button
                      variant="emerald"
                      size="lg"
                      disabled={creditScanItems.length === 0}
                      onClick={() =>
                        onOpenNoteStudio(
                          buildCreditScanNotePayload({
                            shopName,
                            items: creditScanItems,
                          }),
                        )
                      }
                    >
                      <FileText className="w-4 h-4" />
                      สร้างไฟล์ PDF / รูปสวยๆ
                    </Button>
                  </div>
                  {creditSavedBanner && (
                    <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#065F46]">
                      <span className="font-medium">
                        บันทึกเรียบร้อย {creditSavedBanner.count} รายการลงสมุดเซ็นของแล้ว
                      </span>
                      <Button
                        variant="emerald"
                        size="sm"
                        onClick={() =>
                          onOpenNoteStudio(
                            buildCreditScanNotePayload({
                              shopName,
                              items: creditSavedBanner.items,
                            }),
                          )
                        }
                      >
                        <FileText className="w-3.5 h-3.5" />
                        สร้าง PDF สีพาสเทลจากรายการนี้
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            ) : (
              <>
                <Card padding="none" className="overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
                    <div>
                      <h2 className="text-sm font-semibold text-[#0F172A]">รายการสินค้า ({items.length})</h2>
                      <p className="text-[11px] text-[#64748B]">แก้จำนวนหรือราคาแต่ละชิ้นได้ทันที ยอดรวมคำนวณอัตโนมัติ</p>
                    </div>
                    {items.length > 0 && (
                      <Button variant="ghost" size="sm" onClick={resetCart}>
                        <RotateCcw className="w-3.5 h-3.5" />
                        ล้างรายการ
                      </Button>
                    )}
                  </div>

                  {items.length === 0 ? (
                    <div className="px-5 py-10 text-center space-y-1">
                      <p className="text-sm font-medium text-[#334155]">ยังไม่มีรายการคำนวณ</p>
                      <p className="text-xs text-[#64748B]">
                        อัปโหลดรูปให้ AI อ่าน กดเลือกสินค้าจากคลัง หรือพิมพ์เพิ่มเองด้านล่างได้เลย
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#F1F5F9]">
                      {items.map((it) => {
                        const badge = PRICE_SOURCE_BADGE[it.priceSource];
                        return (
                          <div key={it.id} className="p-3.5 sm:px-4 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={it.name}
                                onChange={(e) => updateLine(it.id, { name: e.target.value })}
                                className="flex-1 min-w-[140px] h-8 px-2.5 rounded-md border border-[#E2E8F0] text-sm font-medium text-[#0F172A]"
                              />
                              <StatusBadge tone={badge.tone} dot={false}>{badge.label}</StatusBadge>
                              <button
                                type="button"
                                onClick={() => removeLine(it.id)}
                                aria-label={`ลบ ${it.name}`}
                                className="p-1.5 rounded text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <div className="inline-flex items-center rounded-lg border border-[#CBD5E1] bg-white overflow-hidden">
                                  <button type="button" onClick={() => updateLine(it.id, { quantity: Math.max(1, it.quantity - 1) })} className="h-8 w-7 flex items-center justify-center hover:bg-[#F1F5F9] cursor-pointer">
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <input
                                    type="number"
                                    min="1"
                                    value={it.quantity}
                                    onChange={(e) => updateLine(it.id, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                                    className="w-11 h-8 text-center text-xs font-semibold tabular-nums focus:outline-none"
                                  />
                                  <button type="button" onClick={() => updateLine(it.id, { quantity: it.quantity + 1 })} className="h-8 w-7 flex items-center justify-center hover:bg-[#F1F5F9] cursor-pointer">
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <span className="text-xs text-[#64748B]">{it.unit} × ฿</span>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={it.unitPrice || ''}
                                  onChange={(e) =>
                                    updateLine(it.id, {
                                      unitPrice: Math.max(0, Number(e.target.value) || 0),
                                      priceSource: it.matchedCatalogId ? 'catalog' : 'manual',
                                    })
                                  }
                                  className="w-20 h-8 px-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold tabular-nums"
                                />
                              </div>
                              <span className="text-sm font-semibold tabular-nums">
                                {formatBaht(it.quantity * it.unitPrice)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <form
                    onSubmit={handleManualAdd}
                    className="p-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] grid grid-cols-12 gap-2"
                  >
                    <input type="text" value={mName} onChange={(e) => setMName(e.target.value)} placeholder="เพิ่มรายการเอง..." required className="col-span-5 h-8 px-2.5 rounded-lg bg-white border border-[#CBD5E1] text-xs" />
                    <input type="number" min="1" value={mQty} onChange={(e) => setMQty(e.target.value)} className="col-span-2 h-8 px-2 rounded-lg bg-white border border-[#CBD5E1] text-xs tabular-nums" />
                    <input type="text" value={mUnit} onChange={(e) => setMUnit(e.target.value)} placeholder="หน่วย" className="hidden sm:block sm:col-span-1 h-8 px-1.5 rounded-lg bg-white border border-[#CBD5E1] text-xs" />
                    <input type="number" min="0" step="any" value={mPrice} onChange={(e) => setMPrice(e.target.value)} placeholder="ราคา" className="col-span-3 sm:col-span-2 h-8 px-2 rounded-lg bg-white border border-[#CBD5E1] text-xs tabular-nums" />
                    <Button variant="secondary" size="sm" type="submit" className="col-span-2">
                      <Plus className="w-3.5 h-3.5" /> เพิ่ม
                    </Button>
                  </form>
                </Card>

                <Card padding="md" className="space-y-4">
                  <div className="space-y-2.5 text-sm">
                    <div className="flex justify-between text-[#475569]">
                      <span>ยอดรวมสินค้า</span>
                      <span className="font-medium tabular-nums">{formatBaht(calc.subtotal)}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[#475569]">
                      <span>ส่วนลด</span>
                      <div className="flex items-center gap-1.5">
                        <input type="number" min="0" step="any" value={discountVal} onChange={(e) => setDiscountVal(e.target.value)} placeholder="0" className="w-20 h-8 px-2 rounded-lg border border-[#CBD5E1] text-xs text-right tabular-nums" />
                        <div className="inline-flex rounded-md border border-[#CBD5E1] overflow-hidden text-xs">
                          <button type="button" onClick={() => setDiscountType('thb')} className={['px-2 h-8 cursor-pointer font-medium', discountType === 'thb' ? 'bg-[#0F172A] text-white' : 'bg-white text-[#475569]'].join(' ')}>฿</button>
                          <button type="button" onClick={() => setDiscountType('pct')} className={['px-2 h-8 cursor-pointer font-medium', discountType === 'pct' ? 'bg-[#0F172A] text-white' : 'bg-white text-[#475569]'].join(' ')}>%</button>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[#475569]">
                      <span>ภาษี VAT 7%</span>
                      <div className="inline-flex rounded-lg bg-[#F1F5F9] p-0.5 border border-[#E2E8F0] text-xs">
                        {([['none', 'ไม่คิด'], ['add7', '+VAT 7%'], ['included7', 'รวม VAT']] as const).map(([v, label]) => (
                          <button key={v} type="button" onClick={() => setVatMode(v)} className={['px-2 py-1 rounded font-medium cursor-pointer', vatMode === v ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]'].join(' ')}>{label}</button>
                        ))}
                      </div>
                    </div>
                    {vatMode !== 'none' && (
                      <div className="flex justify-between text-xs text-[#64748B]">
                        <span>{vatMode === 'add7' ? 'บวกภาษี VAT 7%' : 'ภาษี VAT 7% ในยอดแล้ว'}</span>
                        <span className="tabular-nums">{formatBaht(calc.vatAmount)}</span>
                      </div>
                    )}
                    <div className="pt-3 border-t border-[#E2E8F0] flex items-baseline justify-between">
                      <span className="text-base font-semibold">ยอดสุทธิ</span>
                      <span className="text-3xl font-semibold tabular-nums">{formatBaht(calc.grandTotal)}</span>
                    </div>
                    {calc.estProfit !== null && mode === 'checkout' && (
                      <div className="flex justify-between text-xs text-[#059669] bg-[#ECFDF5] rounded-lg px-3 py-1.5 font-medium">
                        <span>กำไรประมาณการ</span>
                        <span className="tabular-nums">{formatBaht(calc.estProfit, true)}</span>
                      </div>
                    )}
                  </div>

                  {mode === 'checkout' && (
                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-2.5">
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-xs font-semibold text-[#334155]">คำนวณเงินทอน</span>
                        <input type="number" min="0" step="any" value={cashReceived} onChange={(e) => setCashReceived(e.target.value)} placeholder="รับเงินสด" className="w-28 h-8 px-2.5 rounded-lg bg-white border border-[#CBD5E1] text-sm font-semibold text-right tabular-nums" />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => setCashReceived(String(calc.grandTotal))} className="px-2.5 py-1 rounded-md bg-white border border-[#CBD5E1] text-xs font-medium cursor-pointer">พอดี</button>
                        {BANKNOTE_BUTTONS.map((n) => (
                          <button key={n} type="button" onClick={() => setCashReceived(String((Number(cashReceived) || 0) + n))} className="px-2.5 py-1 rounded-md bg-white border border-[#CBD5E1] text-xs font-medium tabular-nums cursor-pointer">+฿{n}</button>
                        ))}
                        <button type="button" onClick={() => setCashReceived('')} className="px-2 py-1 text-xs text-[#64748B] cursor-pointer">ล้าง</button>
                      </div>
                      {calc.hasCashInput && (
                        <div className={['rounded-lg px-3 py-2 flex justify-between text-sm font-semibold', calc.change >= 0 ? 'bg-[#ECFDF5] text-[#065F46]' : 'bg-[#FEF2F2] text-[#991B1B]'].join(' ')}>
                          <span>{calc.change >= 0 ? 'เงินทอน' : 'ยังขาดอีก'}</span>
                          <span className="text-lg tabular-nums">{formatBaht(Math.abs(calc.change))}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {mode === 'checkout' && (
                      <>
                        <Button variant="emerald" size="lg" onClick={handleSaveAsIncome} disabled={items.length === 0 || calc.grandTotal <= 0} className="flex-1 min-w-[160px]">
                          <ArrowDownLeft className="w-4 h-4" />
                          บันทึกลงรายรับ ({formatBaht(calc.grandTotal)})
                        </Button>
                        <Button variant="amber" size="lg" onClick={handleSendToCredit} disabled={items.length === 0 || calc.grandTotal <= 0}>
                          <BookOpenCheck className="w-4 h-4" />
                          ส่งเข้าสมุดเซ็นของ
                        </Button>
                        <Button
                          variant="secondary"
                          size="lg"
                          disabled={items.length === 0}
                          onClick={() =>
                            onOpenNoteStudio(
                              buildCheckoutNotePayload({
                                shopName,
                                items,
                                discountAmount: calc.discAmount,
                                vatAmount: calc.vatAmount,
                                grandTotal: calc.grandTotal,
                              }),
                            )
                          }
                        >
                          <FileText className="w-4 h-4" />
                          ใบสรุป PDF
                        </Button>
                      </>
                    )}
                    {mode === 'receipt' && (
                      <>
                        <Button variant="danger" size="lg" onClick={() => handleSaveAsExpense(false)} disabled={items.length === 0 || calc.grandTotal <= 0} className="flex-1">
                          <ArrowUpRight className="w-4 h-4" />
                          บันทึกลงรายจ่าย ({formatBaht(calc.grandTotal)})
                        </Button>
                        <Button variant="primary" size="lg" onClick={() => handleSaveAsExpense(true)} disabled={items.length === 0 || calc.grandTotal <= 0}>
                          <Boxes className="w-4 h-4" />
                          ลงรายจ่าย + ส่งเข้าของรอวาง
                        </Button>
                      </>
                    )}
                    {mode === 'restock' && (
                      <Button variant="primary" size="lg" onClick={handleSendToShelfOnly} disabled={items.length === 0} fullWidth>
                        <Boxes className="w-4 h-4" />
                        ส่งทั้งหมดเข้าของรอวางขาย ({items.length})
                      </Button>
                    )}
                  </div>
                </Card>
              </>
            )}
          </div>
        </div>
      ) : (
        /* SUB-TAB 2: SHOP PRICE CATALOG */
        <div className="space-y-4">
          <Card padding="sm">
            <form onSubmit={handleAddCatalogSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <input type="text" value={cName} onChange={(e) => setCName(e.target.value)} placeholder="ชื่อสินค้า" required className="md:col-span-3 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
              <input type="number" min="0.01" step="any" value={cSell} onChange={(e) => setCSell(e.target.value)} placeholder="ราคาขาย (฿)" required className="md:col-span-2 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums" />
              <input type="number" min="0" step="any" value={cCost} onChange={(e) => setCCost(e.target.value)} placeholder="ราคาทุน" className="md:col-span-2 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums" />
              <input type="text" value={cUnit} onChange={(e) => setCUnit(e.target.value)} placeholder="หน่วย" className="md:col-span-1 h-9 px-2 rounded-lg border border-[#CBD5E1] text-sm" />
              <select value={cCategory} onChange={(e) => setCCategory(e.target.value)} className="md:col-span-2 h-9 px-2 rounded-lg border border-[#CBD5E1] text-sm bg-white">
                {SHELF_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <Button variant="primary" size="md" type="submit" className="md:col-span-2">
                <Plus className="w-4 h-4" /> เพิ่มสินค้า
              </Button>
            </form>
          </Card>

          <Card padding="none" className="overflow-hidden">
            <div className="p-4 border-b border-[#E2E8F0] flex flex-wrap gap-2 justify-between items-center">
              <div className="flex flex-wrap gap-2 flex-1">
                <input type="search" value={catSearch} onChange={(e) => setCatSearch(e.target.value)} placeholder="ค้นหาชื่อสินค้าในคลัง..." className="h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm flex-1 min-w-[180px]" />
                <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm">
                  <option value="all">ทุกหมวดหมู่</option>
                  {SHELF_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => catalogCsvRef.current?.click()}><FileSpreadsheet className="w-3.5 h-3.5 text-[#059669]" /> นำเข้า CSV</Button>
                <Button variant="secondary" size="sm" onClick={() => exportCatalogCSV(catalog)}><FileSpreadsheet className="w-3.5 h-3.5" /> ส่งออก CSV</Button>
                <input ref={catalogCsvRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleCatalogCsvImport} />
              </div>
            </div>
            {catCsvError && <p className="mx-4 mt-3 text-xs text-[#991B1B] bg-[#FEF2F2] rounded-lg px-3 py-2">{catCsvError}</p>}
            {filteredCatalog.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-[#64748B]">ยังไม่มีสินค้าในคลังราคา</div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs text-[#64748B]">
                    <th className="px-4 py-2.5">ชื่อสินค้า</th>
                    <th className="px-3 py-2.5">หมวดหมู่</th>
                    <th className="px-3 py-2.5 text-right">ราคาขาย</th>
                    <th className="px-3 py-2.5 text-right">ราคาทุน</th>
                    <th className="px-4 py-2.5 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredCatalog.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-medium">{p.name}</td>
                      <td className="px-3 py-2.5 text-xs text-[#475569]">{p.category} · /{p.unit}</td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatBaht(p.sellingPrice)}</td>
                      <td className="px-3 py-2.5 text-right text-xs text-[#64748B] tabular-nums">{p.costPrice !== undefined ? formatBaht(p.costPrice) : '-'}</td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button type="button" onClick={() => openEditCatalog(p)} className="p-1.5 text-[#64748B] hover:text-[#0F172A] cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => onDeleteCatalogProduct(p.id)} className="p-1.5 text-[#64748B] hover:text-[#DC2626] cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}

      <Modal open={Boolean(editingCat)} onClose={() => setEditingCat(null)} title="แก้ไขราคาสินค้าในคลัง" maxWidthClass="max-w-md">
        <form onSubmit={submitEditCatalog} className="space-y-4">
          <input type="text" value={eName} onChange={(e) => setEName(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" required />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" min="0.01" step="any" value={eSell} onChange={(e) => setESell(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums" required />
            <input type="number" min="0" step="any" value={eCost} onChange={(e) => setECost(e.target.value)} placeholder="ราคาทุน" className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input type="text" value={eUnit} onChange={(e) => setEUnit(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
            <select value={eCategory} onChange={(e) => setECategory(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-[#CBD5E1] text-sm bg-white">
              {SHELF_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingCat(null)}>ยกเลิก</Button>
            <Button variant="primary" type="submit"><Check className="w-4 h-4" /> บันทึก</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
