import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { getPinLockoutRemainingMs, verifyAdminPin } from '../../utils/security';

interface SecurityLockOverlayProps {
  open: boolean;
  shopName: string;
  onUnlock: () => void;
}

export const SecurityLockOverlay: React.FC<SecurityLockOverlayProps> = ({
  open,
  shopName,
  onUnlock,
}) => {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [lockoutSec, setLockoutSec] = useState(0);

  useEffect(() => {
    if (!open) return;
    setPin('');
    setErrorMsg('');
    const check = () => {
      const ms = getPinLockoutRemainingMs();
      setLockoutSec(ms > 0 ? Math.ceil(ms / 1000) : 0);
    };
    check();
    const id = window.setInterval(check, 500);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || lockoutSec > 0) return;
    if (!pin.trim()) {
      setErrorMsg('กรุณากรอกรหัส PIN เพื่อปลดล็อก');
      setShakeKey((k) => k + 1);
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await verifyAdminPin(pin);
      if (res.ok) {
        setPin('');
        onUnlock();
      } else {
        setErrorMsg(res.message);
        setShakeKey((k) => k + 1);
        setPin('');
        if (res.lockoutMs > 0) setLockoutSec(Math.ceil(res.lockoutMs / 1000));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="หน้าจอล็อกความปลอดภัย"
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-[#07101F]/78 backdrop-blur-2xl"
    >
      <motion.form
        key={shakeKey}
        onSubmit={handleSubmit}
        initial={{ opacity: 0, scale: 0.96, x: 0 }}
        animate={{
          opacity: 1,
          scale: 1,
          x: shakeKey > 0 ? [0, -10, 10, -7, 7, 0] : 0,
        }}
        transition={{ duration: shakeKey > 0 ? 0.34 : 0.2 }}
        className="w-full max-w-sm rounded-3xl bg-white/12 border border-white/25 p-6 text-white shadow-[0_32px_80px_rgba(0,0,0,0.45)] space-y-5"
      >
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-sky-500/25 border border-sky-300/35 flex items-center justify-center">
            <Lock className="w-6 h-6 text-sky-200" />
          </div>
          <h2 className="text-lg font-semibold tracking-tight">{shopName} — ล็อกหน้าจอ</h2>
          <p className="text-xs text-slate-300">
            ป้องกันด้วย PBKDF2-SHA256 (120,000 รอบ) กรุณาใส่รหัส PIN แอดมิน
          </p>
        </div>

        <div className="space-y-2">
          <div className="relative">
            <input
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              autoFocus
              disabled={lockoutSec > 0 || submitting}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setErrorMsg('');
              }}
              placeholder="กรอกรหัส PIN"
              aria-label="รหัส PIN แอดมิน"
              className="w-full h-11 pl-4 pr-11 rounded-xl bg-white/12 border border-white/25 text-white placeholder:text-slate-400 text-sm tracking-widest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              aria-label={showPin ? 'ซ่อนรหัส PIN' : 'แสดงรหัส PIN'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-300 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <div aria-live="polite" className="min-h-[18px]">
            {lockoutSec > 0 ? (
              <p className="text-xs text-amber-300 font-medium text-center tabular-nums">
                ล็อกชั่วคราว กรุณารอ {lockoutSec} วินาที
              </p>
            ) : errorMsg ? (
              <p className="text-xs text-rose-300 font-medium text-center">{errorMsg}</p>
            ) : null}
          </div>
        </div>

        <button
          type="submit"
          disabled={lockoutSec > 0 || submitting}
          className="w-full h-11 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-[#07101F] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <ShieldCheck className="w-4 h-4" />
          {submitting ? 'กำลังตรวจสอบ...' : 'ปลดล็อกเข้าใช้งาน'}
        </button>
      </motion.form>
    </div>
  );
};
