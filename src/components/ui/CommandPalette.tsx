import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  BookOpenCheck,
  Boxes,
  Camera,
  CornerDownLeft,
  Database,
  FileText,
  LayoutDashboard,
  Lock,
  Moon,
  Plus,
  Search,
  Sparkles,
  Tag,
  Users,
  Wallet,
} from 'lucide-react';
import type { CatalogProduct, CreditEntry, ShelfItem, TabId, Transaction } from '../../types/shop';
import { formatBaht } from '../../utils/format';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  transactions: Transaction[];
  credits: CreditEntry[];
  shelfItems: ShelfItem[];
  catalog: CatalogProduct[];
  onNavigate: (tab: TabId) => void;
  onNewTransaction: (type: 'income' | 'expense') => void;
  onNewCredit: () => void;
  onNewShelf: () => void;
  onSelectLiquidPage?: (idx: 0 | 1 | 2 | 3 | 4) => void;
  onToggleNight?: () => void;
  onOpenPhotoCreditScan?: () => void;
  onOpenCreditNoteStudio?: () => void;
  onLockScreen?: () => void;
}

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  meta?: string;
  icon: React.ReactNode;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  transactions,
  credits,
  shelfItems,
  catalog,
  onNavigate,
  onNewTransaction,
  onNewCredit,
  onNewShelf,
  onSelectLiquidPage,
  onToggleNight,
  onOpenPhotoCreditScan,
  onOpenCreditNoteStudio,
  onLockScreen,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const base: PaletteItem[] = [
      ...(onSelectLiquidPage
        ? [
            { id: 'lg-0', group: 'หน้าหลัก (ปุ่ม 1-5)', title: 'ภาพรวม (Overview)', meta: '1', icon: <LayoutDashboard className="w-4 h-4 text-[#0284C7]" />, action: () => onSelectLiquidPage(0) },
            { id: 'lg-1', group: 'หน้าหลัก (ปุ่ม 1-5)', title: 'ลูกค้า & แผนที่ประเทศไทย', meta: '2', icon: <Users className="w-4 h-4 text-[#0284C7]" />, action: () => onSelectLiquidPage(1) },
            { id: 'lg-2', group: 'หน้าหลัก (ปุ่ม 1-5)', title: 'การเงิน & กระแสเงินสด', meta: '3', icon: <Wallet className="w-4 h-4 text-[#0284C7]" />, action: () => onSelectLiquidPage(2) },
            { id: 'lg-3', group: 'หน้าหลัก (ปุ่ม 1-5)', title: 'สินค้า & สต็อก', meta: '4', icon: <Boxes className="w-4 h-4 text-[#0284C7]" />, action: () => onSelectLiquidPage(3) },
            { id: 'lg-4', group: 'หน้าหลัก (ปุ่ม 1-5)', title: 'ผู้ช่วย AI & Google Colab', meta: '5', icon: <Sparkles className="w-4 h-4 text-[#0284C7]" />, action: () => onSelectLiquidPage(4) },
          ]
        : []),
      {
        id: 'act-scan',
        group: 'คำสั่งด่วน',
        title: 'สแกนรูปสินค้า / คิดราคาด้วย AI (Colab ฟรี)',
        icon: <Camera className="w-4 h-4 text-[#2563EB]" />,
        action: () => onNavigate('scanner'),
      },
      ...(onOpenPhotoCreditScan
        ? [
            {
              id: 'act-cr-scan',
              group: 'คำสั่งด่วน',
              title: 'ถ่ายรูปบันทึกเซ็นของ (AI)',
              icon: <Camera className="w-4 h-4 text-[#D97706]" />,
              action: onOpenPhotoCreditScan,
            },
          ]
        : []),
      ...(onOpenCreditNoteStudio
        ? [
            {
              id: 'act-pdf',
              group: 'คำสั่งด่วน',
              title: 'สร้างไฟล์ PDF / รูปสมุดโน๊ตสีพาสเทล',
              icon: <FileText className="w-4 h-4 text-[#059669]" />,
              action: onOpenCreditNoteStudio,
            },
          ]
        : []),
      ...(onToggleNight
        ? [
            {
              id: 'act-night',
              group: 'คำสั่งด่วน',
              title: 'สลับฉากหลัง เช้า / ค่ำ',
              meta: 'N',
              icon: <Moon className="w-4 h-4 text-[#475569]" />,
              action: onToggleNight,
            },
          ]
        : []),
      ...(onLockScreen
        ? [
            {
              id: 'act-lock',
              group: 'ความปลอดภัย',
              title: 'ล็อกหน้าจอด้วยรหัส PIN ทันที',
              icon: <Lock className="w-4 h-4 text-[#059669]" />,
              action: onLockScreen,
            },
          ]
        : []),
      {
        id: 'act-inc',
        group: 'คำสั่งด่วน',
        title: 'บันทึกรายรับใหม่',
        icon: <Plus className="w-4 h-4 text-[#059669]" />,
        action: () => onNewTransaction('income'),
      },
      {
        id: 'act-exp',
        group: 'คำสั่งด่วน',
        title: 'บันทึกรายจ่ายใหม่',
        icon: <Plus className="w-4 h-4 text-[#DC2626]" />,
        action: () => onNewTransaction('expense'),
      },
      {
        id: 'act-cr',
        group: 'คำสั่งด่วน',
        title: 'ลงบิลเซ็นของใหม่',
        icon: <Plus className="w-4 h-4 text-[#D97706]" />,
        action: onNewCredit,
      },
      {
        id: 'act-sh',
        group: 'คำสั่งด่วน',
        title: 'เพิ่มของรอเอาออกไปวาง',
        icon: <Plus className="w-4 h-4 text-[#2563EB]" />,
        action: onNewShelf,
      },
      {
        id: 'nav-ledger',
        group: 'เครื่องมือร้านค้า 1',
        title: 'สมุดบัญชีรายรับ-รายจ่าย',
        icon: <ArrowLeftRight className="w-4 h-4 text-[#64748B]" />,
        action: () => onNavigate('ledger'),
      },
      {
        id: 'nav-credits',
        group: 'เครื่องมือร้านค้า 1',
        title: 'สมุดเซ็นของ',
        icon: <BookOpenCheck className="w-4 h-4 text-[#64748B]" />,
        action: () => onNavigate('credits'),
      },
      {
        id: 'nav-shelf',
        group: 'เครื่องมือร้านค้า 1',
        title: 'ของรอวางขาย',
        icon: <Boxes className="w-4 h-4 text-[#64748B]" />,
        action: () => onNavigate('shelf'),
      },
      {
        id: 'nav-backup',
        group: 'เครื่องมือร้านค้า 1',
        title: 'ตั้งค่า ความปลอดภัย และสำรองข้อมูล',
        icon: <Database className="w-4 h-4 text-[#64748B]" />,
        action: () => onNavigate('backup'),
      },
    ];

    if (q) {
      catalog.slice(0, 40).forEach((p) => {
        if (p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)) {
          base.push({
            id: `cat-${p.id}`,
            group: 'คลังราคาสินค้า',
            title: p.name,
            meta: `${formatBaht(p.sellingPrice)}/${p.unit}`,
            icon: <Tag className="w-4 h-4 text-[#059669]" />,
            action: () => onNavigate('scanner'),
          });
        }
      });

      transactions.slice(0, 40).forEach((t) => {
        if (t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)) {
          base.push({
            id: `tx-${t.id}`,
            group: 'บัญชีรายรับ-รายจ่าย',
            title: t.title,
            meta: `${t.type === 'income' ? '+' : '-'}${formatBaht(t.amount)}`,
            icon: <ArrowLeftRight className="w-4 h-4 text-[#64748B]" />,
            action: () => onNavigate('ledger'),
          });
        }
      });

      credits.slice(0, 40).forEach((c) => {
        if (
          c.customerName.toLowerCase().includes(q) ||
          c.itemName.toLowerCase().includes(q) ||
          c.note.toLowerCase().includes(q)
        ) {
          base.push({
            id: `cr-${c.id}`,
            group: 'สมุดเซ็นของ',
            title: `${c.customerName} — ${c.itemName}`,
            meta: c.status === 'paid' ? 'ชำระแล้ว' : formatBaht(c.totalAmount - c.paidAmount),
            icon: <BookOpenCheck className="w-4 h-4 text-[#D97706]" />,
            action: () => onNavigate('credits'),
          });
        }
      });

      shelfItems.slice(0, 40).forEach((s) => {
        if (s.name.toLowerCase().includes(q) || s.shelfZone.toLowerCase().includes(q)) {
          base.push({
            id: `sh-${s.id}`,
            group: 'ของรอวางขาย',
            title: s.name,
            meta: s.status === 'on_shelf' ? 'วางแล้ว' : 'ยังไม่วาง',
            icon: <Boxes className="w-4 h-4 text-[#2563EB]" />,
            action: () => onNavigate('shelf'),
          });
        }
      });
    }

    const filtered = q
      ? base.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.group.toLowerCase().includes(q) ||
            (item.meta ?? '').toLowerCase().includes(q),
        )
      : base;

    return filtered.slice(0, 14);
  }, [
    query,
    catalog,
    transactions,
    credits,
    shelfItems,
    onNavigate,
    onNewTransaction,
    onNewCredit,
    onNewShelf,
    onSelectLiquidPage,
    onToggleNight,
    onOpenPhotoCreditScan,
    onOpenCreditNoteStudio,
    onLockScreen,
  ]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [items.length]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIdx((i) => Math.min(items.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && items[selectedIdx]) {
        e.preventDefault();
        items[selectedIdx].action();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items, selectedIdx, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[120] flex items-start justify-center pt-[12vh] px-4"
          role="dialog"
          aria-modal="true"
          aria-label="ค้นหาและคำสั่งด่วน"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0F172A]/50 sm:backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_24px_48px_rgba(15,23,42,0.2)] overflow-hidden text-[#0F172A]"
          >
            <div className="flex items-center gap-2.5 px-4 border-b border-[#E2E8F0]">
              <Search className="w-4 h-4 text-[#64748B] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาหน้า คำสั่ง ลูกค้า สินค้า ราคา..."
                className="w-full py-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
              />
              <kbd className="hidden sm:inline-flex px-1.5 py-0.5 text-[11px] font-medium text-[#64748B] bg-[#F1F5F9] border border-[#E2E8F0] rounded">
                ESC
              </kbd>
            </div>

            <div className="max-h-[360px] overflow-y-auto p-2">
              {items.length === 0 ? (
                <p className="text-center text-sm text-[#64748B] py-8">ไม่พบข้อมูลที่ค้นหา</p>
              ) : (
                items.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => {
                      item.action();
                      onClose();
                    }}
                    className={[
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left cursor-pointer transition-colors',
                      idx === selectedIdx ? 'bg-[#F1F5F9]' : 'hover:bg-[#F8FAFC]',
                    ].join(' ')}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#0F172A] truncate">{item.title}</p>
                      <p className="text-[11px] text-[#64748B]">{item.group}</p>
                    </div>
                    {item.meta && (
                      <span className="text-xs font-medium text-[#475569] tabular-nums shrink-0">
                        {item.meta}
                      </span>
                    )}
                    {idx === selectedIdx && (
                      <CornerDownLeft className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                    )}
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
