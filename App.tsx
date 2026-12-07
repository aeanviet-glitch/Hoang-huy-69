/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import {useEffect, useState} from 'react';

declare global {
  interface Window {
    __passagePlanBootstrapped?: boolean;
  }
}

export default function App() {
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (window.__passagePlanBootstrapped) {
      return;
    }
    window.__passagePlanBootstrapped = true;

    const existing = document.getElementById('passage-plan-bundle-script');
    if (existing) {
      return;
    }

    const script = document.createElement('script');
    script.id = 'passage-plan-bundle-script';
    script.src = '/passage-plan-app.js';
    script.async = false;
    script.onerror = () => {
      window.__passagePlanBootstrapped = false;
      setLoadError('Không thể nạp mã nguồn ứng dụng (/passage-plan-app.js). Vui lòng tải lại trang.');
    };
    document.body.appendChild(script);
  }, []);

  if (loadError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-100 p-6 text-slate-900">
        <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 shadow-lg">
          <h2 className="text-base font-bold text-red-700">Lỗi khởi chạy ứng dụng</h2>
          <p className="mt-2 text-sm text-slate-600">{loadError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-md bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
          >
            Tải lại
          </button>
        </div>
      </div>
    );
  }

  return <div id="passage-plan-root" className="h-full w-full" />;
}
