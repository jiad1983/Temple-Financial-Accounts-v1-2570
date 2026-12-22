import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'เกิดข้อผิดพลาดที่ไม่คาดคิด',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#faf7f8] p-4 text-[#2f1c24] dark:bg-[#140f12] dark:text-[#f9eff2]">
          <div className="w-full max-w-md rounded-2xl border border-[#e7dde1] bg-white p-6 text-center shadow-lg dark:border-[#36272e] dark:bg-[#20181c]">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold">ขออภัย ระบบเกิดข้อผิดพลาด</h2>
            <p className="mt-1.5 text-sm text-[#6f5761] dark:text-[#cbb3bd]">
              กรุณาลองโหลดหน้าใหม่อีกครั้ง หากยังพบปัญหาโปรดแจ้งผู้ดูแลระบบ
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#8e3b5b] px-5 text-sm font-semibold text-white hover:bg-[#7d2e4c] dark:bg-[#b4587a]"
            >
              <RotateCcw className="h-4 w-4" />
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
