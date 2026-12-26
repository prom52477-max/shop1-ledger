import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  FileSpreadsheet,
  Printer,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ShopMeta, ShopState, Transaction } from '../../types/shop';
import {
  exportCreditsCSV,
  exportShelfCSV,
  exportToJson,
  exportTransactionsCSV,
  parseImportedJson,
  parseTransactionsCSV,
} from '../../utils/format';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Modal } from '../ui/Modal';

interface BackupSettingsViewProps {
  state: ShopState;
  onUpdateMeta: (patch: Partial<ShopMeta>) => void;
  onImportState: (next: ShopState) => void;
  onImportTransactionsCSV: (rows: Omit<Transaction, 'id'>[]) => void;
  onClearAll: () => void;
}

export const BackupSettingsView: React.FC<BackupSettingsViewProps> = ({
  state,
  onUpdateMeta,
  onImportState,
  onImportTransactionsCSV,
  onClearAll,
}) => {
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [shopName, setShopName] = useState(state.meta.shopName);
  const [dailyGoal, setDailyGoal] = useState(state.meta.dailyGoal > 0 ? String(state.meta.dailyGoal) : '');
  const [savedNotice, setSavedNotice] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedGoal = dailyGoal.trim() ? Math.max(0, Number(dailyGoal) || 0) : 0;
    onUpdateMeta({
      shopName: shopName.trim() || 'ร้านค้า 1',
      dailyGoal: parsedGoal,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleJsonImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const parsed = parseImportedJson(await file.text());
      onImportState(parsed);
      setShopName(parsed.meta.shopName);
      setDailyGoal(parsed.meta.dailyGoal > 0 ? String(parsed.meta.dailyGoal) : '');
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์สำรอง .JSON นี้ได้',
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const rows = parseTransactionsCSV(await file.text());
      onImportTransactionsCSV(rows);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ CSV นี้ได้',
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      {/* Left: Shop Settings */}
      <div className="space-y-5">
        <Card padding="md" className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">ข้อมูลร้านค้า</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              ตั้งชื่อร้านและเป้าหมายยอดขายประจำวัน (เว้นว่างไว้หากไม่ต้องการแสดงแถบเป้าหมาย)
            </p>
          </div>
          <form onSubmit={handleSave} className="space-y-3.5">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">ชื่อร้าน</span>
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="ร้านค้า 1"
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">เป้าหมายยอดขายต่อวัน (บาท)</span>
              <input
                type="number"
                min="0"
                step="any"
                value={dailyGoal}
                onChange={(e) => setDailyGoal(e.target.value)}
                placeholder="0 (ไม่แสดงแถบเป้าหมาย)"
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
              />
            </label>
            <div className="flex justify-end pt-1">
              <Button variant="primary" size="md" type="submit">
                {savedNotice ? (
                  <>
                    <Check className="w-4 h-4" />
                    บันทึกแล้ว
                  </>
                ) : (
                  'บันทึกการตั้งค่า'
                )}
              </Button>
            </div>
          </form>
        </Card>

        <Card padding="md" className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">สถานะการจัดเก็บข้อมูล</h2>
            <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
              ระบบนี้ใช้งานฟรี 100% ข้อมูลจริงทั้งหมดถูกจัดเก็บไว้ในเบราว์เซอร์เครื่องนี้ (localStorage)
              แนะนำให้ดาวน์โหลดไฟล์สำรอง .JSON เก็บไว้เป็นระยะ
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2.5 text-center pt-1">
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
              <p className="text-lg font-semibold text-[#0F172A] tabular-nums">
                {state.transactions.length}
              </p>
              <p className="text-[11px] text-[#64748B]">รายการบัญชี</p>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
              <p className="text-lg font-semibold text-[#0F172A] tabular-nums">
                {state.credits.length}
              </p>
              <p className="text-[11px] text-[#64748B]">บิลเซ็นของ</p>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
              <p className="text-lg font-semibold text-[#0F172A] tabular-nums">
                {state.shelfItems.length}
              </p>
              <p className="text-[11px] text-[#64748B]">รายการสินค้า</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Right: Backup / CSV Import / Export / Clear */}
      <div className="space-y-5">
        <Card padding="md" className="space-y-3.5">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">สำรองและนำเข้าข้อมูลจริง</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              สำรองทั้งหมดเป็น .JSON หรือนำเข้าตารางรายรับ-รายจ่ายเดิมของคุณจากไฟล์ .CSV
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="md" onClick={() => exportToJson(state)}>
              <Download className="w-4 h-4" />
              ดาวน์โหลดสำรอง (.JSON)
            </Button>
            <Button variant="secondary" size="md" onClick={() => jsonInputRef.current?.click()}>
              <Upload className="w-4 h-4" />
              กู้คืนจาก .JSON
            </Button>
            <Button variant="secondary" size="md" onClick={() => csvInputRef.current?.click()}>
              <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
              นำเข้าบัญชีจาก .CSV
            </Button>
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleJsonImport}
              className="hidden"
            />
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvImport}
              className="hidden"
            />
          </div>
          {importError && (
            <p className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
              {importError}
            </p>
          )}
        </Card>

        <Card padding="md" className="space-y-3.5">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">ส่งออก Excel (CSV) และพิมพ์รายงาน</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              เข้ารหัส UTF-8 BOM เปิดใน Excel และ Google Sheets ภาษาไทยไม่เพี้ยน
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Button
              variant="secondary"
              size="md"
              onClick={() => exportTransactionsCSV(state.transactions)}
              className="justify-start"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
              บัญชีรายรับ-รายจ่าย
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => exportCreditsCSV(state.credits)}
              className="justify-start"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#D97706]" />
              สมุดเซ็นของและโน๊ต
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => exportShelfCSV(state.shelfItems)}
              className="justify-start"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#2563EB]" />
              รายการของรอวางขาย
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => window.print()}
              className="justify-start"
            >
              <Printer className="w-4 h-4 text-[#475569]" />
              พิมพ์ / บันทึกเป็น PDF
            </Button>
          </div>
        </Card>

        <Card padding="md" className="flex flex-wrap items-center justify-between gap-3 border-[#FECACA]">
          <div>
            <h2 className="text-sm font-semibold text-[#991B1B]">ล้างข้อมูลทั้งหมด</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              รีเซ็ตบัญชี สมุดเซ็นของ และรายการสินค้ากลับเป็น 0 รายการ
            </p>
          </div>
          <Button variant="danger" size="sm" onClick={() => setConfirmClearOpen(true)}>
            <Trash2 className="w-3.5 h-3.5" />
            ล้างข้อมูลทั้งหมด
          </Button>
        </Card>
      </div>

      <Modal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="ยืนยันการล้างข้อมูลทั้งหมด"
        subtitle="แนะนำให้ดาวน์โหลดไฟล์สำรอง .JSON เก็บไว้ก่อนดำเนินการ"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#475569] leading-relaxed">
            ข้อมูลรายรับ-รายจ่าย บิลเซ็นของ และรายการสินค้าทั้งหมดจะถูกล้างออกจากเครื่องนี้
            (คุณยังสามารถกดปุ่ม &ldquo;เลิกทำ&rdquo; บนแถบแจ้งเตือนได้ทันทีหลังล้าง)
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="md" onClick={() => setConfirmClearOpen(false)}>
              ยกเลิก
            </Button>
            <Button
              variant="danger"
              size="md"
              onClick={() => {
                setConfirmClearOpen(false);
                onClearAll();
              }}
            >
              ยืนยันล้างข้อมูล
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
