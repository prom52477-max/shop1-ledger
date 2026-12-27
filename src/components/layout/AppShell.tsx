import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeftRight,
  BookOpenCheck,
  Boxes,
  Camera,
  Database,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
} from 'lucide-react';
import type { TabId } from '../../types/shop';
import { formatThaiFullDate } from '../../utils/format';
import { Button } from '../ui/Button';

interface AppShellProps {
  activeTab: TabId;
  shopName: string;
  unpaidCount: number;
  backstockCount: number;
  onSelectTab: (tab: TabId) => void;
  onOpenCommand: () => void;
  onOpenPrimaryAdd: () => void;
  children: React.ReactNode;
}

const PAGE_TITLES: Record<TabId, string> = {
  overview: 'ภาพรวมร้านค้า',
  scanner: 'สแกนรูปและคิดราคา',
  ledger: 'รายรับ-รายจ่าย',
  credits: 'สมุดเซ็นของ',
  shelf: 'ของรอวางขาย',
  backup: 'ตั้งค่าและสำรองข้อมูล',
};

function BrandMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 36 36" fill="none" aria-hidden="true" className="shrink-0">
      <rect width="36" height="36" rx="8" fill="#0F172A" />
      <path d="M9 14.5L11.5 9.5H24.5L27 14.5H9Z" fill="#FFFFFF" />
      <rect x="11" y="16.5" width="14" height="10" rx="1.5" fill="#FFFFFF" fillOpacity="0.92" />
      <rect x="15.5" y="20" width="5" height="6.5" rx="1" fill="#0F172A" />
    </svg>
  );
}

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  shopName,
  unpaidCount,
  backstockCount,
  onSelectTab,
  onOpenCommand,
  onOpenPrimaryAdd,
  children,
}) => {
  const desktopNavItems: Array<{
    id: TabId;
    label: string;
    count?: number;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }> = [
    { id: 'overview', label: 'ภาพรวมร้านค้า', icon: LayoutDashboard },
    { id: 'scanner', label: 'สแกนรูป / คิดเงิน', icon: Camera },
    { id: 'ledger', label: 'รายรับ-รายจ่าย', icon: ArrowLeftRight },
    {
      id: 'credits',
      label: 'สมุดเซ็นของ',
      count: unpaidCount > 0 ? unpaidCount : undefined,
      icon: BookOpenCheck,
    },
    {
      id: 'shelf',
      label: 'ของรอวางขาย',
      count: backstockCount > 0 ? backstockCount : undefined,
      icon: Boxes,
    },
    { id: 'backup', label: 'ตั้งค่าและสำรอง', icon: Database },
  ];

  // Keep mobile bottom navigation strictly 5 tabs; Settings/Backup lives in top header icon.
  const mobileNavItems: Array<{
    id: TabId;
    mobileLabel: string;
    count?: number;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }> = [
    { id: 'overview', mobileLabel: 'ภาพรวม', icon: LayoutDashboard },
    { id: 'scanner', mobileLabel: 'สแกน/คิดเงิน', icon: Camera },
    { id: 'ledger', mobileLabel: 'บัญชี', icon: ArrowLeftRight },
    {
      id: 'credits',
      mobileLabel: 'เซ็นของ',
      count: unpaidCount > 0 ? unpaidCount : undefined,
      icon: BookOpenCheck,
    },
    {
      id: 'shelf',
      mobileLabel: 'รอวาง',
      count: backstockCount > 0 ? backstockCount : undefined,
      icon: Boxes,
    },
  ];

  const primaryAddLabel =
    activeTab === 'credits'
      ? 'ลงบิลเซ็นของ'
      : activeTab === 'shelf'
        ? 'เพิ่มของรอวาง'
        : 'บันทึกรายการ';

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden md:flex flex-col w-[240px] shrink-0 bg-white border-r border-[#E2E8F0] sticky top-0 h-screen">
        <div className="h-[60px] px-4 flex items-center gap-2.5 border-b border-[#E2E8F0]">
          <BrandMark />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0F172A] truncate leading-tight">{shopName}</p>
            <p className="text-[11px] text-[#64748B] leading-tight">ระบบบัญชีและสต็อก</p>
          </div>
        </div>

        <nav aria-label="เมนูหลัก" className="flex-1 p-3 space-y-1">
          {desktopNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={[
                  'relative w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-left cursor-pointer transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]',
                  active ? 'text-[#0F172A]' : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]',
                ].join(' ')}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-bg"
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 rounded-lg bg-[#F1F5F9]"
                  />
                )}
                <Icon
                  className={[
                    'relative z-10 w-4 h-4 shrink-0',
                    active ? 'text-[#0F172A]' : 'text-[#64748B]',
                  ].join(' ')}
                  strokeWidth={2}
                />
                <span className="relative z-10 flex-1 truncate">{item.label}</span>
                {item.count !== undefined && (
                  <span className="relative z-10 px-1.5 py-0.5 rounded text-[11px] font-semibold tabular-nums bg-[#E2E8F0] text-[#0F172A]">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E2E8F0]">
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2.5 text-[11px] text-[#475569] leading-relaxed">
            เก็บข้อมูลจริงในเครื่องของคุณ ใช้งานได้ฟรี 100% ไม่มีค่าบริการรายเดือน
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Single-Line Header */}
        <header className="no-print sticky top-0 z-30 h-[60px] bg-white/95 backdrop-blur border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="md:hidden">
              <BrandMark />
            </span>
            <h1 className="text-base sm:text-lg font-semibold text-[#0F172A] truncate">
              {PAGE_TITLES[activeTab]}
            </h1>
            <span className="hidden lg:inline-block text-xs text-[#64748B] pl-2 border-l border-[#E2E8F0] whitespace-nowrap">
              {formatThaiFullDate()}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCommand}
              className="hidden sm:inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-medium text-[#64748B] cursor-pointer transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span>ค้นหา</span>
              <kbd className="px-1.5 py-0.5 text-[10px] bg-white border border-[#CBD5E1] rounded text-[#475569]">
                ⌘K
              </kbd>
            </button>
            <button
              type="button"
              onClick={onOpenCommand}
              aria-label="ค้นหาและคำสั่งด่วน"
              className="sm:hidden inline-flex items-center justify-center h-9 w-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('backup')}
              aria-label="ตั้งค่าและสำรองข้อมูล"
              className={[
                'md:hidden inline-flex items-center justify-center h-9 w-9 rounded-lg border cursor-pointer transition-colors',
                activeTab === 'backup'
                  ? 'border-[#0F172A] bg-[#0F172A] text-white'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]',
              ].join(' ')}
            >
              <Settings className="w-4 h-4" />
            </button>
            <Button variant="primary" size="md" onClick={onOpenPrimaryAdd}>
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">{primaryAddLabel}</span>
              <span className="sm:hidden">เพิ่ม</span>
            </Button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 px-4 sm:px-6 py-5 sm:py-6 pb-24 md:pb-10">
          <div className="max-w-[1120px] mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 items) */}
      <nav
        aria-label="เมนูหลักมือถือ"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E2E8F0] px-1 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] grid grid-cols-5"
      >
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={[
                'relative flex flex-col items-center justify-center min-h-[48px] rounded-lg py-1 cursor-pointer transition-colors',
                active ? 'text-[#0F172A]' : 'text-[#64748B]',
              ].join(' ')}
            >
              <span className="relative">
                <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} />
                {item.count !== undefined && (
                  <span className="absolute -top-1 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#0F172A] text-white text-[10px] font-semibold inline-flex items-center justify-center tabular-nums">
                    {item.count}
                  </span>
                )}
              </span>
              <span
                className={[
                  'text-[10px] mt-0.5 truncate max-w-full px-0.5',
                  active ? 'font-semibold' : 'font-medium',
                ].join(' ')}
              >
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
