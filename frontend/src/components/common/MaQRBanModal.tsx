import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { Table } from '../../types';
import {
  QrCode,
  Printer,
  Download,
  Copy,
  Check,
  ExternalLink,
  Smartphone,
  Globe,
  X,
} from 'lucide-react';

const QR_BASE_URL_STORAGE_KEY = 'dineflow_qr_base_url';

export function getSavedQrBaseUrl(): string {
  const saved = localStorage.getItem(QR_BASE_URL_STORAGE_KEY);
  if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
  return window.location.origin.replace(/\/+$/, '');
}

export function buildTableQrUrl(table: Table, baseUrl?: string): string {
  const cleanBase = (baseUrl || getSavedQrBaseUrl()).trim().replace(/\/+$/, '');
  return `${cleanBase}/?branch=${encodeURIComponent(table.branchId)}&table=${encodeURIComponent(table.id)}&mode=qr`;
}

/**
 * In hàng loạt thẻ QR đặt bàn cho toàn bộ các bàn của chi nhánh trên trang giấy A4 (lưới 2 cột)
 */
export async function printAllTablesQrSheet(
  tables: Table[],
  branchName: string,
  baseUrl?: string
): Promise<void> {
  if (tables.length === 0) return;

  const cardsHtml = await Promise.all(
    tables.map(async table => {
      const url = buildTableQrUrl(table, baseUrl);
      const dataUrl = await QRCode.toDataURL(url, {
        width: 300,
        margin: 2,
        color: { dark: '#533416', light: '#ffffff' },
      });
      return `
        <div class="qr-card">
          <div class="brand">DINEFLOW</div>
          <div class="branch">${branchName}</div>
          <div class="qr-wrap"><img src="${dataUrl}" alt="${table.name}" /></div>
          <div class="table-name">${table.name}</div>
          <div class="zone">${table.zone} • ${table.capacity} chỗ</div>
          <div class="hint">Quét mã QR bằng Camera điện thoại<br/>để xem E-Menu & Gọi món trực tiếp tại bàn</div>
        </div>
      `;
    })
  );

  const win = window.open('', '_blank');
  if (!win) return;

  win.document.write(`
    <!doctype html>
    <html lang="vi">
      <head>
        <meta charset="UTF-8" />
        <title>In Mã QR Tất Cả Các Bàn - ${branchName}</title>
        <style>
          * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; }
          body { margin: 0; padding: 20px; background: #ffffff; color: #533416; }
          .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; max-width: 820px; margin: 0 auto; }
          .qr-card {
            border: 2px solid #DB9558;
            border-radius: 18px;
            padding: 20px 16px;
            text-align: center;
            background: #FCF9EA;
            page-break-inside: avoid;
            break-inside: avoid;
          }
          .brand { font-size: 20px; font-weight: 900; color: #DB9558; letter-spacing: 0.04em; }
          .branch { font-size: 12px; color: #7b5b3c; font-weight: 600; margin-bottom: 12px; }
          .qr-wrap {
            display: inline-block;
            background: #ffffff;
            padding: 10px;
            border-radius: 14px;
            border: 1.5px solid #A8BBA3;
            margin-bottom: 10px;
          }
          .qr-wrap img { width: 190px; height: 190px; display: block; }
          .table-name { font-size: 22px; font-weight: 900; color: #533416; margin: 4px 0 2px; }
          .zone { font-size: 12px; color: #7b5b3c; font-weight: 600; margin-bottom: 10px; }
          .hint {
            font-size: 11.5px;
            color: #533416;
            background: #FCF9EA;
            padding: 7px 10px;
            border-radius: 10px;
            line-height: 1.4;
            font-weight: 600;
          }
          @media print {
            body { padding: 8px; }
            .qr-card { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          }
        </style>
      </head>
      <body onload="setTimeout(() => window.print(), 250)">
        <div class="grid">${cardsHtml.join('')}</div>
      </body>
    </html>
  `);
  win.document.close();
}

interface MaQRBanModalProps {
  table: Table | null;
  branchName: string;
  onClose: () => void;
  onTestScan?: (table: Table) => void;
}

