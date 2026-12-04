import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { Table, TableStatus, Order } from '../../types';
import { formatVND, formatSTT, formatTime } from '../../utils/dinhDang';
import {
  Users,
  ArrowRightLeft,
  Merge,
  Unlink,
  Eye,
  Receipt,
  Utensils,
  CheckCircle,
  QrCode,
  Printer,
  X,
} from 'lucide-react';
import { MaQRBanModal, printAllTablesQrSheet } from '../common/MaQRBanModal';

interface SoDoBanAnProps {
  onSelectOrderToView?: (order: Order) => void;
  onOpenPaymentForOrder?: (order: Order) => void;
}

export const SoDoBanAn: React.FC<SoDoBanAnProps> = ({
  onSelectOrderToView,
  onOpenPaymentForOrder,
}) => {
  const {
    branches,
    tables,
    orders,
    setActiveTableId,
    updateTableStatus,
    updateOrderStatus,
    updateOrderItemStatus,
    transferTable,
    mergeTables,
    unmergeTable,
  } = useRestaurant();

  const { activeBranchId, switchRole } = useAuth();
  const activeBranch = branches.find(b => b.id === activeBranchId) || branches[0];

  const [selectedZone, setSelectedZone] = useState<string>('all');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [qrModalTable, setQrModalTable] = useState<Table | null>(null);
  const [transferTargetId, setTransferTargetId] = useState<string>('');
  const [mergeTargetId, setMergeTargetId] = useState<string>('');
  const [mergeReason, setMergeReason] = useState<string>('Khách yêu cầu đổi bàn / gộp bàn ngồi chung');
  const [mergeCustomReason, setMergeCustomReason] = useState<string>('');
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const MERGE_REASON_OPTIONS = [
    'Khách yêu cầu đổi bàn / gộp bàn ngồi chung',
    'Nhóm khách đông cần ghép thêm bàn',
    'Khách muốn gộp thanh toán chung 1 hóa đơn',
    'Điều phối chỗ ngồi từ nhân viên phục vụ',
    'Lý do khác',
  ];

  // Suy ra bàn được chọn từ context tables để đảm bảo cập nhật trạng thái thời gian thực
  const selectedTable = tables.find(t => t.id === selectedTableId) || null;

  // Lọc bàn theo chi nhánh đang chọn
  const branchTables = tables.filter(t => t.branchId === activeBranchId);

  // Lọc theo khu vực
  const filteredTables = branchTables.filter(t => {
    if (selectedZone === 'all') return true;
    return t.zone === selectedZone;
  });

  const zones = ['all', 'Tầng 1 - Sảnh chính', 'Tầng 2 - Ban công', 'Phòng VIP'];

  const getStatusColor = (status: TableStatus) => {
    switch (status) {
      case 'available': return { bg: '#ecfdf5', border: '#a7f3d0', text: '#065f46', label: '🟢 Trống' };
      case 'occupied': return { bg: '#fef3c7', border: '#fde68a', text: '#92400e', label: '🟡 Có khách' };
      case 'ordering': return { bg: '#dbeafe', border: '#bfdbfe', text: '#1e40af', label: '🔵 Đang gọi món' };
      case 'serving': return { bg: '#FCF9EA', border: '#A8BBA3', text: '#DB9558', label: '🟠 Đang phục vụ' };
      case 'pending_payment': return { bg: '#fee2e2', border: '#fecaca', text: '#991b1b', label: '🔴 Chờ thanh toán' };
      case 'maintenance': return { bg: '#f1f5f9', border: '#cbd5e1', text: '#475569', label: '⚫ Bảo trì' };
    }
  };

  // Tìm order chưa thanh toán của bàn đang chọn (bao gồm hóa đơn tổng khi gộp bàn)
  const currentTableOrder = selectedTable
    ? orders.find(
        o =>
          o.status !== 'paid' &&
          o.status !== 'cancelled' &&
          ((selectedTable.currentOrderId && o.id === selectedTable.currentOrderId) ||
            o.tableId === selectedTable.id ||
            Boolean(o.mergedTableIds?.includes(selectedTable.id)))
      )
    : null;

  const handleTransfer = () => {
    if (!selectedTable || !transferTargetId) return;
    if (!currentTableOrder) {
      setMessage('Chỉ chuyển bàn khi bàn hiện tại đang có hóa đơn chưa thanh toán!');
      setTimeout(() => setMessage(null), 3500);
      return;
    }
    const targetName = branchTables.find(t => t.id === transferTargetId)?.name || 'bàn mới';
    const success = transferTable(selectedTable.id, transferTargetId);
    if (success) {
      setMessage(`Đã chuyển hóa đơn chưa thanh toán từ ${selectedTable.name} sang ${targetName}!`);
      setIsTransferModalOpen(false);
      setTransferTargetId('');
      setSelectedTableId(transferTargetId);
    } else {
      setMessage('Không thể chuyển bàn! Bàn cũ phải có hóa đơn chưa thanh toán và bàn đích phải ở trạng thái Trống.');
    }
    setTimeout(() => setMessage(null), 3500);
  };

  const handleMerge = () => {
    if (!selectedTable || !mergeTargetId) return;
    const targetName = branchTables.find(t => t.id === mergeTargetId)?.name || 'bàn đích';
    const finalReason =
      mergeReason === 'Lý do khác' && mergeCustomReason.trim()
        ? mergeCustomReason.trim()
        : mergeReason;
    const success = mergeTables(selectedTable.id, mergeTargetId, finalReason);
    if (success) {
      setMessage(`Đã gộp ${selectedTable.name} + ${targetName} vào chung 1 hóa đơn tổng (${finalReason} — Không tính thiệt hại).`);
      setIsMergeModalOpen(false);
      setMergeTargetId('');
      setMergeCustomReason('');
    } else {
      setMessage('Không thể gộp bàn! Cần ít nhất 1 trong 2 bàn đang có hóa đơn chưa thanh toán (và 2 bàn chưa gộp chung).');
    }
    setTimeout(() => setMessage(null), 4000);
  };

  return (
    <div style={{ padding: '24px 0' }}>
      <div className="container">
        {/* Banner thông báo thao tác */}
        {message && (
          <div
            style={{
              padding: '12px 18px',
              borderRadius: 'var(--radius-md)',
              background: '#FCF9EA',
              border: '1.5px solid #A8BBA3',
              color: '#533416',
              fontWeight: 700,
              fontSize: '0.9rem',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>{message}</span>
            <button onClick={() => setMessage(null)}><X size={16} /></button>
          </div>
        )}

        {/* Thanh tiêu đề & Bộ lọc trạng thái */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '16px' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
              Sơ Đồ Bàn Trực Quan (Floor Plan)
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Theo dõi trực tiếp tình trạng chỗ ngồi và đơn hàng theo từng bàn
            </p>
          </div>

          {/* Chú giải trạng thái */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '0.78rem', fontWeight: 700 }}>
            <span className="badge badge-available">🟢 Trống ({branchTables.filter(t => t.status === 'available').length})</span>
            <span className="badge badge-occupied">🟡 Có khách ({branchTables.filter(t => t.status === 'occupied').length})</span>
            <span className="badge badge-ordering">🔵 Đang gọi ({branchTables.filter(t => t.status === 'ordering').length})</span>
            <span className="badge badge-serving">🟠 Phục vụ ({branchTables.filter(t => t.status === 'serving').length})</span>
            <span className="badge badge-pending-pay">🔴 Chờ tính tiền ({branchTables.filter(t => t.status === 'pending_payment').length})</span>
            <span className="badge badge-maintenance">⚫ Bảo trì ({branchTables.filter(t => t.status === 'maintenance').length})</span>
          </div>
        </div>

        {/* Tabs chọn Khu vực (Tầng 1, Tầng 2, VIP) + Nút In tất cả mã QR */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '20px', borderBottom: '1px solid var(--border-light)', paddingBottom: '10px' }}>
          <div style={{ display: 'flex', gap: '8px', overflowX: 'auto' }}>
            {zones.map((z) => (
              <button
                key={z}
                onClick={() => setSelectedZone(z)}
                style={{
                  padding: '8px 16px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.85rem',
                  fontWeight: selectedZone === z ? 700 : 600,
                  background: selectedZone === z ? 'var(--primary-light)' : '#ffffff',
                  color: selectedZone === z ? 'var(--primary)' : 'var(--text-muted)',
                  border: selectedZone === z ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                  transition: 'all 0.15s ease',
                  whiteSpace: 'nowrap',
                }}
              >
                {z === 'all' ? 'Tất cả khu vực' : z}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => printAllTablesQrSheet(filteredTables, activeBranch?.name || 'DineFlow')}
            className="btn btn-primary btn-sm"
            style={{ borderRadius: 'var(--radius-full)', whiteSpace: 'nowrap' }}
            title="In hàng loạt thẻ mã QR đặt bàn cho khách quét trên điện thoại"
          >
            <Printer size={14} />
            <span>In mã QR tất cả ({filteredTables.length} bàn)</span>
          </button>
        </div>

        {/* Lưới Sơ đồ bàn & Bảng điều khiển chi tiết bên phải */}
        <div className={selectedTable ? 'df-floor-split' : 'df-floor-full'}>
          {/* Lưới bàn */}
          <div className="df-tables-grid">
            {filteredTables.map((table) => {
              const order = orders.find(
                o =>
                  o.status !== 'paid' &&
                  o.status !== 'cancelled' &&
                  ((table.currentOrderId && o.id === table.currentOrderId) ||
                    o.tableId === table.id ||
                    Boolean(o.mergedTableIds?.includes(table.id)))
              );
              const linkedOrder = table.currentOrderId ? orders.find(o => o.id === table.currentOrderId) : undefined;
              const isMergedTable = Boolean(order?.mergedTableIds && order.mergedTableIds.length > 1);
              const effectiveStatus: TableStatus =
                !order && linkedOrder && (linkedOrder.status === 'paid' || linkedOrder.status === 'cancelled')
                  ? 'available'
                  : table.status;
              const statusCfg = getStatusColor(effectiveStatus);
              const isSelected = selectedTableId === table.id;

              return (
                <div
                  key={table.id}
                  onClick={() => setSelectedTableId(table.id)}
                  className="card"
                  style={{
                    padding: '16px',
                    cursor: 'pointer',
                    background: isSelected ? '#FCF9EA' : '#ffffff',
                    border: isSelected ? '2px solid var(--primary)' : `1.5px solid ${statusCfg.border}`,
                    boxShadow: isSelected ? '0 4px 14px var(--primary-glow)' : 'var(--shadow-sm)',
                    position: 'relative',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                      {table.name}
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      <Users size={13} />
                      <span>{table.capacity}</span>
                    </div>
                  </div>

                  {/* Trạng thái bàn */}
                  <div style={{ marginBottom: '10px' }}>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: 'var(--radius-full)',
                        background: statusCfg.bg,
                        color: statusCfg.text,
                        border: `1px solid ${statusCfg.border}`,
                        display: 'inline-block',
                      }}
                    >
                      {statusCfg.label}
                    </span>
                  </div>

                  {/* Thông tin đơn hàng đang phục vụ */}
                  {order ? (
                    <div style={{ fontSize: '0.78rem', background: '#f8fafc', padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid #f1f5f9' }}>
                      <div style={{ fontWeight: 800, color: 'var(--primary)' }}>
                        Đơn {formatSTT(order.sequenceNumber)} ({order.items.length} món)
                      </div>
                      {isMergedTable && (
                        <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#2563eb', marginTop: '2px' }}>
                          🔗 Gộp: {order.tableName}
                        </div>
                      )}
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem', marginTop: '2px' }}>
                        {formatTime(order.createdAt)} • {formatVND(order.total)}
                      </div>
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', fontStyle: 'italic', padding: '6px 0' }}>
                      Chưa có đơn hàng
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-subtle)' }}>
                      {table.zone.split(' - ')[0]}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setQrModalTable(table);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 9px',
                        borderRadius: '999px',
                        background: '#FCF9EA',
                        border: '1px solid #A8BBA3',
                        color: '#DB9558',
                        fontSize: '0.7rem',
                        fontWeight: 800,
                      }}
                      title={`Tạo & In mã QR gọi món cho ${table.name}`}
                    >
                      <QrCode size={12} />
                      <span>Mã QR</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Drawer chi tiết bàn khi click chọn */}
          {selectedTable && (
            <div
              className="card"
              style={{
                padding: '20px',
                height: 'fit-content',
                position: 'sticky',
                top: 'calc(var(--header-height) + 20px)',
                background: '#ffffff',
                border: '1.5px solid var(--border-light)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
                <div>
                  <h3 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a' }}>
                    {selectedTable.name}
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {selectedTable.zone} • Sức chứa {selectedTable.capacity} khách
                  </p>
                </div>
                <button onClick={() => setSelectedTableId(null)} style={{ padding: '4px' }}>
                  <X size={18} />
                </button>
              </div>

              {/* Đổi trạng thái bàn nhanh */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, display: 'block', marginBottom: '6px' }}>
                  Đổi trạng thái bàn:
                </label>
                <select
                  value={selectedTable.status}
                  onChange={(e) => {
                    const st = e.target.value as TableStatus;
                    updateTableStatus(selectedTable.id, st);
                  }}
                  className="form-select"
                  style={{ fontSize: '0.85rem', fontWeight: 600 }}
                >
                  <option value="available">🟢 Trống (Available)</option>
                  <option value="occupied">🟡 Có khách (Occupied)</option>
                  <option value="ordering">🔵 Đang gọi món (Ordering)</option>
                  <option value="serving">🟠 Đang phục vụ (Serving)</option>
                  <option value="pending_payment">🔴 Chờ thanh toán (Pending Payment)</option>
                  <option value="maintenance">⚫ Bảo trì / Đóng bàn (Maintenance)</option>
                </select>
              </div>

              {/* Đơn hàng hiện tại tại bàn */}
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '8px', color: '#0f172a' }}>
                  ĐƠN HÀNG TẠI BÀN
                </div>

                {currentTableOrder ? (
                  <div style={{ background: '#f8fafc', padding: '12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--primary)' }}>
                        Đơn {formatSTT(currentTableOrder.sequenceNumber)}
                      </span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {formatTime(currentTableOrder.createdAt)}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
                      {currentTableOrder.items.map((item, i) => (
                        <div key={item.id || i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                          <span>
                            {item.status === 'served' ? '✓ ' : item.status === 'ready' ? '🟢 ' : item.status === 'preparing' ? '🔵 ' : '🟡 '}
                            {item.quantity} × {item.name}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {item.status === 'ready' && (
                              <button
                                type="button"
                                onClick={() => updateOrderItemStatus(currentTableOrder.id, item.id, 'served')}
                                style={{
                                  fontSize: '0.7rem',
                                  padding: '2px 7px',
                                  borderRadius: '6px',
                                  background: '#DB9558',
                                  color: '#ffffff',
                                  fontWeight: 700,
                                }}
                                title="Đánh dấu món này đã bưng ra bàn"
                              >
                                Bưng ra
                              </button>
                            )}
                            <span style={{ fontWeight: 600 }}>{formatVND(item.price * item.quantity)}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.92rem', paddingTop: '6px', borderTop: '1px dashed #cbd5e1' }}>
                      <span>Tổng tiền:</span>
                      <span style={{ color: 'var(--primary)' }}>{formatVND(currentTableOrder.total)}</span>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTableId(selectedTable.id);
                          switchRole('customer');
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ flex: 1 }}
                      >
                        <Utensils size={14} /> + Gọi thêm món
                      </button>
                      {currentTableOrder.status !== 'served' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(currentTableOrder.id, 'served')}
                          className="btn btn-secondary btn-sm"
                          style={{ flex: 1, color: '#059669', borderColor: '#6ee7b7' }}
                        >
                          <CheckCircle size={14} /> Đã phục vụ đủ
                        </button>
                      )}
                      {onSelectOrderToView && (
                        <button
                          onClick={() => onSelectOrderToView(currentTableOrder)}
                          className="btn btn-secondary btn-sm"
                          style={{ flex: 1 }}
                        >
                          <Eye size={14} /> Chi tiết
                        </button>
                      )}
                      {onOpenPaymentForOrder && (
                        <button
                          onClick={() => onOpenPaymentForOrder(currentTableOrder)}
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1 }}
                        >
                          <Receipt size={14} /> Thu tiền
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{ padding: '16px', background: selectedTable.status === 'available' ? '#ecfdf5' : '#f8fafc', border: selectedTable.status === 'available' ? '1px solid #a7f3d0' : '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', textAlign: 'center', fontSize: '0.82rem' }}>
                    {selectedTable.status === 'available' ? (
                      <>
                        <div style={{ fontWeight: 800, color: '#065f46', marginBottom: '4px' }}>
                          🟢 Bàn hiện đang TRỐNG (Available)
                        </div>
                        <p style={{ color: '#047857', fontSize: '0.78rem', margin: '0 0 10px 0' }}>
                          Sẵn sàng xếp khách mới hoặc đặt món trực tiếp cho bàn này.
                        </p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <button
                            onClick={() => {
                              updateTableStatus(selectedTable.id, 'occupied');
                              setActiveTableId(selectedTable.id);
                              switchRole('customer');
                            }}
                            className="btn btn-primary btn-sm"
                            style={{ width: '100%' }}
                          >
                            <Utensils size={14} /> 🍽️ Mở bàn & Đặt món ngay
                          </button>
                          <button
                            onClick={() => updateTableStatus(selectedTable.id, 'occupied')}
                            className="btn btn-secondary btn-sm"
                            style={{ width: '100%', borderColor: '#6ee7b7', color: '#065f46', background: '#ffffff', fontWeight: 700 }}
                          >
                            🟡 Chỉ xếp khách vào bàn
                          </button>
                        </div>
                      </>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Bàn hiện chưa có order nào</span>
                        <button
                          onClick={() => {
                            setActiveTableId(selectedTable.id);
                            switchRole('customer');
                          }}
                          className="btn btn-primary btn-sm"
                          style={{ width: '100%' }}
                        >
                          <Utensils size={14} /> 🍽️ Đặt món cho bàn này
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Các thao tác bàn (Tạo/In mã QR, Chuyển bàn, Gộp bàn) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setQrModalTable(selectedTable)}
                  className="btn btn-secondary btn-sm"
                  style={{ width: '100%', justifyContent: 'flex-start', background: '#FCF9EA', borderColor: '#A8BBA3', color: '#DB9558', fontWeight: 700 }}
                >
                  <QrCode size={15} color="#DB9558" />
                  <span>Tạo / In mã QR cho {selectedTable.name}</span>
                </button>

                {currentTableOrder && (
                  <>
                    <button
                      onClick={() => setIsTransferModalOpen(true)}
                      className="btn btn-secondary btn-sm"
                      style={{ width: '100%', justifyContent: 'flex-start' }}
                    >
                      <ArrowRightLeft size={15} color="var(--primary)" />
                      <span>Chuyển bàn</span>
                    </button>

                    <button
                      onClick={() => setIsMergeModalOpen(true)}
                      className="btn btn-secondary btn-sm"
                      style={{ width: '100%', justifyContent: 'flex-start' }}
                    >
                      <Merge size={15} color="#2563eb" />
                      <span>Gộp bàn</span>
                    </button>

                    {((currentTableOrder.mergedTableIds?.length || 0) > 1 ||
                      (selectedTable.mergedWithTableIds?.length || 0) > 1) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Hủy gộp ${selectedTable.name} khỏi nhóm "${currentTableOrder.tableName}"?\n\n• ${selectedTable.name} sẽ trả về trạng thái TRỐNG.\n• Hóa đơn hiện tại sẽ được giữ lại ở bàn còn lại trong nhóm.`
                            )
                          ) {
                            unmergeTable(selectedTable.id);
                          }
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{
                          width: '100%',
                          justifyContent: 'flex-start',
                          color: '#b91c1c',
                          borderColor: '#fecaca',
                          background: '#fef2f2',
                          fontWeight: 700,
                        }}
                      >
                        <Unlink size={15} color="#dc2626" />
                        <span>Hủy gộp bàn ({selectedTable.name})</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Chuyển bàn */}
        {isTransferModalOpen && selectedTable && (
          <div className="modal-overlay" onClick={() => setIsTransferModalOpen(false)}>
            <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '420px' }}>
              <div className="modal-header">
                <h4 style={{ margin: 0, fontWeight: 800 }}>Chuyển Bàn: {selectedTable.name}</h4>
                <button onClick={() => setIsTransferModalOpen(false)}><X size={18} /></button>
              </div>
              <div className="modal-body">
                {currentTableOrder && (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: '#FCF9EA',
                      border: '1px solid #e7c8a4',
                      marginBottom: '12px',
                      fontSize: '0.8rem',
                      color: '#533416',
                    }}
                  >
                    <div style={{ fontWeight: 800, marginBottom: '2px' }}>
                      Hóa đơn sẽ chuyển theo: {formatSTT(currentTableOrder.sequenceNumber)} ({currentTableOrder.items.length} món • {formatVND(currentTableOrder.total)})
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#7b5b3c' }}>
                      Bàn hiện tại: <strong>{selectedTable.name}</strong> ({selectedTable.capacity} chỗ) → sẽ tự động về <strong>Trống</strong> sau khi chuyển.
                    </div>
                  </div>
                )}
                <label style={{ fontSize: '0.85rem', fontWeight: 700, display: 'block', marginBottom: '8px' }}>
                  Chọn bàn trống muốn chuyển sang (ưu tiên bàn rộng hơn lên đầu):
                </label>
                <select
                  value={transferTargetId}
                  onChange={e => setTransferTargetId(e.target.value)}
                  className="form-select"
                >
                  <option value="">-- Chọn bàn trống --</option>
                  {[...branchTables]
                    .filter(t => t.id !== selectedTable.id && t.status === 'available')
                    .sort((a, b) => {
                      const aLarger = a.capacity > selectedTable.capacity ? 1 : 0;
                      const bLarger = b.capacity > selectedTable.capacity ? 1 : 0;
                      if (aLarger !== bLarger) return bLarger - aLarger;
                      return b.capacity - a.capacity;
                    })
                    .map(t => (
                      <option key={t.id} value={t.id}>
                        {t.capacity > selectedTable.capacity ? '★ Rộng hơn • ' : ''}
                        {t.name} ({t.zone} - {t.capacity} chỗ)
                      </option>
                    ))}
                </select>
              </div>
              <div className="modal-footer">
                <button onClick={() => setIsTransferModalOpen(false)} className="btn btn-secondary">Hủy</button>
                <button onClick={handleTransfer} disabled={!transferTargetId || !currentTableOrder} className="btn btn-primary">Xác nhận chuyển bàn</button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Gộp bàn */}
        {isMergeModalOpen && selectedTable && (
          <div className="modal-overlay" onClick={() => setIsMergeModalOpen(false)}>
            <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '420px' }}>
              <div className="modal-header">
                <h4 style={{ margin: 0, fontWeight: 800 }}>Gộp Bàn: {selectedTable.name}</h4>
                <button onClick={() => setIsMergeModalOpen(false)}><X size={18} /></button>
              </div>
              <div className="modal-body">
                <p style={{ margin: '0 0 12px', fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  Khi gộp thêm bàn, hóa đơn của 2 bàn sẽ nhập làm <strong>1 hóa đơn tổng chung</strong>. Nếu bàn được gộp gọi thêm món, món mới sẽ tự động cộng vào hóa đơn tổng này.
                </p>
                <label style={{ fontSize: '0.85rem', fontWeight: 700, display: 'block', marginBottom: '8px' }}>
                  Chọn bàn muốn gộp chung hóa đơn:
                </label>
                <select
                  value={mergeTargetId}
                  onChange={e => setMergeTargetId(e.target.value)}
                  className="form-select"
                >
                  <option value="">-- Chọn bàn cần gộp --</option>
                  {branchTables
                    .filter(t => t.id !== selectedTable.id && !currentTableOrder?.mergedTableIds?.includes(t.id))
                    .map(t => {
                      const hasOrder = orders.some(
                        o =>
                          o.status !== 'paid' &&
                          o.status !== 'cancelled' &&
                          (o.id === t.currentOrderId || o.tableId === t.id || Boolean(o.mergedTableIds?.includes(t.id)))
                      );
                      return (
                        <option key={t.id} value={t.id}>
                          {t.name} ({hasOrder ? '🟡 Đang có hóa đơn chưa thanh toán' : '🟢 Trống / chưa gọi món'})
                        </option>
                      );
                    })}
                </select>

                {/* Options chọn lý do gộp bàn — KHÔNG tính là thiệt hại */}
                <div style={{ marginTop: '14px' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 700, display: 'block', marginBottom: '8px' }}>
                    Lý do gộp bàn (không tính là thiệt hại/lỗ):
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    {MERGE_REASON_OPTIONS.map(opt => {
                      const active = mergeReason === opt;
                      return (
                        <label
                          key={opt}
                          onClick={() => setMergeReason(opt)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '8px 11px',
                            borderRadius: '10px',
                            border: active ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                            background: active ? '#FCF9EA' : '#ffffff',
                            fontSize: '0.82rem',
                            fontWeight: active ? 700 : 500,
                            color: '#3d2c1e',
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="radio"
                            name="merge-reason"
                            checked={active}
                            onChange={() => setMergeReason(opt)}
                            style={{ accentColor: '#DB9558' }}
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>

                  {mergeReason === 'Lý do khác' && (
                    <input
                      type="text"
                      maxLength={200}
                      value={mergeCustomReason}
                      onChange={e => setMergeCustomReason(e.target.value.slice(0, 200))}
                      placeholder="Nhập lý do gộp bàn..."
                      className="form-input"
                      style={{ marginTop: '8px', fontSize: '0.82rem' }}
                    />
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button onClick={() => setIsMergeModalOpen(false)} className="btn btn-secondary">Hủy</button>
                <button onClick={handleMerge} disabled={!mergeTargetId} className="btn btn-primary">Xác nhận gộp bàn</button>
              </div>
            </div>
          </div>
        )}
        {/* Modal Tạo & In Mã QR Bàn cho khách quét trên điện thoại */}
        <MaQRBanModal
          table={qrModalTable}
          branchName={activeBranch?.name || 'DineFlow'}
          onClose={() => setQrModalTable(null)}
          onTestScan={(t) => {
            setActiveTableId(t.id);
            switchRole('customer');
          }}
        />
      </div>
    </div>
  );
};
