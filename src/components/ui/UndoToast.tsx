import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, X } from 'lucide-react';
import type { ToastNotice } from '../../types/shop';

interface UndoToastProps {
  toast: ToastNotice | null;
  onUndo: () => void;
  onDismiss: () => void;
}

const DOT_COLOR = {
  emerald: 'bg-[#10B981]',
  amber: 'bg-[#F59E0B]',
  rose: 'bg-[#F43F5E]',
  slate: 'bg-[#60A5FA]',
};

export const UndoToast: React.FC<UndoToastProps> = ({ toast, onUndo, onDismiss }) => (
  <div
    aria-live="polite"
    className="no-print fixed left-4 right-4 bottom-20 md:bottom-6 md:left-1/2 md:-translate-x-1/2 md:right-auto md:w-full md:max-w-[440px] z-50 pointer-events-none"
  >
    <AnimatePresence mode="wait">
      {toast && (
        <motion.div
          key={toast.id}
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.98 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-[#0F172A] text-white border border-[#1E293B] shadow-[0_12px_28px_rgba(15,23,42,0.22)]"
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${DOT_COLOR[toast.tone]}`} />
          <p className="text-sm font-medium flex-1 leading-snug">{toast.message}</p>
          {toast.canUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/12 hover:bg-white/20 text-xs font-medium text-white cursor-pointer transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              เลิกทำ
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="ปิดการแจ้งเตือน"
            className="p-1 rounded-md text-[#94A3B8] hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);
