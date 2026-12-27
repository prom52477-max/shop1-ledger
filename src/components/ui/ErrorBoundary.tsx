import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'เกิดข้อผิดพลาดที่ไม่คาดคิดในหน้าเว็บ',
    };
  }

  override componentDidCatch(_error: Error): void {
    // Prevent leaking sensitive stack traces to the user UI
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleClearTemp = () => {
    try {
      localStorage.removeItem('shop1_pin_attempts_v1');
      localStorage.removeItem('doidao_ui_cache_v1');
    } catch {
      // Ignore
    }
    window.location.reload();
  };

  override render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0F172A] text-white p-6">
        <div className="max-w-md w-full rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold">ระบบป้องกันหยุดทำงานชั่วคราว</h1>
              <p className="text-xs text-slate-300">ข้อมูลร้านค้าในเครื่องของคุณยังคงปลอดภัย</p>
            </div>
          </div>
          <p className="text-xs text-slate-200 bg-black/25 rounded-lg px-3 py-2 break-words">
            {this.state.message}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-white text-[#0F172A] text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              รีโหลดหน้าเว็บ
            </button>
            <button
              type="button"
              onClick={this.handleClearTemp}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg border border-white/25 text-white text-xs font-medium cursor-pointer hover:bg-white/10"
            >
              ล้างเฉพาะแคชชั่วคราว
            </button>
          </div>
        </div>
      </div>
    );
  }
}
