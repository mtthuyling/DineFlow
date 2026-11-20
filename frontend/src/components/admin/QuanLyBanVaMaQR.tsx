import React, { useState, useEffect } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { Table } from '../../types';
import {
  Plus,
  QrCode,
  Printer,
  Download,
  Trash2,
  ExternalLink,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';

export const QuanLyBanVaMaQR: React.FC = () => {
  const { tables, addTable, deleteTable, setActiveTableId } = useRestaurant();
  const { activeBranchId, switchRole } = useAuth();

  const [selectedTableForQr, setSelectedTableForQr] = useState<Table | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [tableName, setTableName] = useState('');
  const [tableCapacity, setTableCapacity] = useState(4);
  const [tableZone, setTableZone] = useState<'Tầng 1 - Sảnh chính' | 'Tầng 2 - Ban công' | 'Phòng VIP'>('Tầng 1 - Sảnh chính');

  const branchTables = tables.filter(t => t.branchId === activeBranchId);

  // Sinh mã QR khi chọn bàn
  useEffect(() => {
    if (selectedTableForQr) {
      const origin = window.location.origin;
      const targetUrl = `${origin}/?branch=${selectedTableForQr.branchId}&table=${selectedTableForQr.id}`;
      QRCode.toDataURL(targetUrl, { width: 280, margin: 2, color: { dark: '#0f172a', light: '#ffffff' } })
        .then(url => setQrDataUrl(url))
        .catch(() => setQrDataUrl(''));
    }
  }, [selectedTableForQr]);

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableName.trim()) return;
    addTable({
      branchId: activeBranchId,
      name: tableName.trim(),
      capacity: Number(tableCapacity),
      status: 'available',
      zone: tableZone,
    });
    setTableName('');
    setTableCapacity(4);
    setIsAddModalOpen(false);
  };

  const handleTestScan = (table: Table) => {
    setActiveTableId(table.id);
    switchRole('customer');
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl || !selectedTableForQr) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `QRCode-${selectedTableForQr.name.replace(/\s+/g, '_')}.png`;
    a.click();
  };

  const handlePrintQr = () => {
    const win = window.open('', '_blank');
    if (!win || !selectedTableForQr) return;
    win.document.write(`
      <html>
        <head>
          <title>In mã QR ${selectedTableForQr.name}</title>
          <style>
            body { font-family: sans-serif; text-align: center; padding: 40px; }
            .card { border: 2px dashed #000; padding: 30px; display: inline-block; border-radius: 16px; }
            h1 { font-size: 28px; margin-bottom: 4px; }
            p { font-size: 16px; color: #555; margin-top: 0; }
            img { width: 260px; height: 260px; }
          </style>
        </head>
        <body onload="window.print()">
          <div class="card">
            <h1>DineFlow Restaurant</h1>
            <p>Quét mã QR để xem thực đơn & gọi món</p>
            <img src="${qrDataUrl}" />
            <h2>${selectedTableForQr.name}</h2>
            <p>${selectedTableForQr.zone}</p>
          </div>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
            Quản Lý Bàn & Tạo Mã QR Gọi Món
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Mỗi bàn ăn được gắn một mã QR định danh duy nhất. Khách quét là gọi món ngay không cần nhập số bàn.
          </p>
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="btn btn-primary btn-sm"
        >
          <Plus size={16} /> Thêm bàn mới
        </button>
      </div>

      {/* Bảng danh sách Bàn */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border-light)', color: 'var(--text-muted)', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '14px 18px' }}>Mã & Tên bàn</th>
                <th style={{ padding: '14px 18px' }}>Sức chứa</th>
                <th style={{ padding: '14px 18px' }}>Khu vực</th>
                <th style={{ padding: '14px 18px' }}>Trạng thái</th>
                <th style={{ padding: '14px 18px' }}>Mã QR định danh</th>
                <th style={{ padding: '14px 18px', textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {branchTables.map((table) => (
                <tr key={table.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '14px 18px', fontWeight: 800, color: '#0f172a' }}>
                    {table.name}
                  </td>
                  <td style={{ padding: '14px 18px', color: 'var(--text-muted)' }}>
                    {table.capacity} khách
                  </td>
                  <td style={{ padding: '14px 18px', color: 'var(--text-muted)' }}>
                    {table.zone}
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    <span className={`badge badge-${table.status === 'pending_payment' ? 'pending-pay' : table.status}`}>
                      {table.status === 'available' ? '🟢 Trống' : table.status === 'occupied' ? '🟡 Có khách' : table.status === 'serving' ? '🟠 Phục vụ' : table.status === 'ordering' ? '🔵 Gọi món' : table.status === 'pending_payment' ? '🔴 Chờ tính tiền' : '⚫ Bảo trì'}
                    </span>
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    <button
                      onClick={() => setSelectedTableForQr(table)}
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                    >
                      <QrCode size={14} color="var(--primary)" />
                      <span>Xem & In QR</span>
                    </button>
                  </td>
                  <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                      <button
                        onClick={() => handleTestScan(table)}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '5px 8px', fontSize: '0.78rem' }}
                        title="Vào vai khách hàng quét thử QR này"
                      >
                        <ExternalLink size={14} /> Quét thử
                      </button>
                      <button
                        onClick={() => deleteTable(table.id)}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '5px 8px', color: '#ef4444' }}
                        title="Xóa bàn"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Xem & In mã QR (Section 5) */}
      {selectedTableForQr && (
        <div className="modal-overlay" onClick={() => setSelectedTableForQr(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '420px', textAlign: 'center' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>Mã QR: {selectedTableForQr.name}</h3>
              <button onClick={() => setSelectedTableForQr(null)}><X size={18} /></button>
            </div>

            <div className="modal-body" style={{ padding: '24px 20px' }}>
              <div
                style={{
                  background: '#ffffff',
                  padding: '16px',
                  borderRadius: 'var(--radius-lg)',
                  display: 'inline-block',
                  border: '2px solid var(--border-light)',
                  boxShadow: 'var(--shadow-md)',
                  marginBottom: '16px',
                }}
              >
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="Table QR" style={{ width: '220px', height: '220px', display: 'block' }} />
                ) : (
                  <div style={{ width: '220px', height: '220px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    Đang tạo QR...
                  </div>
                )}
              </div>

              <h4 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--primary)', marginBottom: '4px' }}>
                {selectedTableForQr.name}
              </h4>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
                {selectedTableForQr.zone} • {selectedTableForQr.capacity} chỗ ngồi
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <button onClick={handleDownloadQr} className="btn btn-secondary btn-sm">
                  <Download size={15} /> Tải ảnh PNG
                </button>
                <button onClick={handlePrintQr} className="btn btn-primary btn-sm">
                  <Printer size={15} /> In mã QR bàn
                </button>
              </div>

              <div style={{ marginTop: '16px' }}>
                <button
                  onClick={() => {
                    handleTestScan(selectedTableForQr);
                    setSelectedTableForQr(null);
                  }}
                  className="btn btn-outline btn-sm w-full"
                >
                  <ExternalLink size={14} /> Vào giao diện Khách quét bàn này
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Thêm Bàn mới */}
      {isAddModalOpen && (
        <div className="modal-overlay" onClick={() => setIsAddModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>Thêm Bàn Mới</h3>
              <button onClick={() => setIsAddModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleAddTable}>
              <div className="modal-body" style={{ padding: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Tên hoặc Số bàn:</label>
                  <input
                    type="text"
                    placeholder="Ví dụ: Bàn 11, Bàn VIP 3..."
                    value={tableName}
                    onChange={e => setTableName(e.target.value)}
                    className="form-input"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Sức chứa (Số ghế):</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={tableCapacity}
                    onChange={e => setTableCapacity(Number(e.target.value))}
                    className="form-input"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Khu vực bàn:</label>
                  <select
                    value={tableZone}
                    onChange={e => setTableZone(e.target.value as any)}
                    className="form-select"
                  >
                    <option value="Tầng 1 - Sảnh chính">Tầng 1 - Sảnh chính</option>
                    <option value="Tầng 2 - Ban công">Tầng 2 - Ban công</option>
                    <option value="Phòng VIP">Phòng VIP</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="btn btn-secondary">
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary">
                  Tạo bàn & Sinh mã QR
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
