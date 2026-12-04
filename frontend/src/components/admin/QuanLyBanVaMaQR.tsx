import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { Table } from '../../types';
import {
  Plus,
  QrCode,
  Printer,
  Trash2,
  ExternalLink,
  ArrowRightLeft,
  Unlink,
  X,
} from 'lucide-react';
import { formatSTT, formatVND } from '../../utils/dinhDang';
import { MaQRBanModal, printAllTablesQrSheet } from '../common/MaQRBanModal';

export const QuanLyBanVaMaQR: React.FC = () => {
  const { branches, tables, orders, addTable, deleteTable, setActiveTableId, transferTable, unmergeTable } = useRestaurant();
  const { activeBranchId, switchRole } = useAuth();
  const activeBranch = branches.find(b => b.id === activeBranchId) || branches[0];

  const [selectedTableForQr, setSelectedTableForQr] = useState<Table | null>(null);
  const [transferSourceTable, setTransferSourceTable] = useState<Table | null>(null);
  const [transferTargetId, setTransferTargetId] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [tableName, setTableName] = useState('');
  const [tableCapacity, setTableCapacity] = useState(4);
  const [tableZone, setTableZone] = useState<'Tầng 1 - Sảnh chính' | 'Tầng 2 - Ban công' | 'Phòng VIP'>('Tầng 1 - Sảnh chính');

  const branchTables = tables.filter(t => t.branchId === activeBranchId);

  const getActiveOrderForTable = (table: Table) =>
    orders.find(
      o =>
        o.status !== 'paid' &&
        o.status !== 'cancelled' &&
        o.paymentStatus !== 'paid' &&
        ((table.currentOrderId && o.id === table.currentOrderId) ||
          o.tableId === table.id ||
          Boolean(o.mergedTableIds?.includes(table.id))),
    );

  const handleConfirmAdminTransfer = () => {
    if (!transferSourceTable || !transferTargetId) return;
    const ok = transferTable(transferSourceTable.id, transferTargetId);
    if (ok) {
      setTransferSourceTable(null);
      setTransferTargetId('');
    }
  };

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

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => printAllTablesQrSheet(branchTables, activeBranch?.name || 'DineFlow')}
            className="btn btn-secondary btn-sm"
          >
            <Printer size={15} /> In tất cả QR ({branchTables.length} bàn)
          </button>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="btn btn-primary btn-sm"
          >
            <Plus size={16} /> Thêm bàn mới
          </button>
        </div>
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
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                      {(() => {
                        const ord = getActiveOrderForTable(table);
                        const isMerged = (ord?.mergedTableIds?.length || 0) > 1 || (table.mergedWithTableIds?.length || 0) > 1;
                        return (
                          <>
                            {ord && (
                              <button
                                type="button"
                                onClick={() => {
                                  setTransferSourceTable(table);
                                  setTransferTargetId('');
                                }}
                                className="btn btn-secondary btn-sm"
                                style={{ padding: '5px 8px', fontSize: '0.78rem', color: '#b45309', borderColor: '#f5d0a9', background: '#FCF9EA' }}
                                title="Chuyển bàn kèm toàn bộ hóa đơn chưa thanh toán sang bàn trống khác"
                              >
                                <ArrowRightLeft size={14} /> Chuyển bàn
                              </button>
                            )}
                            {isMerged && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Hủy gộp ${table.name} khỏi nhóm gộp? ${table.name} sẽ về trạng thái Trống, hóa đơn giữ lại ở bàn còn lại.`
                                    )
                                  ) {
                                    unmergeTable(table.id);
                                  }
                                }}
                                className="btn btn-secondary btn-sm"
                                style={{ padding: '5px 8px', fontSize: '0.78rem', color: '#b91c1c', borderColor: '#fecaca', background: '#fef2f2' }}
                                title="Hủy gộp bàn này khỏi nhóm bàn gộp"
                              >
                                <Unlink size={14} /> Hủy gộp
                              </button>
                            )}
                          </>
                        );
                      })()}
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

      {/* Modal Xem & In mã QR dùng chung */}
      <MaQRBanModal
        table={selectedTableForQr}
        branchName={activeBranch?.name || 'DineFlow'}
        onClose={() => setSelectedTableForQr(null)}
        onTestScan={handleTestScan}
      />

      {/* Modal Chuyển bàn kèm hóa đơn cho Admin */}
      {transferSourceTable && (() => {
        const activeOrd = getActiveOrderForTable(transferSourceTable);
        return (
          <div className="modal-overlay" onClick={() => setTransferSourceTable(null)}>
            <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '440px' }}>
              <div className="modal-header">
                <h3 style={{ margin: 0, fontWeight: 800 }}>Chuyển Bàn — {transferSourceTable.name}</h3>
                <button type="button" onClick={() => setTransferSourceTable(null)}><X size={18} /></button>
              </div>
              <div className="modal-body" style={{ padding: '20px' }}>
                {activeOrd && (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: '#FCF9EA',
                      border: '1px solid #e7c8a4',
                      marginBottom: '14px',
                      fontSize: '0.82rem',
                      color: '#533416',
                    }}
                  >
                    <div style={{ fontWeight: 800 }}>
                      Hóa đơn chuyển theo: {formatSTT(activeOrd.sequenceNumber)} ({activeOrd.items.length} món • {formatVND(activeOrd.total)})
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#7b5b3c', marginTop: '3px' }}>
                      Bàn hiện tại: <strong>{transferSourceTable.name}</strong> ({transferSourceTable.capacity} chỗ) → sẽ tự chuyển về <strong>Trống</strong> sau khi đổi.
                    </div>
                  </div>
                )}
                <label className="form-label">Chọn bàn trống muốn chuyển sang (ưu tiên bàn rộng hơn):</label>
                <select
                  value={transferTargetId}
                  onChange={e => setTransferTargetId(e.target.value)}
                  className="form-select"
                >
                  <option value="">-- Chọn bàn trống --</option>
                  {[...branchTables]
                    .filter(t => t.id !== transferSourceTable.id && t.status === 'available')
                    .sort((a, b) => {
                      const aLarger = a.capacity > transferSourceTable.capacity ? 1 : 0;
                      const bLarger = b.capacity > transferSourceTable.capacity ? 1 : 0;
                      if (aLarger !== bLarger) return bLarger - aLarger;
                      return b.capacity - a.capacity;
                    })
                    .map(t => (
                      <option key={t.id} value={t.id}>
                        {t.capacity > transferSourceTable.capacity ? '★ Rộng hơn • ' : ''}
                        {t.name} ({t.zone} - {t.capacity} chỗ)
                      </option>
                    ))}
                </select>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setTransferSourceTable(null)} className="btn btn-secondary">
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAdminTransfer}
                  disabled={!transferTargetId || !activeOrd}
                  className="btn btn-primary"
                >
                  Xác nhận chuyển bàn
                </button>
              </div>
            </div>
          </div>
        );
      })()}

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
