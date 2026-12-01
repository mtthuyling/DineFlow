import { useState } from 'react';
import { QrCode, Utensils, ArrowRight, CheckCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { parseTableLocator } from '../../lib/tableLocator';
import { useTableSession } from './TableSession';
import { Heading, Status } from '../shared/ui';
export function CustomerHome({ onMenu }: { onMenu: () => void }) {
  const table = useTableSession();
  const { currentUser, openLogin } = useAuth();
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const select = (value: string) => {
    const locator = parseTableLocator(value);
    if (!locator) {
      setError('QR không phải liên kết bàn DineFlow hợp lệ.');
      return;
    }
    setError('');
    table.select(locator);
  };
  const scan = async () => {
    setScanning(true);
    setError('');
    try {
      const { CapacitorBarcodeScanner, CapacitorBarcodeScannerTypeHint } =
        await import('@capacitor/barcode-scanner');
      const result = await CapacitorBarcodeScanner.scanBarcode({
        hint: CapacitorBarcodeScannerTypeHint.QR_CODE,
        scanInstructions: 'Quét mã QR trên bàn DineFlow',
        scanText: 'Quét QR',
        web: { showCameraSelection: true },
      });
      select(result.ScanResult);
    } catch {
      setError(
        'Không mở được camera hoặc bạn đã hủy quét. Hãy cho phép camera trong cài đặt, hoặc dán liên kết QR bên dưới.',
      );
    } finally {
      setScanning(false);
    }
  };
  return (
    <>
      <section className="df-hero">
        <div>
          <span className="df-eyebrow">DINEFLOW • TRẢI NGHIỆM TẠI BÀN</span>
          <h1>
            Bữa ngon bắt đầu
            <br />
            từ lựa chọn của bạn.
          </h1>
          <p>Quét QR, chọn món yêu thích và theo dõi nhà bếp ngay trên điện thoại.</p>
          <div className="df-actions">
            <button className="df-primary" onClick={onMenu}>
              <Utensils size={18} />
              Khám phá thực đơn
            </button>
            <button onClick={scan} disabled={scanning}>
              <QrCode size={18} />
              {scanning ? 'Đang mở camera…' : 'Quét mã bàn'}
            </button>
          </div>
        </div>
        <img src="/auth-bg.jpg" alt="Không gian ẩm thực DineFlow" />
      </section>
      <section className="df-panel">
        <Heading
          title="Bạn đang ngồi bàn nào?"
          description="QR xác định bàn; quyền đặt món chỉ mở sau khi đăng nhập và được nhân viên duyệt"
        />
        {table.locator ? (
          <>
            <p>
              <CheckCircle size={17} />
              Đã nhận QR chi nhánh {table.locator.branch}
            </p>
            {table.participant && (
              <p>
                {table.participant.table_name} •{' '}
                {table.participant.status === 'approved'
                  ? 'Đã được duyệt'
                  : 'Đang chờ phục vụ duyệt'}
              </p>
            )}
            {!currentUser ? (
              <button className="df-primary" onClick={() => openLogin('customer')}>
                Đăng nhập để vào bàn
              </button>
            ) : table.participant?.status === 'approved' ? (
              <button className="df-primary" onClick={onMenu}>
                Chọn món cho bàn
                <ArrowRight size={17} />
              </button>
            ) : (
              <button className="df-primary" disabled={table.busy} onClick={() => table.join()}>
                {table.busy ? 'Đang gửi…' : 'Gửi / kiểm tra yêu cầu vào bàn'}
              </button>
            )}
            <button
              disabled={table.busy}
              onClick={() => {
                if (confirm('Đổi bàn sẽ xóa giỏ món chưa đặt trên thiết bị này. Tiếp tục?'))
                  table.select(null);
              }}
            >
              Quét bàn khác
            </button>
          </>
        ) : (
          <p>Bạn có thể xem thực đơn trước, rồi quét QR trên bàn để bắt đầu đặt món.</p>
        )}
        <form
          className="df-search"
          onSubmit={(e) => {
            e.preventDefault();
            select(link);
          }}
        >
          <input
            aria-label="Liên kết QR bàn"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="Dán liên kết bàn nếu không dùng được camera"
          />
          <button>Nhận bàn</button>
        </form>
        <Status error={error || table.error || undefined} />
      </section>
    </>
  );
}