export const MaQRBanModal: React.FC<MaQRBanModalProps> = ({
  table,
  branchName,
  onClose,
  onTestScan,
}) => {
  const [baseUrl, setBaseUrl] = useState<string>(getSavedQrBaseUrl);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const targetUrl = table ? buildTableQrUrl(table, baseUrl) : '';
  const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(baseUrl);

  useEffect(() => {
    if (!table || !targetUrl) return;
    QRCode.toDataURL(targetUrl, {
      width: 340,
      margin: 2,
      color: { dark: '#533416', light: '#ffffff' },
    })
      .then(url => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [table, targetUrl]);

  if (!table) return null;

  const handleBaseUrlChange = (val: string) => {
    setBaseUrl(val);
    localStorage.setItem(QR_BASE_URL_STORAGE_KEY, val.trim());
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `QR-DineFlow-${table.name.replace(/\s+/g, '_')}.png`;
    a.click();
  };

  const handlePrintSingle = () => {
    if (!qrDataUrl) return;
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`
      <!doctype html>
      <html lang="vi">
        <head>
          <meta charset="UTF-8" />
          <title>In Thẻ Mã QR - ${table.name}</title>
          <style>
            * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; }
            body { margin: 0; padding: 36px; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #ffffff; }
            .tent-card {
              width: 360px;
              border: 3px solid #DB9558;
              border-radius: 24px;
              padding: 28px 24px;
              text-align: center;
              background: #FCF9EA;
              box-shadow: 0 10px 30px rgba(83, 52, 22, 0.12);
            }
            .brand { font-size: 28px; font-weight: 900; color: #DB9558; letter-spacing: 0.04em; margin-bottom: 4px; }
            .branch { font-size: 13px; color: #7b5b3c; font-weight: 700; margin-bottom: 18px; }
            .qr-box {
              display: inline-block;
              background: #ffffff;
              padding: 14px;
              border-radius: 18px;
              border: 2px solid #A8BBA3;
              margin-bottom: 16px;
            }
            .qr-box img { width: 240px; height: 240px; display: block; }
            .table-badge {
              display: inline-block;
              background: #DB9558;
              color: #ffffff;
              font-size: 24px;
              font-weight: 900;
              padding: 6px 24px;
              border-radius: 999px;
              margin-bottom: 6px;
            }
            .zone { font-size: 13px; color: #7b5b3c; font-weight: 600; margin-bottom: 16px; }
            .guide {
              background: #FCF9EA;
              color: #533416;
              padding: 12px 14px;
              border-radius: 14px;
              font-size: 13px;
              font-weight: 700;
              line-height: 1.5;
            }
            @media print {
              body { padding: 0; }
              .tent-card { box-shadow: none; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            }
          </style>
        </head>
        <body onload="setTimeout(() => window.print(), 250)">
          <div class="tent-card">
            <div class="brand">DINEFLOW</div>
            <div class="branch">${branchName}</div>
            <div class="qr-box"><img src="${qrDataUrl}" alt="${table.name}" /></div>
            <div><span class="table-badge">${table.name}</span></div>
            <div class="zone">${table.zone} • Sức chứa ${table.capacity} khách</div>
            <div class="guide">
              📱 Mở Camera điện thoại hoặc Zalo để quét mã QR<br/>
              Xem thực đơn E-Menu & Gọi món trực tiếp tại bàn!
            </div>
          </div>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '470px',
          width: 'calc(100vw - 24px)',
          maxHeight: '90dvh',
          borderRadius: '22px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div className="modal-header" style={{ background: '#FCF9EA', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: '#FCF9EA',
                color: '#DB9558',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <QrCode size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontWeight: 900, fontSize: '1.08rem', color: '#533416' }}>
                Thẻ Mã QR Gọi Món — {table.name}
              </h3>
              <p style={{ margin: 0, fontSize: '0.76rem', color: '#7b5b3c' }}>
                Khách quét bằng điện thoại để gọi món trực tiếp tại {table.name}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ padding: '4px' }}>
            <X size={18} />
          </button>
        </div>

        <div
          className="modal-body"
          style={{
            padding: '20px',
            textAlign: 'center',
            overflowY: 'auto',
            flex: 1,
            minHeight: 0,
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {/* Khung xem trước Thẻ QR đặt bàn */}
          <div
            style={{
              background: '#FCF9EA',
              border: '2px solid #A8BBA3',
              borderRadius: '20px',
              padding: '18px',
              display: 'inline-block',
              marginBottom: '16px',
              boxShadow: '0 6px 18px rgba(219, 149, 88, 0.1)',
            }}
          >
            <div style={{ fontWeight: 900, fontSize: '0.95rem', color: '#DB9558', letterSpacing: '0.04em' }}>
              DINEFLOW • {branchName.replace(' (Trụ sở)', '')}
            </div>
            <div
              style={{
                background: '#ffffff',
                padding: '10px',
                borderRadius: '14px',
                border: '1px solid #A8BBA3',
                margin: '10px auto',
                display: 'inline-block',
              }}
            >
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR ${table.name}`}
                  style={{ width: '200px', height: '200px', display: 'block' }}
                />
              ) : (
                <div style={{ width: '200px', height: '200px', display: 'grid', placeItems: 'center', fontSize: '0.82rem', color: '#7b5b3c' }}>
                  Đang sinh mã QR...
                </div>
              )}
            </div>
            <div style={{ fontWeight: 900, fontSize: '1.15rem', color: '#533416' }}>
              {table.name}
            </div>
            <div style={{ fontSize: '0.76rem', color: '#7b5b3c', marginTop: '2px' }}>
              {table.zone} • {table.capacity} chỗ ngồi
            </div>
          </div>

          {/* Ô cấu hình địa chỉ Web / IP mạng LAN để điện thoại thật quét được */}
          <div style={{ textAlign: 'left', marginBottom: '14px' }}>
            <label
              style={{
                fontSize: '0.76rem',
                fontWeight: 700,
                color: '#533416',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                marginBottom: '5px',
              }}
            >
              <Globe size={13} color="#DB9558" />
              <span>Địa chỉ Web / IP LAN gắn trong mã QR:</span>
            </label>
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                type="text"
                value={baseUrl}
                onChange={e => handleBaseUrlChange(e.target.value)}
                className="form-input"
                style={{ fontSize: '0.78rem', padding: '7px 11px' }}
                placeholder="https://dineflow.vercel.app hoặc http://192.168.1.x:5173"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="btn btn-secondary btn-sm"
                style={{ whiteSpace: 'nowrap' }}
                title="Sao chép đường dẫn gọi món của bàn này"
              >
                {copied ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
                <span>{copied ? 'Đã copy' : 'Copy link'}</span>
              </button>
            </div>
            {isLocalhost && (
              <div
                style={{
                  fontSize: '0.71rem',
                  color: '#b45309',
                  background: '#fef3c7',
                  border: '1px solid #fde68a',
                  borderRadius: '8px',
                  padding: '6px 10px',
                  marginTop: '6px',
                  lineHeight: 1.4,
                }}
              >
                💡 Đang dùng <code>localhost</code>. Để điện thoại quét và mở được trực tiếp, hãy thay bằng <strong>link Vercel</strong> (VD: <code>https://dineflow.vercel.app</code>) hoặc <strong>IP Wi-Fi máy tính</strong> (VD: <code>http://192.168.1.x:5173</code>).
              </div>
            )}
          </div>

          {/* Nút Tải PNG & In thẻ QR */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
            <button type="button" onClick={handleDownloadPng} className="btn btn-secondary btn-sm">
              <Download size={15} />
              <span>Tải ảnh PNG</span>
            </button>
            <button type="button" onClick={handlePrintSingle} className="btn btn-primary btn-sm">
              <Printer size={15} />
              <span>In thẻ QR bàn này</span>
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: onTestScan ? '1fr 1fr' : '1fr', gap: '10px' }}>
            <a
              href={targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline btn-sm"
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
            >
              <Smartphone size={14} />
              <span>Mở link trên tab mới</span>
            </a>
            {onTestScan && (
              <button
                type="button"
                onClick={() => {
                  onTestScan(table);
                  onClose();
                }}
                className="btn btn-secondary btn-sm"
              >
                <ExternalLink size={14} />
                <span>Quét thử ngay</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

