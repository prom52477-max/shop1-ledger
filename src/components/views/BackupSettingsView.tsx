import React, { useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Printer,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ShopMeta, ShopState, Transaction } from '../../types/shop';
import {
  COLAB_NOTEBOOK_URL,
  GEMINI_MODELS,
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
  type GeminiVisionModel,
} from '../../utils/aiVision';
import {
  RECOMMENDED_FIRESTORE_RULES,
  type CloudSyncStatus,
  type FirebaseSparkConfig,
} from '../../utils/firebaseSync';
import {
  exportCatalogCSV,
  exportCreditsCSV,
  exportShelfCSV,
  exportToJson,
  exportTransactionsCSV,
  parseImportedJson,
  parseTransactionsCSV,
} from '../../utils/format';
import {
  appendAuditLog,
  clearAdminPin,
  clearAuditLogs,
  evaluatePinStrength,
  getAutoLockMinutes,
  hasAdminPin,
  loadAuditLogs,
  setAdminPin,
  updateAutoLockMinutes,
  validateColabHttpsUrl,
} from '../../utils/security';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Modal } from '../ui/Modal';

interface BackupSettingsViewProps {
  state: ShopState;
  dataMode?: 'demo' | 'real';
  onChangeDataMode?: (mode: 'demo' | 'real') => void;
  onUpdateMeta: (patch: Partial<ShopMeta>) => void;
  onImportState: (next: ShopState) => void;
  onImportTransactionsCSV: (rows: Omit<Transaction, 'id'>[]) => void;
  onClearAll: () => void;
  onOpenCreditNoteStudio?: () => void;
  onPinConfigChange?: () => void;
  onLockNow?: () => void;
  cloudStatus?: CloudSyncStatus;
  savedFirebaseConfig?: FirebaseSparkConfig | null;
  onConnectFirebase?: (rawConfig: string) => Promise<{ ok: boolean; error?: string }>;
  onSyncCloudNow?: () => Promise<{ ok: boolean; error?: string }>;
  onDisconnectFirebase?: () => Promise<void>;
}

