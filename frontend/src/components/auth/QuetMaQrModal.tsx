import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Link2, QrCode, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { initialBranches, initialTables } from '../../data/duLieuKhoiTao';
import type { Branch, Table } from '../../types';

interface QuetMaQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  branches?: Branch[];
  tables?: Table[];
  onSelectTable?: (tableId: string) => void;
}

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorLike;
  }
}

export const QuetMaQrModal: React.FC<QuetMaQrModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  branches = initialBranches,
  tables = initialTables,
  onSelectTable,
}) => {
  const { setActiveBranchId } = useAuth();

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const openSessionRef = useRef(0);

  const [cameraState, setCameraState] = useState<
    'idle' | 'prompt' | 'requesting' | 'active' | 'unsupported' | 'denied'
  >('idle');
  const [manualInput, setManualInput] = useState('');
  const [error, setError] = useState('');

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
  }, []);

  const applyQrPayload = useCallback(
    (rawValue: string): boolean => {
      const trimmed = rawValue.trim();
      if (!trimmed) {
        setError('Vui lòng quét mã QR hoặc nhập đường dẫn/mã bàn.');
        return false;
      }

      let branchId: string | null = null;
      let tableId: string | null = null;

      try {
        const url = new URL(trimmed, window.location.origin);
        branchId = url.searchParams.get('branch');
        tableId = url.searchParams.get('table');
      } catch {
        // Nếu không phải URL đầy đủ, thử khớp trực tiếp với ID bàn hoặc tên bàn
        const matched = tables.find(
          t =>
            t.id.toLowerCase() === trimmed.toLowerCase() ||
            t.name.toLowerCase() === trimmed.toLowerCase(),
        );
        if (matched) {
          branchId = matched.branchId;
          tableId = matched.id;
        }
      }

      if (!branchId && tableId) {
        const matched = tables.find(t => t.id === tableId);
        if (matched) branchId = matched.branchId;
      }

      if (!branchId && !tableId) {
        setError('Mã QR không thuộc bàn ăn DineFlow. Hãy thử quét lại mã QR đặt trên bàn.');
        return false;
      }

      if (branchId && branches.some(b => b.id === branchId)) {
        setActiveBranchId(branchId);
      }
      if (tableId && tables.some(t => t.id === tableId)) {
        onSelectTable?.(tableId);
      }

      const params = new URLSearchParams(window.location.search);
      if (branchId) params.set('branch', branchId);
      if (tableId) params.set('table', tableId);
      window.history.replaceState(null, '', `/?${params.toString()}`);

      try {
        sessionStorage.setItem('df_qr_table_bound', 'true');
        sessionStorage.removeItem('df_show_qr_nudge');
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new Event('df:qr-table-updated'));

      stopCamera();
      onSuccess();
      return true;
    },
    [branches, onSelectTable, onSuccess, setActiveBranchId, stopCamera, tables],
  );

  const requestCameraPermission = useCallback(async () => {
    const sessionId = openSessionRef.current;

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('unsupported');
      return;
    }

    stopCamera();
    setError('');
    setCameraState('requesting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });

      if (openSessionRef.current !== sessionId) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setCameraState('active');

      if (window.BarcodeDetector) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const scanLoop = async () => {
          if (openSessionRef.current !== sessionId || !videoRef.current) return;
          if (videoRef.current.readyState >= 2) {
            try {
              const codes = await detector.detect(videoRef.current);
              const first = codes.find(c => typeof c.rawValue === 'string' && c.rawValue.trim());
              if (first?.rawValue && applyQrPayload(first.rawValue)) {
                return;
              }
            } catch {
              // Bỏ qua lỗi frame tạm thời
            }
          }
          rafRef.current = requestAnimationFrame(() => {
            void scanLoop();
          });
        };
        rafRef.current = requestAnimationFrame(() => {
          void scanLoop();
        });
      }
    } catch {
      if (openSessionRef.current === sessionId) {
        setCameraState('denied');
      }
    }
  }, [applyQrPayload, stopCamera]);

  useEffect(() => {
    openSessionRef.current += 1;

    if (!isOpen) {
      stopCamera();
      setError('');
      setCameraState('idle');
      return;
    }

    void requestCameraPermission();

    return () => {
      openSessionRef.current += 1;
      stopCamera();
    };
  }, [isOpen, requestCameraPermission, stopCamera]);

  if (!isOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    applyQrPayload(manualInput);
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="qr-modal-title">
      <div
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '460px',
          width: 'calc(100vw - 24px)',
          maxHeight: '90dvh',
          borderRadius: '20px',
          overflow: 'hidden',
          background: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid #f0ece0',
            background: '#fdfbf4',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'rgba(219, 149, 88, 0.16)',
                color: '#b46a2c',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <QrCode size={18} />
            </span>
            <div>
              <h3 id="qr-modal-title" style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#3d2c1e' }}>
                Quét mã QR tại bàn
              </h3>
              <p style={{ margin: 0, fontSize: 12, color: '#6b6356' }}>
                Đưa camera vào mã QR trên bàn để vào thực đơn ngay
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ quét mã QR"
            style={{ border: 'none', background: 'transparent', color: '#8f887a', cursor: 'pointer', padding: 4 }}
          >
            <X size={20} />
          </button>
        </div>

        <div
          style={{
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            overflowY: 'auto',
            overflowX: 'hidden',
            flex: 1,
            minHeight: 0,
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {/* Khung Camera */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              aspectRatio: '16 / 10',
              borderRadius: 14,
              overflow: 'hidden',
              background: '#1c1712',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid #e5e0d3',
            }}
          >
            <video
              ref={videoRef}
              playsInline
              muted
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: cameraState === 'active' ? 'block' : 'none',
              }}
            />

            {cameraState === 'active' && (
              <div
                style={{
                  position: 'absolute',
                  width: 150,
                  height: 150,
                  borderRadius: 16,
                  border: '2.5px solid #DB9558',
                  boxShadow: '0 0 0 999px rgba(0, 0, 0, 0.35)',
                  pointerEvents: 'none',
                }}
              />
            )}

            {cameraState !== 'active' && (
              <div style={{ textAlign: 'center', padding: 18, color: '#e5dfd2', fontSize: 13 }}>
                <Camera size={28} style={{ marginBottom: 8, color: '#DB9558' }} />
                <div>
                  {cameraState === 'prompt'
                    ? 'Cần cấp quyền truy cập Camera để bắt đầu quét mã QR tại bàn.'
                    : cameraState === 'requesting'
                      ? 'Đang mở yêu cầu cấp quyền Camera từ trình duyệt…'
                      : cameraState === 'denied'
                        ? 'Trình duyệt chưa được cấp quyền Camera. Hãy cấp quyền lại để quét mã QR đặt trên bàn hoặc dán link QR bên dưới.'
                        : cameraState === 'unsupported'
                          ? 'Thiết bị chưa hỗ trợ mở Camera trực tiếp. Hãy dùng camera điện thoại quét mã QR trên bàn hoặc dán link QR bên dưới.'
                          : 'Đang kiểm tra quyền Camera…'}
                </div>
                {(cameraState === 'prompt' || cameraState === 'denied') && (
                  <button
                    type="button"
                    onClick={() => void requestCameraPermission()}
                    style={{
                      marginTop: 12,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '8px 14px',
                      borderRadius: 999,
                      border: 'none',
                      background: '#DB9558',
                      color: '#ffffff',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Camera size={14} />
                    {cameraState === 'denied' ? 'Cấp quyền Camera lại' : 'Bật Camera quét QR'}
                  </button>
                )}
              </div>
            )}
          </div>

          {error && (
            <p className="auth-error" role="alert" style={{ margin: 0 }}>
              {error}
            </p>
          )}

          {/* Dán link / mã QR thủ công */}
          <form onSubmit={handleManualSubmit} style={{ display: 'flex', gap: 8 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Link2
                size={15}
                style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: '#8f887a' }}
              />
              <input
                type="text"
                value={manualInput}
                onChange={e => setManualInput(e.target.value)}
                placeholder="Hoặc dán đường dẫn từ mã QR trên bàn"
                style={{
                  width: '100%',
                  padding: '9px 12px 9px 32px',
                  borderRadius: 10,
                  border: '1px solid #ddd8c9',
                  fontSize: 13,
                  boxSizing: 'border-box',
                }}
              />
            </div>
            <button
              type="submit"
              style={{
                padding: '9px 14px',
                borderRadius: 10,
                border: 'none',
                background: '#DB9558',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              Xác nhận QR
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
