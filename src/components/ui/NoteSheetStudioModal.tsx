import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Printer,
  Share2,
} from 'lucide-react';
import type {
  CreditEntry,
  CustomerCreditSummary,
  NoteSheetPayload,
  NoteSheetTheme,
} from '../../types/shop';
import {
  buildCreditBookNotePayload,
  downloadNoteSheetPdf,
  downloadNoteSheetPng,
  formatNoteSheetThaiText,
  loadSheetFooterNote,
  printNoteSheetCanvases,
  renderNoteSheetCanvases,
  saveSheetFooterNote,
  shareNoteSheetFile,
} from '../../utils/pastelNotePdf';
import { getTodayISO } from '../../utils/format';
import { Button } from './Button';
import { Modal } from './Modal';

interface NoteSheetStudioModalProps {
  open: boolean;
  onClose: () => void;
  shopName: string;
  credits: CreditEntry[];
  customerSummaries: CustomerCreditSummary[];
  initialScope?: 'unpaid' | 'all' | string;
  customPayload?: NoteSheetPayload | null;
}

export const NoteSheetStudioModal: React.FC<NoteSheetStudioModalProps> = ({
  open,
  onClose,
  shopName,
  credits,
  customerSummaries,
  initialScope = 'unpaid',
  customPayload = null,
}) => {
  const [theme, setTheme] = useState<NoteSheetTheme>('pastel_notebook');
  const [scope, setScope] = useState<string>(initialScope);
  const [footerNote, setFooterNote] = useState<string>(() => loadSheetFooterNote());
  const [canvases, setCanvases] = useState<HTMLCanvasElement[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [pageIdx, setPageIdx] = useState(0);
  const [rendering, setRendering] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setScope(initialScope || 'unpaid');
      setPageIdx(0);
      setNotice(null);
      setCopied(false);
    }
  }, [open, initialScope, customPayload]);

  const activePayload = useMemo<NoteSheetPayload>(() => {
    if (customPayload) {
      return { ...customPayload, footerNote: footerNote.trim() || customPayload.footerNote };
    }
    return buildCreditBookNotePayload({
      shopName,
      credits,
      customerSummaries,
      scope,
      footerNote: footerNote.trim() || undefined,
    });
  }, [customPayload, shopName, credits, customerSummaries, scope, footerNote]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setRendering(true);
    const timer = window.setTimeout(async () => {
      try {
        const pages = await renderNoteSheetCanvases(activePayload, theme);
        if (cancelled) return;
        setCanvases(pages);
        setPreviewUrls(pages.map((c) => c.toDataURL('image/png')));
        setPageIdx((prev) => Math.min(prev, Math.max(0, pages.length - 1)));
      } finally {
        if (!cancelled) setRendering(false);
      }
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, activePayload, theme]);

  const filenameBase = useMemo(() => {
    const safeShop = shopName.replace(/[^\wก-๙]+/g, '-').slice(0, 24) || 'shop1';
    const tag =
      customPayload?.kind === 'checkout_bill'
        ? 'bill'
        : scope === 'unpaid'
          ? 'credit-unpaid'
          : scope === 'all'
            ? 'credit-all'
            : 'credit-customer';
    return `${safeShop}-${tag}-${getTodayISO()}`;
  }, [shopName, customPayload, scope]);

  const handleFooterChange = (val: string) => {
    setFooterNote(val);
    saveSheetFooterNote(val);
  };

  const handleDownloadPdf = () => {
    if (canvases.length === 0) return;
    downloadNoteSheetPdf(canvases, filenameBase);
    setNotice(`ดาวน์โหลดไฟล์ ${filenameBase}.pdf เรียบร้อยแล้ว`);
  };

  const handleDownloadPng = async () => {
    if (canvases.length === 0) return;
    await downloadNoteSheetPng(canvases, filenameBase);
    setNotice(
      canvases.length > 1
        ? `บันทึกรูป PNG ทั้งหมด ${canvases.length} หน้าเรียบร้อยแล้ว`
        : `บันทึกรูป ${filenameBase}.png เรียบร้อยแล้ว`,
    );
  };

  const handleShare = async () => {
    if (canvases.length === 0) return;
    const textSummary = formatNoteSheetThaiText(activePayload);
    const result = await shareNoteSheetFile(
      canvases,
      'pdf',
      activePayload.title,
      textSummary,
      filenameBase,
    );
    if (result === 'shared') setNotice('ส่งไฟล์เรียบร้อยแล้ว');
    else if (result === 'downloaded') {
      setNotice('เบราว์เซอร์นี้ดาวน์โหลดไฟล์ PDF ให้แทนแล้ว — สามารถแนบส่งต่อใน LINE หรือแชทได้ทันที');
    }
  };

  const handleCopyText = async () => {
    const text = formatNoteSheetThaiText(activePayload);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setNotice('คัดลอกข้อความสรุปแล้ว พร้อมวางส่งใน LINE ได้ทันที');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณากดดาวน์โหลด PDF หรือรูป PNG แทน');
    }
  };

  const handlePrint = () => {
    if (canvases.length === 0) return;
    printNoteSheetCanvases(canvases, activePayload.title);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="สร้างไฟล์ PDF / รูปสวยๆ"
      subtitle="สร้างฟรี 100% ในเครื่อง ไม่เสียค่า API — เลือกสไตล์สมุดโน๊ตสีพาสเทลหรือบิลทางการแล้วแชร์ส่งได้เลย"
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4">
        {/* Controls Bar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5 space-y-1">
            <span className="text-xs font-medium text-[#475569]">เลือกดีไซน์กระดาษ</span>
            <div className="inline-flex w-full rounded-lg bg-[#F1F5F9] p-0.5 border border-[#E2E8F0]">
              {(
                [
                  ['pastel_notebook', 'สมุดโน๊ตสีพาสเทล'],
                  ['formal_receipt', 'บิลทางการ'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTheme(id)}
                  className={[
                    'flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap',
                    theme === id
                      ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-[#64748B] hover:text-[#0F172A]',
                  ].join(' ')}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {!customPayload && (
            <label className="md:col-span-3 space-y-1 block">
              <span className="text-xs font-medium text-[#475569]">ข้อมูลที่แสดง</span>
              <select
                value={scope}
                onChange={(e) => {
                  setScope(e.target.value);
                  setPageIdx(0);
                }}
                aria-label="เลือกขอบเขตข้อมูล"
                className="w-full h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium focus:border-[#2563EB] focus:outline-none"
              >
                <option value="unpaid">เฉพาะที่ค้างจ่าย</option>
                <option value="all">ทุกรายการทั้งหมด</option>
                {customerSummaries.map((cs) => (
                  <option key={cs.customerName} value={cs.customerName}>
                    คุณ{cs.customerName}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className={customPayload ? 'md:col-span-7 space-y-1 block' : 'md:col-span-4 space-y-1 block'}>
            <span className="text-xs font-medium text-[#475569]">ข้อความท้ายใบ (เช่น พร้อมเพย์)</span>
            <input
              type="text"
              value={footerNote}
              onChange={(e) => handleFooterChange(e.target.value)}
              placeholder="เช่น โอนพร้อมเพย์ 08x-xxx-xxxx ขอบคุณครับ"
              className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs focus:border-[#2563EB] focus:outline-none"
            />
          </label>
        </div>

        {/* Live WYSIWYG Preview */}
        <div className="rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] p-3 sm:p-4 space-y-3">
          <div className="relative flex items-center justify-center min-h-[260px]">
            {rendering && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60 backdrop-blur-[1px] rounded-xl">
                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-medium">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  กำลังวาดใบสรุป...
                </div>
              </div>
            )}
            {previewUrls[pageIdx] ? (
              <img
                src={previewUrls[pageIdx]}
                alt={`ตัวอย่างใบสรุปหน้า ${pageIdx + 1}`}
                className="w-full max-w-[640px] h-auto rounded-lg border border-[#CBD5E1] shadow-[0_8px_24px_rgba(15,23,42,0.12)]"
              />
            ) : (
              <div className="text-xs text-[#64748B]">กำลังเตรียมตัวอย่างกระดาษ...</div>
            )}
          </div>

          {previewUrls.length > 1 && (
            <div className="flex items-center justify-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
                disabled={pageIdx === 0}
              >
                หน้าก่อนหน้า
              </Button>
              <span className="text-xs font-medium text-[#334155] tabular-nums">
                หน้า {pageIdx + 1} / {previewUrls.length}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPageIdx((i) => Math.min(previewUrls.length - 1, i + 1))}
                disabled={pageIdx >= previewUrls.length - 1}
              >
                หน้าถัดไป
              </Button>
            </div>
          )}
        </div>

        {notice && (
          <p className="text-xs font-medium text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-3 py-2">
            {notice}
          </p>
        )}

        {/* Export & Share Actions */}
        <div className="flex flex-wrap gap-2 justify-between items-center pt-1">
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="md" onClick={handleDownloadPdf} disabled={rendering || canvases.length === 0}>
              <FileText className="w-4 h-4" />
              ดาวน์โหลด PDF
            </Button>
            <Button variant="secondary" size="md" onClick={handleDownloadPng} disabled={rendering || canvases.length === 0}>
              <ImageIcon className="w-4 h-4 text-[#7C3AED]" />
              บันทึกรูป PNG
            </Button>
            <Button variant="emerald" size="md" onClick={handleShare} disabled={rendering || canvases.length === 0}>
              <Share2 className="w-4 h-4" />
              แชร์ส่งไฟล์
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={handleCopyText}>
              {copied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'คัดลอกแล้ว' : 'คัดลอกข้อความส่งแชท'}
            </Button>
            <Button variant="secondary" size="sm" onClick={handlePrint} disabled={rendering || canvases.length === 0}>
              <Printer className="w-3.5 h-3.5" />
              พิมพ์
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <Download className="w-3.5 h-3.5 hidden" />
              ปิด
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