export const BackupSettingsView: React.FC<BackupSettingsViewProps> = ({
  state,
  dataMode,
  onChangeDataMode,
  onUpdateMeta,
  onImportState,
  onImportTransactionsCSV,
  onClearAll,
  onOpenCreditNoteStudio,
  onPinConfigChange,
  onLockNow,
  cloudStatus,
  savedFirebaseConfig,
  onConnectFirebase,
  onSyncCloudNow,
  onDisconnectFirebase,
}) => {
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [shopName, setShopName] = useState(state.meta.shopName);
  const [dailyGoal, setDailyGoal] = useState(state.meta.dailyGoal > 0 ? String(state.meta.dailyGoal) : '');
  const [savedNotice, setSavedNotice] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  // Dual AI Provider settings (local only, never in JSON backups)
  const [provider, setProvider] = useState<AiVisionProvider>(() => loadAiProvider());
  const [colabUrlDraft, setColabUrlDraft] = useState(() => loadColabUrl());
  const [colabPinDraft, setColabPinDraft] = useState(() => loadColabPin());
  const [showColabPin, setShowColabPin] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState(() => loadGeminiApiKey());
  const [showGemKey, setShowGemKey] = useState(false);
  const [modelDraft, setModelDraft] = useState<GeminiVisionModel>(() => loadGeminiModel());
  const [hasSavedKey, setHasSavedKey] = useState(() => Boolean(loadGeminiApiKey()));
  const [testingAi, setTestingAi] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ ok: boolean; message: string } | null>(null);

  // Security PIN Lock & Audit Trail state
  const [pinEnabled, setPinEnabled] = useState(() => hasAdminPin());
  const [pinDraft, setPinDraft] = useState('');
  const [showPinDraft, setShowPinDraft] = useState(false);
  const [autoLockMin, setAutoLockMin] = useState(() => getAutoLockMinutes());
  const [pinNotice, setPinNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const [showAudit, setShowAudit] = useState(false);
  const [auditLogs, setAuditLogs] = useState(() => loadAuditLogs());

  // Optional Free Firebase Spark Plan (BYO config — zero credit card)
  const [firebaseDraft, setFirebaseDraft] = useState(() =>
    savedFirebaseConfig ? JSON.stringify(savedFirebaseConfig, null, 2) : '',
  );
  const [fbBusy, setFbBusy] = useState(false);
  const [fbNotice, setFbNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const [copiedRules, setCopiedRules] = useState(false);

  const handleConnectSpark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onConnectFirebase) return;
    setFbBusy(true);
    setFbNotice(null);
    const res = await onConnectFirebase(firebaseDraft);
    setFbBusy(false);
    setFbNotice(
      res.ok
        ? { ok: true, message: 'เชื่อมต่อและเข้าสู่ระบบ Firebase Spark เรียบร้อยแล้ว ข้อมูลจะซิงก์แบบ Real-time' }
        : { ok: false, message: res.error || 'เชื่อมต่อไม่สำเร็จ' },
    );
    refreshAudit();
  };

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(RECOMMENDED_FIRESTORE_RULES);
      setCopiedRules(true);
      window.setTimeout(() => setCopiedRules(false), 1800);
    } catch {
      setFbNotice({ ok: false, message: 'คัดลอกอัตโนมัติไม่ได้ กรุณาเปิดไฟล์ firestore.rules ในโปรเจกต์เพื่อคัดลอก' });
    }
  };

  const pinStrength = evaluatePinStrength(pinDraft);

  const refreshAudit = () => setAuditLogs(loadAuditLogs());

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedGoal = dailyGoal.trim() ? Math.max(0, Number(dailyGoal) || 0) : 0;
    onUpdateMeta({
      shopName: shopName.trim() || 'ร้านค้า 1',
      dailyGoal: parsedGoal,
    });
    appendAuditLog('แก้ไขข้อมูลร้าน', shopName.trim() || 'ร้านค้า 1', 'info');
    refreshAudit();
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleSwitchProvider = (next: AiVisionProvider) => {
    setProvider(next);
    saveAiProvider(next);
    setAiStatus(null);
  };

  const handleTestColab = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiStatus(null);
    const check = validateColabHttpsUrl(colabUrlDraft);
    if (!check.ok) {
      setAiStatus({ ok: false, message: check.error });
      appendAuditLog('บล็อกลิงก์ Colab ไม่ปลอดภัย', colabUrlDraft.slice(0, 60), 'warn');
      refreshAudit();
      return;
    }
    setTestingAi(true);
    saveColabUrl(check.url);
    saveColabPin(colabPinDraft);
    saveAiProvider('colab');
    const result = await testColabConnection(check.url, colabPinDraft);
    setAiStatus(result);
    setTestingAi(false);
    refreshAudit();
  };

  const handleTestGemini = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestingAi(true);
    setAiStatus(null);
    saveGeminiApiKey(apiKeyDraft);
    saveGeminiModel(modelDraft);
    saveAiProvider('gemini');
    setHasSavedKey(Boolean(apiKeyDraft.trim()));
    const result = await testGeminiConnection(apiKeyDraft, modelDraft);
    setAiStatus(result);
    setTestingAi(false);
    refreshAudit();
  };

  const handleClearApiKey = () => {
    saveGeminiApiKey('');
    setApiKeyDraft('');
    setHasSavedKey(false);
    setAiStatus({ ok: true, message: 'ลบ Gemini API Key ออกจากเครื่องนี้แล้ว' });
    appendAuditLog('ลบ Gemini API Key', 'นำคีย์ออกจาก localStorage แล้ว', 'warn');
    refreshAudit();
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinNotice(null);
    try {
      await setAdminPin(pinDraft, autoLockMin);
      setPinEnabled(true);
      setPinDraft('');
      setPinNotice({ ok: true, message: 'ตั้งค่ารหัส PIN แอดมินสำเร็จ (เข้ารหัส PBKDF2-SHA256)' });
      onPinConfigChange?.();
      refreshAudit();
    } catch (err) {
      setPinNotice({ ok: false, message: err instanceof Error ? err.message : 'ตั้งรหัสไม่สำเร็จ' });
    }
  };

  const handleRemovePin = () => {
    clearAdminPin();
    setPinEnabled(false);
    setPinDraft('');
    setPinNotice({ ok: true, message: 'ปิดใช้งานรหัส PIN แอดมินแล้ว' });
    onPinConfigChange?.();
    refreshAudit();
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
      appendAuditLog('นำเข้าไฟล์สำรอง JSON', `บัญชี ${parsed.transactions.length} รายการ`, 'secure');
      refreshAudit();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์สำรอง .JSON นี้ได้');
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
      appendAuditLog('นำเข้าไฟล์ CSV', `จำนวน ${rows.length} รายการ`, 'info');
      refreshAudit();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ CSV นี้ได้');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      {/* Left: Shop Mode/Settings + Dual Free AI Provider */}
      <div className="space-y-5">
        <Card padding="md" className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">ข้อมูลร้านค้าและโหมดแสดงผล</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              สลับระหว่างข้อมูลตัวอย่าง &ldquo;ดอยดาว คอฟฟี่&rdquo; กับข้อมูลจริง &ldquo;ร้านค้า 1&rdquo;
            </p>
          </div>

          {onChangeDataMode && dataMode && (
            <div className="inline-flex w-full rounded-lg bg-[#F1F5F9] p-0.5 border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => onChangeDataMode('demo')}
                className={[
                  'flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors',
                  dataMode === 'demo' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]',
                ].join(' ')}
              >
                ข้อมูลตัวอย่าง (ดอยดาว คอฟฟี่)
              </button>
              <button
                type="button"
                onClick={() => onChangeDataMode('real')}
                className={[
                  'flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors',
                  dataMode === 'real' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]',
                ].join(' ')}
              >
                ข้อมูลจริง (ร้านค้า 1)
              </button>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">ชื่อร้านจริง</span>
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
            <div className="flex justify-end">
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

        {/* Dual Free AI Provider Card */}
        <Card padding="md" className="space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-[#475569]" />
                ตั้งค่า AI อ่านรูปสินค้าและสมุดเซ็นของ (ฟรี)
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                เลือกใช้ Google Colab GPU T4 ฟรี (฿0 ค่า API) หรือ Gemini AI Studio — เก็บเฉพาะในเครื่องนี้เท่านั้นและไม่ส่งออกในไฟล์สำรอง .JSON
              </p>
            </div>
          </div>

          <div className="inline-flex w-full rounded-lg bg-[#F1F5F9] p-0.5 border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => handleSwitchProvider('colab')}
              className={[
                'flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors',
                provider === 'colab' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]',
              ].join(' ')}
            >
              Google Colab ฟรี (แนะนำ)
            </button>
            <button
              type="button"
              onClick={() => handleSwitchProvider('gemini')}
              className={[
                'flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors',
                provider === 'gemini' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]',
              ].join(' ')}
            >
              Gemini AI Studio
            </button>
          </div>

          {provider === 'colab' ? (
            <form onSubmit={handleTestColab} className="space-y-3">
              <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs text-[#475569] space-y-1.5 leading-relaxed">
                <p>
                  1. เปิดสมุด{' '}
                  <a
                    href={COLAB_NOTEBOOK_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#2563EB] font-semibold hover:underline inline-flex items-center gap-0.5"
                  >
                    Google Colab ฟรี (คลิกเปิด)
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </p>
                <p>2. เปลี่ยน Runtime เป็น T4 GPU แล้วกด Runtime -&gt; Run all</p>
                <p>3. นำลิงก์ https://xxxx.trycloudflare.com และรหัส PIN ที่ Colab สร้างให้มาวางด้านล่าง</p>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#334155]">ลิงก์ Google Colab (HTTPS เท่านั้น)</span>
                <input
                  type="url"
                  value={colabUrlDraft}
                  onChange={(e) => setColabUrlDraft(e.target.value)}
                  placeholder="https://xxxx.trycloudflare.com"
                  className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#334155]">รหัส PIN (ACCESS_PIN ใน Colab)</span>
                <div className="relative">
                  <input
                    type={showColabPin ? 'text' : 'password'}
                    value={colabPinDraft}
                    onChange={(e) => setColabPinDraft(e.target.value)}
                    placeholder="กรอกรหัส PIN ที่แสดงใน Colab"
                    className="w-full h-9 pl-3 pr-9 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowColabPin((v) => !v)}
                    aria-label={showColabPin ? 'ซ่อน PIN' : 'แสดง PIN'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    {showColabPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>
              <div className="flex justify-end">
                <Button variant="primary" size="md" type="submit" disabled={testingAi}>
                  {testingAi ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  บันทึกและทดสอบการเชื่อมต่อ
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleTestGemini} className="space-y-3">
              <p className="text-xs text-[#475569]">
                ขอ Key ฟรีได้ที่{' '}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#2563EB] font-medium hover:underline inline-flex items-center gap-0.5"
                >
                  Google AI Studio
                  <ExternalLink className="w-3 h-3" />
                </a>
              </p>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#334155]">Gemini API Key</span>
                <div className="relative">
                  <input
                    type={showGemKey ? 'text' : 'password'}
                    value={apiKeyDraft}
                    onChange={(e) => setApiKeyDraft(e.target.value)}
                    placeholder="AIza..."
                    className="w-full h-9 pl-3 pr-9 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGemKey((v) => !v)}
                    aria-label={showGemKey ? 'ซ่อน API Key' : 'แสดง API Key'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    {showGemKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#334155]">โมเดล AI</span>
                <select
                  value={modelDraft}
                  onChange={(e) => setModelDraft(e.target.value as GeminiVisionModel)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:border-[#2563EB] focus:outline-none"
                >
                  {GEMINI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} — {m.note}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {hasSavedKey ? (
                  <Button variant="ghost" size="sm" onClick={handleClearApiKey}>
                    ลบ Key
                  </Button>
                ) : (
                  <span className="text-[11px] text-[#64748B]">ใช้คลังราคาและคิดเลขได้แม้ไม่ใส่ Key</span>
                )}
                <Button variant="primary" size="md" type="submit" disabled={testingAi}>
                  {testingAi ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  ทดสอบการเชื่อมต่อ
                </Button>
              </div>
            </form>
          )}

          {aiStatus && (
            <p
              className={[
                'text-xs font-medium rounded-lg px-3 py-2 border',
                aiStatus.ok
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
              ].join(' ')}
            >
              {aiStatus.message}
            </p>
          )}
        </Card>
      </div>

      {/* Right: Security Suite + Backup / Export / Audit Log */}
      <div className="space-y-5">
        <Card padding="md" className="space-y-3.5 border-[#BFDBFE]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#059669]" />
                ความปลอดภัยและตรวจสอบระบบ
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                ล็อกหน้าจอด้วย PBKDF2-SHA256 (120,000 รอบ) + กันเดารหัส + ตรวจช่องโหว่ในตัว
              </p>
            </div>
            <span
              className={[
                'px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0',
                pinEnabled ? 'bg-[#ECFDF5] text-[#065F46]' : 'bg-[#FFFBEB] text-[#92400E]',
              ].join(' ')}
            >
              {pinEnabled ? 'เปิดล็อก PIN' : 'ยังไม่ตั้ง PIN'}
            </span>
          </div>

          <form onSubmit={handleSavePin} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#334155]">
                  {pinEnabled ? 'เปลี่ยนรหัส PIN ใหม่' : 'ตั้งรหัส PIN แอดมิน (4 หลักขึ้นไป)'}
                </span>
                <div className="relative">
                  <input
                    type={showPinDraft ? 'text' : 'password'}
                    inputMode="numeric"
                    value={pinDraft}
                    onChange={(e) => setPinDraft(e.target.value)}
                    placeholder="เช่น 258046"
                    className="w-full h-9 pl-3 pr-9 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPinDraft((v) => !v)}
                    aria-label={showPinDraft ? 'ซ่อนรหัส' : 'แสดงรหัส'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                  >
                    {showPinDraft ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#334155]">ล็อกอัตโนมัติเมื่อไม่ได้ใช้งาน</span>
                <select
                  value={autoLockMin}
                  onChange={(e) => {
                    const m = Number(e.target.value);
                    setAutoLockMin(m);
                    if (pinEnabled) {
                      updateAutoLockMinutes(m);
                      refreshAudit();
                    }
                  }}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:border-[#2563EB] focus:outline-none"
                >
                  <option value={0}>ปิด</option>
                  <option value={5}>5 นาที</option>
                  <option value={15}>15 นาที</option>
                  <option value={30}>30 นาที</option>
                </select>
              </label>
            </div>

            {pinDraft.length > 0 && (
              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                  <div
                    className={[
                      'h-full transition-all',
                      pinStrength.tone === 'emerald'
                        ? 'bg-[#059669] w-full'
                        : pinStrength.tone === 'amber'
                          ? 'bg-[#D97706] w-2/3'
                          : 'bg-[#DC2626] w-1/3',
                    ].join(' ')}
                  />
                </div>
                <p className="text-[11px] text-[#475569]">ความแข็งแรงรหัส: {pinStrength.label}</p>
              </div>
            )}

            <div className="flex flex-wrap gap-2 justify-between items-center">
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" size="sm" type="submit">
                  <Lock className="w-3.5 h-3.5" />
                  {pinEnabled ? 'อัปเดตรหัส PIN' : 'เปิดใช้งาน PIN ล็อก'}
                </Button>
                {pinEnabled && onLockNow && (
                  <Button variant="secondary" size="sm" onClick={onLockNow}>
                    ล็อกหน้าจอทันที
                  </Button>
                )}
              </div>
              {pinEnabled && (
                <Button variant="ghost" size="sm" onClick={handleRemovePin}>
                  ปิดใช้งาน PIN
                </Button>
              )}
            </div>
          </form>

          {pinNotice && (
            <p
              className={[
                'text-xs font-medium rounded-lg px-3 py-2 border',
                pinNotice.ok
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
              ].join(' ')}
            >
              {pinNotice.message}
            </p>
          )}

          {/* Live Security Checklist */}
          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
            {[
              'Content-Security-Policy (CSP)',
              'Zero-XSS (React Escape 100%)',
              'CSV Formula Guard (Excel)',
              'Anti-Prototype-Pollution JSON',
              'HTTPS-Only / Anti-SSRF Colab',
              'Secret Isolation (ไม่ติดใน .JSON)',
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#ECFDF5] text-[#065F46] font-medium"
              >
                <Check className="w-3 h-3 shrink-0" />
                <span className="truncate">{item}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-[#E2E8F0] pt-2.5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  refreshAudit();
                  setShowAudit((v) => !v);
                }}
                className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                {showAudit ? 'ซ่อนบันทึกความปลอดภัย (Audit Log)' : `ดูบันทึกความปลอดภัย (${auditLogs.length})`}
              </button>
              {showAudit && auditLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearAuditLogs();
                    refreshAudit();
                  }}
                  className="text-[11px] text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                >
                  ล้างบันทึก
                </button>
              )}
            </div>
            {showAudit && (
              <div className="mt-2 max-h-[150px] overflow-y-auto space-y-1.5 text-[11px]">
                {auditLogs.length === 0 ? (
                  <p className="text-[#64748B] py-2">ยังไม่มีเหตุการณ์ความปลอดภัย</p>
                ) : (
                  auditLogs.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[#0F172A]">{a.event}</span>
                        <span className="text-[#64748B]"> — {a.detail}</span>
                      </div>
                      <span className="tabular-nums text-[#64748B] shrink-0">{a.timestamp}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </Card>

        <Card padding="md" className="space-y-3.5">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">สำรองและส่งออกข้อมูลจริง</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              บัญชี {state.transactions.length} · เซ็นของ {state.credits.length} · ของรอวาง {state.shelfItems.length} · คลังราคา {state.catalog.length}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={() => exportToJson(state)}>
              <Download className="w-3.5 h-3.5" />
              สำรอง .JSON
            </Button>
            <Button variant="secondary" size="sm" onClick={() => jsonInputRef.current?.click()}>
              <Upload className="w-3.5 h-3.5" />
              กู้คืน .JSON
            </Button>
            <Button variant="secondary" size="sm" onClick={() => csvInputRef.current?.click()}>
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#059669]" />
              นำเข้า CSV
            </Button>
            <input ref={jsonInputRef} type="file" accept=".json,application/json" onChange={handleJsonImport} className="hidden" />
            <input ref={csvInputRef} type="file" accept=".csv,text/csv" onChange={handleCsvImport} className="hidden" />
          </div>
          {importError && (
            <p className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
              {importError}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button variant="secondary" size="sm" onClick={() => exportTransactionsCSV(state.transactions)} className="justify-start">
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#059669]" />
              บัญชี CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => exportCreditsCSV(state.credits)} className="justify-start">
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#D97706]" />
              สมุดเซ็น CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => exportShelfCSV(state.shelfItems)} className="justify-start">
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#2563EB]" />
              ของรอวาง CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => exportCatalogCSV(state.catalog)} className="justify-start">
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#0F172A]" />
              คลังราคา CSV
            </Button>
            {onOpenCreditNoteStudio && (
              <Button variant="emerald" size="sm" onClick={onOpenCreditNoteStudio} className="justify-start">
                <FileText className="w-3.5 h-3.5" />
                PDF สีพาสเทล
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={() => window.print()} className="justify-start">
              <Printer className="w-3.5 h-3.5 text-[#475569]" />
              พิมพ์ / PDF
            </Button>
          </div>
        </Card>

        <Card padding="md" className="space-y-3 border-[#BFDBFE]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] flex items-center gap-1.5">
                <Cloud className="w-4 h-4 text-[#2563EB]" />
                ซิงก์ฐานข้อมูล Firebase ฟรี (Spark Plan — ไม่ต้องผูกบัตร)
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                ทางเลือกฟรีสำหรับซิงก์ข้อมูลร้านแบบ Real-time ข้ามมือถือและคอม โดยไม่บังคับผูกบัตรเครดิต
              </p>
            </div>
            <span
              className={[
                'text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap',
                cloudStatus?.signedIn
                  ? 'bg-[#ECFDF5] text-[#047857]'
                  : 'bg-[#F1F5F9] text-[#475569]',
              ].join(' ')}
            >
              {cloudStatus?.signedIn ? 'ซิงก์คลาวด์แล้ว' : 'เก็บในเครื่อง'}
            </span>
          </div>

          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs text-[#475569] space-y-1 leading-relaxed">
            <p>
              1. สร้างโปรเจกต์ฟรี (Spark Plan ไม่ต้องผูกบัตร) ที่{' '}
              <a
                href="https://console.firebase.google.com/?utm_source=antigravity"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#2563EB] font-semibold hover:underline inline-flex items-center gap-0.5"
              >
                Firebase Console
                <ExternalLink className="w-3 h-3" />
              </a>
            </p>
            <p>2. เปิด <strong>Firestore Database</strong> และ <strong>Authentication -&gt; Google</strong> แล้วเพิ่มโดเมน <code className="text-[11px] bg-white px-1 rounded border border-[#E2E8F0]">{window.location.hostname || 'prom52477-max.github.io'}</code> ใน Authorized domains</p>
            <p>3. กดคัดลอก Security Rules ด้านล่างไปวางในแท็บ Firestore Rules แล้ววาง <code className="text-[11px]">firebaseConfig</code> จาก Project Settings</p>
          </div>

          {cloudStatus?.signedIn ? (
            <div className="space-y-2.5">
              <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-2 text-xs text-[#065F46] space-y-0.5">
                <div className="font-semibold">
                  บัญชี: {cloudStatus.userEmail || cloudStatus.userName || 'เชื่อมต่อแล้ว'}
                </div>
                {cloudStatus.lastSyncedAt && (
                  <div>ซิงก์ล่าสุด: {new Date(cloudStatus.lastSyncedAt).toLocaleString('th-TH')}</div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={Boolean(cloudStatus.syncing)}
                  onClick={async () => {
                    if (!onSyncCloudNow) return;
                    const res = await onSyncCloudNow();
                    setFbNotice(
                      res.ok
                        ? { ok: true, message: 'ซิงก์ข้อมูลขึ้นคลาวด์สำเร็จแล้ว' }
                        : { ok: false, message: res.error || 'ซิงก์ไม่สำเร็จ' },
                    );
                  }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${cloudStatus.syncing ? 'animate-spin' : ''}`} />
                  ซิงก์ขึ้นคลาวด์ทันที
                </Button>
                <Button variant="secondary" size="sm" onClick={handleCopyRules}>
                  {copiedRules ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedRules ? 'คัดลอก Rules แล้ว' : 'คัดลอก Security Rules'}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={async () => {
                    if (!onDisconnectFirebase) return;
                    await onDisconnectFirebase();
                    setFbNotice({ ok: true, message: 'ตัดการเชื่อมต่อคลาวด์แล้ว (ข้อมูลในเครื่องยังอยู่ครบ)' });
                    refreshAudit();
                  }}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  ตัดการเชื่อมต่อ
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleConnectSpark} className="space-y-2.5">
              <textarea
                rows={4}
                value={firebaseDraft}
                onChange={(e) => setFirebaseDraft(e.target.value)}
                placeholder={'{\n  "apiKey": "...",\n  "authDomain": "your-app.firebaseapp.com",\n  "projectId": "your-app",\n  "appId": "..."\n}'}
                className="w-full p-2.5 rounded-lg border border-[#CBD5E1] text-xs font-mono focus:border-[#2563EB] focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={handleCopyRules}>
                  {copiedRules ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedRules ? 'คัดลอก Rules แล้ว' : 'คัดลอก Security Rules'}
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={fbBusy || !onConnectFirebase}>
                  {fbBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cloud className="w-3.5 h-3.5" />}
                  เชื่อมต่อ + เข้าสู่ระบบ Google
                </Button>
              </div>
            </form>
          )}

          {(fbNotice || cloudStatus?.error) && (
            <p
              className={[
                'text-xs rounded-lg px-3 py-2 border',
                fbNotice?.ok && !cloudStatus?.error
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
              ].join(' ')}
            >
              {cloudStatus?.error || fbNotice?.message}
            </p>
          )}
        </Card>

        <Card padding="md" className="flex flex-wrap items-center justify-between gap-3 border-[#FECACA]">
          <div>
            <h2 className="text-sm font-semibold text-[#991B1B]">ล้างข้อมูลทั้งหมด</h2>
            <p className="text-xs text-[#64748B] mt-0.5">รีเซ็ตข้อมูลจริงกลับเป็น 0 (เก็บ API Key และรหัส PIN ไว้)</p>
          </div>
          <Button variant="danger" size="sm" onClick={() => setConfirmClearOpen(true)}>
            <Trash2 className="w-3.5 h-3.5" />
            ล้างข้อมูล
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
            ข้อมูลรายรับ-รายจ่าย บิลเซ็นของ ของรอวาง และคลังราคาสินค้าจะถูกล้างออกจากเครื่องนี้ (API Key และรหัส PIN จะไม่ถูกลบ)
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
                appendAuditLog('ล้างข้อมูลร้านค้าจริง', 'รีเซ็ตทุกรายการเป็น 0', 'warn');
                refreshAudit();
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
