import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  BookOpenCheck,
  Boxes,
  CornerDownLeft,
  Database,
  LayoutDashboard,
  Plus,
  Search,
} from 'lucide-react';
import type { CreditEntry, ShelfItem, TabId, Transaction } from '../../types/shop';
import { formatBaht } from '../../utils/format';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  transactions: Transaction[];
  credits: CreditEntry[];
  shelfItems: ShelfItem[];
  onNavigate: (tab: TabId) => void;
  onNewTransaction: (type: 'income' | 'expense') => void;
  onNewCredit: () => void;
  onNewShelf: () => void;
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
  onNavigate,
  onNewTransaction,
  onNewCredit,
  onNewShelf,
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
        id: 'nav-overview',
        group: 'ไปที่หน้า',
        title: 'ภาพรวมร้านค้า',
        icon: <LayoutDashboard className="w-4 h-4 text-[#64748B]" />,
        action: () => onNavigate('overview'),
      },
      {
        id: 'nav-ledger',
        group: 'ไปที่หน้า',
        title: 'รายรับ-รายจ่าย',
        icon: <ArrowLeftRight className="w-4 h-4 text-[#64748B]" />,
        action: () => onNavigate('ledger'),
      },
      {
        id: 'nav-credits',
        group: 'ไปที่หน้า',
        title: 'สมุดเซ็นของ',
        icon: <BookOpenCheck className="w-4 h-4 text-[#64748B]" />,
        action: () => onNavigate('credits'),
      },
      {
        id: 'nav-shelf',
        group: 'ไปที่หน้า',
        title: 'ของรอวางขาย',
        icon: <Boxes className="w-4 h-4 text-[#64748B]" />,
        action: () => onNavigate('shelf'),
      },
      {
        id: 'nav-backup',
        group: 'ไปที่หน้า',
        title: 'ตั้งค่าและสำรองข้อมูล',
        icon: <Database className="w-4 h-4 text-[#64748B]" />,
        action: () => onNavigate('backup'),
      },
    ];

    if (q) {
      transactions.slice(0, 40).forEach((t) => {
        if (
          t.title.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          (t.note ?? '').toLowerCase().includes(q)
        ) {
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
        if (
          s.name.toLowerCase().includes(q) ||
          s.shelfZone.toLowerCase().includes(q) ||
          (s.note ?? '').toLowerCase().includes(q)
        ) {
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

    return filtered.slice(0, 12);
  }, [query, transactions, credits, shelfItems, onNavigate, onNewTransaction, onNewCredit, onNewShelf]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [items.length]);

  useEffect(() => {
    if (!open) return;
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
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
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
            className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_24px_48px_rgba(15,23,42,0.18)] overflow-hidden"
          >
            <div className="flex items-center gap-2.5 px-4 border-b border-[#E2E8F0]">
              <Search className="w-4 h-4 text-[#64748B] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหารายการ ลูกค้า สินค้า หรือเลือกคำสั่ง..."
                className="w-full py-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
              />
              <kbd className="hidden sm:inline-flex px-1.5 py-0.5 text-[11px] font-medium text-[#64748B] bg-[#F1F5F9] border border-[#E2E8F0] rounded">
                ESC
              </kbd>
            </div>

            <div className="max-h-[340px] overflow-y-auto p-2">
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
