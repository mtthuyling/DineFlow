import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Link2,
  QrCode,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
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
  const [showPermissionNotice, setShowPermissionNotice] = useState(true);
  const [manualInput, setManualInput] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState(branches[0]?.id || 'b-q1');
  const [selectedTableId, setSelectedTableId] = useState('');
  const [error, setError] = useState('');

  const branchTables = tables.filter(t => t.branchId === selectedBranchId);

  useEffect(() => {
    if (branchTables.length > 0 && !branchTables.some(t => t.id === selectedTableId)) {
      setSelectedTableId(branchTables[0].id);
    }
  }, [selectedBranchId, branchTables, selectedTableId]);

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
      setShowPermissionNotice(true);
      return;
    }

    stopCamera();
    setError('');
    setCameraState('requesting');
    setShowPermissionNotice(true);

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
      setShowPermissionNotice(true);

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
        setShowPermissionNotice(true);
      }
    }
  }, [applyQrPayload, stopCamera]);

  useEffect(() => {
    openSessionRef.current += 1;
    const sessionId = openSessionRef.current;

    if (!isOpen) {
      stopCamera();
      setError('');
      setCameraState('idle');
      setShowPermissionNotice(true);
      return;
    }

    setShowPermissionNotice(true);

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraState('unsupported');
        return;
      }

      // Kiểm tra trạng thái quyền camera hiện tại (nếu trình duyệt hỗ trợ Permissions API)
      try {
        if (navigator.permissions?.query) {
          const status = await navigator.permissions.query({ name: 'camera' as PermissionName });
          if (openSessionRef.current !== sessionId) return;
          if (status.state === 'granted') {
            void requestCameraPermission();
            return;
          }
          if (status.state === 'denied') {
            setCameraState('denied');
            return;
          }
        }
      } catch {
        // Safari hoặc một số trình duyệt không hỗ trợ permissions.query('camera') -> hiện thông báo yêu cầu cấp quyền
      }

      if (openSessionRef.current === sessionId) {
        setCameraState('prompt');
      }
    })();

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

  const handleQuickEnterTable = () => {
    if (!selectedBranchId || !selectedTableId) return;
    applyQrPayload(`/?branch=${encodeURIComponent(selectedBranchId)}&table=${encodeURIComponent(selectedTableId)}`);
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="qr-modal-title">
      <div
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '460px',
          width: 'calc(100vw - 28px)',
          borderRadius: '20px',
          overflow: 'hidden',
          background: '#ffffff',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid #f0ece0',
            background: '#fdfbf4',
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

        <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Notification yêu cầu / trạng thái cấp quyền truy cập Camera */}
          {showPermissionNotice && cameraState !== 'idle' && (
            <div
              role={cameraState === 'denied' ? 'alert' : 'status'}
              aria-live="polite"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                padding: '12px 13px',
                borderRadius: 12,
                border:
                  cameraState === 'denied'
                    ? '1px solid #f0b6a8'
                    : cameraState === 'active'
                      ? '1px solid #c5d6b5'
                      : '1px solid #ecd2b4',
                background:
                  cameraState === 'denied'
                    ? '#fff5f2'
                    : cameraState === 'active'
                      ? '#f4f8ef'
                      : '#fdf6eb',
                color: '#3d2c1e',
              }}
            >
              <span
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  flexShrink: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background:
                    cameraState === 'denied'
                      ? 'rgba(217, 83, 79, 0.14)'
                      : cameraState === 'active'
                        ? 'rgba(151, 168, 122, 0.22)'
                        : 'rgba(219, 149, 88, 0.2)',
                  color:
                    cameraState === 'denied'
                      ? '#c0392b'
                      : cameraState === 'active'
                        ? '#556b38'
                        : '#b46a2c',
                }}
              >
                {cameraState === 'denied' ? (
                  <AlertTriangle size={17} />
                ) : cameraState === 'active' ? (
                  <CheckCircle2 size={17} />
                ) : (
                  <ShieldAlert size={17} />
                )}
              </span>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 3, color: '#3d2c1e' }}>
                  {cameraState === 'prompt' && 'Yêu cầu cấp quyền truy cập Camera'}
                  {cameraState === 'requesting' && 'Đang chờ bạn xác nhận quyền Camera…'}
                  {cameraState === 'denied' && 'Chưa được cấp quyền truy cập Camera'}
                  {cameraState === 'unsupported' && 'Thiết bị chưa hỗ trợ mở Camera trực tiếp'}
                  {cameraState === 'active' && 'Đã cấp quyền truy cập Camera'}
                </div>

                <div style={{ fontSize: 12, lineHeight: 1.45, color: '#6b6356' }}>
                  {cameraState === 'prompt' &&
                    'DineFlow cần quyền truy cập Camera để quét mã QR tại bàn và tự động mở thực đơn cho bạn.'}
                  {cameraState === 'requesting' &&
                    'Vui lòng nhấn "Cho phép" (Allow) trên thông báo của trình duyệt để bắt đầu quét mã QR.'}
                  {cameraState === 'denied' &&
                    'Bạn đã từ chối hoặc trình duyệt đang chặn Camera. Hãy bấm biểu tượng ổ khóa trên thanh địa chỉ để cho phép Camera, sau đó nhấn thử lại.'}
                  {cameraState === 'unsupported' &&
                    'Trình duyệt hiện chưa hỗ trợ truy cập Camera trực tiếp (hoặc kết nối chưa dùng HTTPS). Bạn có thể dán link QR hoặc chọn bàn bên dưới.'}
                  {cameraState === 'active' &&
                    'Camera đã sẵn sàng. Hãy đưa mã QR đặt trên bàn vào chính giữa khung quét.'}
                </div>

                {(cameraState === 'prompt' || cameraState === 'denied') && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 9 }}>
                    <button
                      type="button"
                      onClick={() => void requestCameraPermission()}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '7px 12px',
                        borderRadius: 8,
                        border: 'none',
                        background: '#DB9558',
                        color: '#ffffff',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {cameraState === 'denied' ? <RefreshCw size={13} /> : <Camera size={13} />}
                      {cameraState === 'denied' ? 'Thử cấp quyền lại' : 'Cho phép truy cập Camera'}
                    </button>
                    {cameraState === 'prompt' && (
                      <button
                        type="button"
                        onClick={() => setShowPermissionNotice(false)}
                        style={{
                          padding: '7px 10px',
                          borderRadius: 8,
                          border: '1px solid #ddd8c9',
                          background: '#ffffff',
                          color: '#6b6356',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Để sau
                      </button>
                    )}
                  </div>
                )}
              </div>

              {cameraState !== 'requesting' && (
                <button
                  type="button"
                  onClick={() => setShowPermissionNotice(false)}
                  aria-label="Đóng thông báo quyền camera"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#8f887a',
                    cursor: 'pointer',
                    padding: 2,
                    flexShrink: 0,
                  }}
                >
                  <X size={15} />
                </button>
              )}
            </div>
          )}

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
                        ? 'Trình duyệt chưa được cấp quyền Camera. Bạn có thể cấp quyền lại hoặc chọn bàn bên dưới.'
                        : cameraState === 'unsupported'
                          ? 'Thiết bị chưa hỗ trợ mở Camera trực tiếp. Hãy dán mã QR hoặc chọn bàn bên dưới.'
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
                placeholder="Hoặc dán link QR / mã bàn (vd: t-q1-01)"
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
              Mở bàn
            </button>
          </form>

          {/* Chọn nhanh Chi nhánh & Bàn */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 12,
              background: '#FCF9EA',
              border: '1px solid #e6e0cc',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: '#6b6356' }}>
              Hoặc chọn nhanh chi nhánh &amp; số bàn của bạn:
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select
                value={selectedBranchId}
                onChange={e => setSelectedBranchId(e.target.value)}
                style={{
                  padding: '8px 10px',
                  borderRadius: 9,
                  border: '1px solid #ddd8c9',
                  background: '#ffffff',
                  fontSize: 12.5,
                  color: '#3d2c1e',
                }}
              >
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.name.split(' (')[0]}</option>
                ))}
              </select>
              <select
                value={selectedTableId}
                onChange={e => setSelectedTableId(e.target.value)}
                style={{
                  padding: '8px 10px',
                  borderRadius: 9,
                  border: '1px solid #ddd8c9',
                  background: '#ffffff',
                  fontSize: 12.5,
                  color: '#3d2c1e',
                }}
              >
                {branchTables.map(t => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleQuickEnterTable}
              style={{
                width: '100%',
                padding: '9px 14px',
                borderRadius: 10,
                border: '1.5px solid #DB9558',
                background: '#ffffff',
                color: '#b46a2c',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              Vào thực đơn tại bàn đã chọn
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
