import { useAuth } from './AuthContext';
import { canUpdateOrderStatus } from '../lib/authProfile';
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  Branch,
  Category,
  MenuItem,
  Table,
  Order,
  OrderStatus,
  OrderItemStatus,
  StaffCallRequest,
  StaffCallType,
  Voucher,
  Review,
  AuditLog,
  TableStatus,
  PaymentMethod,
} from '../types';
import {
  initialBranches,
  initialCategories,
  initialMenuItems,
  initialTables,
  initialOrders,
  initialVouchers,
  initialReviews,
  initialAuditLogs,
} from '../data/duLieuKhoiTao';
import { soundEffects } from '../utils/hieuUngAmThanh';

interface RestaurantContextType {
  branches: Branch[];
  categories: Category[];
  menuItems: MenuItem[];
  tables: Table[];
  orders: Order[];
  staffCalls: StaffCallRequest[];
  vouchers: Voucher[];
  reviews: Review[];
  auditLogs: AuditLog[];
  
  // Quản lý Bàn
  activeTableId: string;
  setActiveTableId: (id: string) => void;
  updateTableStatus: (tableId: string, status: TableStatus) => void;
  transferTable: (fromTableId: string, toTableId: string) => boolean;
  mergeTables: (sourceTableId: string, targetTableId: string) => boolean;
  addTable: (table: Omit<Table, 'id'>) => void;
  updateTable: (id: string, table: Partial<Table>) => void;
  deleteTable: (id: string) => void;

  // Quản lý Chi nhánh
  addBranch: (branch: Omit<Branch, 'id'>) => void;
  updateBranch: (id: string, branch: Partial<Branch>) => void;
  deleteBranch: (id: string) => void;

  // Quản lý Thực đơn
  addMenuItem: (item: Omit<MenuItem, 'id'>) => void;
  updateMenuItem: (id: string, item: Partial<MenuItem>) => void;
  deleteMenuItem: (id: string) => void;
  toggleItemAvailability: (id: string) => void;
  addCategory: (cat: Omit<Category, 'id'>) => void;
  updateCategory: (id: string, cat: Partial<Category>) => void;

  // Đặt món & Tiến độ Order
  placeOrder: (
    branchId: string,
    tableId: string,
    items: Order['items'],
    voucherCode?: string,
    customerName?: string
  ) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  updateOrderItemStatus: (orderId: string, orderItemId: string, status: OrderItemStatus) => void;
  cancelOrder: (orderId: string, reason?: string) => void;
  payOrder: (orderId: string, paymentMethod: PaymentMethod, explicitTableId?: string) => void;

  // Gọi nhân viên phục vụ
  callStaff: (branchId: string, tableId: string, type: StaffCallType, note?: string) => void;
  fulfillStaffCall: (callId: string) => void;

  // Voucher & Khuyến mãi
  validateVoucher: (code: string, subtotal: number) => { valid: boolean; discount: number; message: string; voucher?: Voucher };
  addVoucher: (voucher: Omit<Voucher, 'id' | 'usedCount'>) => void;
  toggleVoucherStatus: (id: string) => void;

  // Đánh giá
  addReview: (review: Omit<Review, 'id' | 'createdAt'>) => void;

  // Nhật ký
  addAuditLog: (action: string, details: string, branchId?: string) => void;
}

const RestaurantContext = createContext<RestaurantContextType | undefined>(undefined);

export const RestaurantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, currentRole, activeBranchId } = useAuth();
  // 1. Quản lý State với LocalStorage
  const [branches, setBranches] = useState<Branch[]>(() => {
    const s = localStorage.getItem('df_branches');
    return s ? JSON.parse(s) : initialBranches;
  });

  const [categories, setCategories] = useState<Category[]>(() => {
    const s = localStorage.getItem('df_categories');
    return s ? JSON.parse(s) : initialCategories;
  });

  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    const s = localStorage.getItem('df_menu_items');
    return s ? JSON.parse(s) : initialMenuItems;
  });

  const [tables, setTables] = useState<Table[]>(() => {
    const s = localStorage.getItem('df_tables');
    return s ? JSON.parse(s) : initialTables;
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    const s = localStorage.getItem('df_orders');
    return s ? JSON.parse(s) : initialOrders;
  });

  const [staffCalls, setStaffCalls] = useState<StaffCallRequest[]>(() => {
    const s = localStorage.getItem('df_staff_calls');
    return s ? JSON.parse(s) : [];
  });

  const [vouchers, setVouchers] = useState<Voucher[]>(() => {
    const s = localStorage.getItem('df_vouchers');
    return s ? JSON.parse(s) : initialVouchers;
  });

  const [reviews, setReviews] = useState<Review[]>(() => {
    const s = localStorage.getItem('df_reviews');
    return s ? JSON.parse(s) : initialReviews;
  });

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    const s = localStorage.getItem('df_audit_logs');
    return s ? JSON.parse(s) : initialAuditLogs;
  });

  // Bàn đang tương tác (cho view khách quét QR)
  const [activeTableId, setActiveTableId] = useState<string>('t-08');

  // Lưu trữ LocalStorage
  useEffect(() => {
    localStorage.setItem('df_branches', JSON.stringify(branches));
  }, [branches]);
  useEffect(() => {
    localStorage.setItem('df_categories', JSON.stringify(categories));
  }, [categories]);
  useEffect(() => {
    localStorage.setItem('df_menu_items', JSON.stringify(menuItems));
  }, [menuItems]);
  useEffect(() => {
    localStorage.setItem('df_tables', JSON.stringify(tables));
  }, [tables]);
  useEffect(() => {
    localStorage.setItem('df_orders', JSON.stringify(orders));
  }, [orders]);
  useEffect(() => {
    localStorage.setItem('df_staff_calls', JSON.stringify(staffCalls));
  }, [staffCalls]);
  useEffect(() => {
    localStorage.setItem('df_vouchers', JSON.stringify(vouchers));
  }, [vouchers]);
  useEffect(() => {
    localStorage.setItem('df_reviews', JSON.stringify(reviews));
  }, [reviews]);
  useEffect(() => {
    localStorage.setItem('df_audit_logs', JSON.stringify(auditLogs));
  }, [auditLogs]);

  // Định danh duy nhất cho tab để tránh phản hồi vòng lặp (echo)
  const tabClientId = useRef(Math.random().toString(36).substring(2, 9)).current;

  // Đồng bộ thời gian thực: Cả giữa các tab cùng máy (BroadcastChannel) và giữa các laptop khác nhau trong LAN (Vite WebSocket)
  useEffect(() => {
    // 1. Lắng nghe giữa các tab/cửa sổ trên cùng máy
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('dineflow_realtime_sync');
      channel.onmessage = (event) => {
        if (event.data?.type === 'SYNC_ALL' && event.data?.senderId !== tabClientId) {
          const o = localStorage.getItem('df_orders');
          if (o) setOrders(JSON.parse(o));
          const t = localStorage.getItem('df_tables');
          if (t) setTables(JSON.parse(t));
          const c = localStorage.getItem('df_staff_calls');
          if (c) setStaffCalls(JSON.parse(c));
        }
      };
    }

    // 2. Lắng nghe từ các laptop khác trong cùng mạng LAN qua Vite WebSocket
    if (import.meta.hot) {
      import.meta.hot.on('dineflow:sync', (payload: any) => {
        if (payload && payload.senderId !== tabClientId) {
          if (payload.orders) {
            localStorage.setItem('df_orders', payload.orders);
            try { setOrders(JSON.parse(payload.orders)); } catch {}
          }
          if (payload.tables) {
            localStorage.setItem('df_tables', payload.tables);
            try { setTables(JSON.parse(payload.tables)); } catch {}
          }
          if (payload.staffCalls) {
            localStorage.setItem('df_staff_calls', payload.staffCalls);
            try { setStaffCalls(JSON.parse(payload.staffCalls)); } catch {}
          }
        }
      });
    }

    return () => {
      if (channel) channel.close();
    };
  }, [tabClientId]);

  const broadcastSync = () => {
    // 1. Phát sóng cục bộ giữa các tab cùng máy
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('dineflow_realtime_sync');
        channel.postMessage({ type: 'SYNC_ALL', senderId: tabClientId });
        channel.close();
      } catch {
        // ignore
      }
    }

    // 2. Phát sóng qua mạng LAN tới các laptop khác
    if (import.meta.hot) {
      try {
        import.meta.hot.send('dineflow:sync', {
          senderId: tabClientId,
          orders: localStorage.getItem('df_orders'),
          tables: localStorage.getItem('df_tables'),
          staffCalls: localStorage.getItem('df_staff_calls'),
        });
      } catch {
        // ignore
      }
    }
  };

  const addAuditLog = useCallback((action: string, details: string, branchId: string = 'b-q1') => {
    const u = currentUser;
    const newLog: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      branchId,
      userId: u ? u.id : 'system',
      userName: u ? u.name : 'Khách hàng / Hệ thống',
      role: u ? u.role : 'Guest',
      action,
      details,
      timestamp: Date.now(),
    };
    setAuditLogs(prev => [newLog, ...prev]);
  }, [currentUser]);

  // --- Quản lý Bàn ---
  const updateTableStatus = (tableId: string, status: TableStatus) => {
    setTables(prev =>
      prev.map(t => (t.id === tableId ? { ...t, status } : t))
    );
    addAuditLog('Cập nhật trạng thái bàn', `Bàn ${tableId} đổi trạng thái thành ${status}`);
    broadcastSync();
  };

  const transferTable = (fromTableId: string, toTableId: string): boolean => {
    const fromTable = tables.find(t => t.id === fromTableId);
    const toTable = tables.find(t => t.id === toTableId);
    if (!fromTable || !toTable || toTable.status !== 'available') return false;

    setTables(prev =>
      prev.map(t => {
        if (t.id === fromTableId) {
          return { ...t, status: 'available', currentOrderId: undefined };
        }
        if (t.id === toTableId) {
          return { ...t, status: fromTable.status, currentOrderId: fromTable.currentOrderId };
        }
        return t;
      })
    );

    // Cập nhật tableName trong Order
    if (fromTable.currentOrderId) {
      setOrders(prev =>
        prev.map(ord =>
          ord.id === fromTable.currentOrderId
            ? { ...ord, tableId: toTableId, tableName: toTable.name }
            : ord
        )
      );
    }

    addAuditLog('Chuyển bàn', `Chuyển từ ${fromTable.name} sang ${toTable.name}`);
    broadcastSync();
    return true;
  };

  const mergeTables = (sourceTableId: string, targetTableId: string): boolean => {
    const sourceTable = tables.find(t => t.id === sourceTableId);
    const targetTable = tables.find(t => t.id === targetTableId);
    if (!sourceTable || !targetTable) return false;

    // Gộp đơn hàng nếu cả 2 đều có
    if (sourceTable.currentOrderId && targetTable.currentOrderId && sourceTable.currentOrderId !== targetTable.currentOrderId) {
      const sourceOrder = orders.find(o => o.id === sourceTable.currentOrderId);
      if (sourceOrder) {
        setOrders(prev =>
          prev.map(o => {
            if (o.id === targetTable.currentOrderId) {
              return {
                ...o,
                items: [...o.items, ...sourceOrder.items],
                subtotal: o.subtotal + sourceOrder.subtotal,
                total: o.total + sourceOrder.total,
              };
            }
            if (o.id === sourceTable.currentOrderId) {
              return { ...o, status: 'cancelled' };
            }
            return o;
          })
        );
      }
    }

    setTables(prev =>
      prev.map(t => {
        if (t.id === sourceTableId) {
          return { ...t, status: 'available', currentOrderId: undefined };
        }
        return t;
      })
    );

    addAuditLog('Gộp bàn', `Gộp bàn ${sourceTable.name} vào ${targetTable.name}`);
    broadcastSync();
    return true;
  };

  const addTable = (tableData: Omit<Table, 'id'>) => {
    const newT: Table = {
      ...tableData,
      id: `t-${Date.now()}`,
    };
    setTables(prev => [...prev, newT]);
    addAuditLog('Thêm bàn mới', `Thêm ${newT.name} (${newT.capacity} chỗ)`);
  };

  const updateTable = (id: string, data: Partial<Table>) => {
    setTables(prev => prev.map(t => (t.id === id ? { ...t, ...data } : t)));
    addAuditLog('Chỉnh sửa bàn', `Cập nhật thông tin bàn ${id}`);
  };

  const deleteTable = (id: string) => {
    const t = tables.find(item => item.id === id);
    setTables(prev => prev.filter(item => item.id !== id));
    if (t) addAuditLog('Xóa bàn', `Đã xóa bàn ${t.name}`);
  };

  // --- Quản lý Chi nhánh ---
  const addBranch = (branchData: Omit<Branch, 'id'>) => {
    const newB: Branch = {
      ...branchData,
      id: `b-${Date.now()}`,
    };
    setBranches(prev => [...prev, newB]);
    addAuditLog('Thêm chi nhánh', `Thêm chi nhánh ${newB.name}`);
  };

  const updateBranch = (id: string, data: Partial<Branch>) => {
    setBranches(prev => prev.map(b => (b.id === id ? { ...b, ...data } : b)));
    addAuditLog('Cập nhật chi nhánh', `Cập nhật thông tin chi nhánh ${id}`);
  };

  const deleteBranch = (id: string) => {
    setBranches(prev => prev.filter(b => b.id !== id));
    addAuditLog('Xóa chi nhánh', `Đã xóa chi nhánh ${id}`);
  };

  // --- Quản lý Thực đơn ---
  const addMenuItem = (itemData: Omit<MenuItem, 'id'>) => {
    const newItem: MenuItem = {
      ...itemData,
      id: `item-${Date.now()}`,
    };
    setMenuItems(prev => [newItem, ...prev]);
    addAuditLog('Thêm món mới', `Thêm món "${newItem.name}" - ${newItem.price}₫`);
  };

  const updateMenuItem = (id: string, data: Partial<MenuItem>) => {
    setMenuItems(prev => prev.map(m => (m.id === id ? { ...m, ...data } : m)));
    addAuditLog('Cập nhật món', `Chỉnh sửa món ${id}`);
  };

  const deleteMenuItem = (id: string) => {
    const m = menuItems.find(i => i.id === id);
    setMenuItems(prev => prev.filter(i => i.id !== id));
    if (m) addAuditLog('Xóa món', `Đã xóa món "${m.name}" khỏi thực đơn`);
  };

  const toggleItemAvailability = (id: string) => {
    setMenuItems(prev =>
      prev.map(m => {
        if (m.id === id) {
          const updated = !m.isAvailable;
          addAuditLog('Cập nhật tồn kho món', `Đổi món "${m.name}" sang ${updated ? 'CÒN HÀNG' : 'HẾT HÀNG'}`);
          return { ...m, isAvailable: updated };
        }
        return m;
      })
    );
  };

  const addCategory = (catData: Omit<Category, 'id'>) => {
    const newCat: Category = {
      ...catData,
      id: `cat-${Date.now()}`,
    };
    setCategories(prev => [...prev, newCat]);
    addAuditLog('Thêm danh mục', `Thêm danh mục "${newCat.name}"`);
  };

  const updateCategory = (id: string, data: Partial<Category>) => {
    setCategories(prev => prev.map(c => (c.id === id ? { ...c, ...data } : c)));
  };

  // --- Voucher ---
  const validateVoucher = (code: string, subtotal: number) => {
    const v = vouchers.find(item => item.code.toUpperCase() === code.trim().toUpperCase() && item.isActive);
    if (!v) {
      return { valid: false, discount: 0, message: 'Mã giảm giá không tồn tại hoặc đã hết hạn.' };
    }
    if (subtotal < v.minOrderValue) {
      return {
        valid: false,
        discount: 0,
        message: `Đơn hàng tối thiểu phải đạt ${v.minOrderValue.toLocaleString('vi-VN')}₫ để áp dụng mã này.`,
      };
    }
    let discount = 0;
    if (v.discountType === 'percent') {
      discount = (subtotal * v.discountValue) / 100;
      if (v.maxDiscount && discount > v.maxDiscount) {
        discount = v.maxDiscount;
      }
    } else {
      discount = v.discountValue;
    }
    return {
      valid: true,
      discount: Math.min(discount, subtotal),
      message: `Áp dụng thành công mã "${v.code}"!`,
      voucher: v,
    };
  };

  const addVoucher = (voucherData: Omit<Voucher, 'id' | 'usedCount'>) => {
    const newV: Voucher = {
      ...voucherData,
      id: `v-${Date.now()}`,
      usedCount: 0,
    };
    setVouchers(prev => [newV, ...prev]);
    addAuditLog('Tạo mã voucher', `Tạo voucher ${newV.code} (${newV.discountValue}${newV.discountType === 'percent' ? '%' : '₫'})`);
  };

  const toggleVoucherStatus = (id: string) => {
    setVouchers(prev =>
      prev.map(v => (v.id === id ? { ...v, isActive: !v.isActive } : v))
    );
  };

  // --- Đặt Món & Quản lý Order ---
  const placeOrder = (
    branchId: string,
    tableId: string,
    items: Order['items'],
    voucherCode?: string,
    customerName?: string
  ): Order => {
    const table = tables.find(t => t.id === tableId);
    const tableName = table ? table.name : 'Bàn mang về';

    // Tạo số thứ tự STT tuần tự
    const nextSeq = (orders.length > 0 ? Math.max(...orders.map(o => o.sequenceNumber)) : 0) + 1;
    const orderId = `ord-${nextSeq.toString().padStart(3, '0')}`;

    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    let discountAmount = 0;

    if (voucherCode) {
      const vResult = validateVoucher(voucherCode, subtotal);
      if (vResult.valid) {
        discountAmount = vResult.discount;
        // Tăng lượt dùng voucher
        setVouchers(prev =>
          prev.map(v => (v.code.toUpperCase() === voucherCode.toUpperCase() ? { ...v, usedCount: v.usedCount + 1 } : v))
        );
      }
    }

    const total = Math.max(0, subtotal - discountAmount);

    const newOrder: Order = {
      id: orderId,
      sequenceNumber: nextSeq,
      branchId,
      tableId,
      tableName,
      customerName: customerName || 'Khách tại bàn',
      items: items.map(item => ({
        ...item,
        status: 'pending',
      })),
      subtotal,
      discountAmount,
      voucherCode,
      surcharge: 0,
      total,
      status: 'received',
      paymentStatus: 'unpaid',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setOrders(prev => [newOrder, ...prev]);

    // Cập nhật trạng thái bàn sang 'ordering' hoặc 'occupied'
    setTables(prev =>
      prev.map(t =>
        t.id === tableId ? { ...t, status: 'occupied', currentOrderId: orderId } : t
      )
    );

    // Phát âm thanh báo đặt món
    soundEffects.playOrderPlaced();

    addAuditLog('Khách đặt món', `Đơn #${newOrder.sequenceNumber.toString().padStart(3, '0')} tại ${tableName} (${items.length} món, tổng ${total.toLocaleString('vi-VN')}₫)`);
    broadcastSync();

    return newOrder;
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder || targetOrder.branchId !== activeBranchId || !canUpdateOrderStatus(currentRole, status)) return;
    setOrders(prev =>
      prev.map(ord => {
        if (ord.id === orderId) {
          const isFinished = status === 'paid' || status === 'cancelled';
          return {
            ...ord,
            status,
            updatedAt: Date.now(),
            completedAt: isFinished ? Date.now() : ord.completedAt,
          };
        }
        return ord;
      })
    );

    // Cập nhật trạng thái bàn tương ứng
    if (targetOrder) {
      if (status === 'preparing') {
        updateTableStatus(targetOrder.tableId, 'occupied');
      } else if (status === 'serving' || status === 'item_completed') {
        updateTableStatus(targetOrder.tableId, 'serving');
      } else if (status === 'pending_payment') {
        updateTableStatus(targetOrder.tableId, 'pending_payment');
      } else if (status === 'paid') {
        setTables(prev =>
          prev.map(t => (t.id === targetOrder.tableId ? { ...t, status: 'available', currentOrderId: undefined } : t))
        );
      }
    }

    if (status === 'item_completed' || status === 'serving') {
      soundEffects.playKitchenAlert();
    }

    addAuditLog('Cập nhật tiến độ đơn', `Đơn ${orderId} chuyển sang "${status}"`);
    broadcastSync();
  };

  const updateOrderItemStatus = (orderId: string, orderItemId: string, itemStatus: OrderItemStatus) => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder || targetOrder.branchId !== activeBranchId ||
        !['kitchen', 'admin'].includes(currentRole) || !['preparing', 'ready'].includes(itemStatus)) return;
    setOrders(prev =>
      prev.map(ord => {
        if (ord.id === orderId) {
          const updatedItems = ord.items.map(item => {
            if (item.id === orderItemId) {
              return {
                ...item,
                status: itemStatus,
                prepStartedAt: itemStatus === 'preparing' ? Date.now() : item.prepStartedAt,
                readyAt: itemStatus === 'ready' ? Date.now() : item.readyAt,
              };
            }
            return item;
          });

          // Tự động kiểm tra trạng thái toàn bộ order
          const allReadyOrServed = updatedItems.every(i => i.status === 'ready' || i.status === 'served');
          const allServed = updatedItems.every(i => i.status === 'served');
          let nextOrderStatus = ord.status;

          if (allServed) {
            nextOrderStatus = 'served';
          } else if (allReadyOrServed) {
            nextOrderStatus = 'item_completed';
          } else if (updatedItems.some(i => i.status === 'preparing')) {
            nextOrderStatus = 'preparing';
          }

          return {
            ...ord,
            items: updatedItems,
            status: nextOrderStatus,
            updatedAt: Date.now(),
          };
        }
        return ord;
      })
    );

    if (itemStatus === 'ready') {
      soundEffects.playKitchenAlert();
    }

    addAuditLog('Bếp cập nhật món', `Món ${orderItemId} thuộc đơn ${orderId} chuyển sang "${itemStatus}"`);
    broadcastSync();
  };

  const cancelOrder = (orderId: string, reason?: string) => {
    const targetOrder = orders.find(o => o.id === orderId);
    setOrders(prev =>
      prev.map(o => (o.id === orderId ? { ...o, status: 'cancelled', updatedAt: Date.now() } : o))
    );

    if (targetOrder) {
      setTables(prev =>
        prev.map(t => (t.id === targetOrder.tableId ? { ...t, status: 'available', currentOrderId: undefined } : t))
      );
      addAuditLog('Hủy đơn hàng', `Đơn ${orderId} đã bị hủy. Lý do: ${reason || 'Không nêu'}`);
    }
    broadcastSync();
  };

  const payOrder = (orderId: string, paymentMethod: PaymentMethod, explicitTableId?: string) => {
    let resolvedTableId = explicitTableId;
    let orderTableName = '';
    let orderTotal = 0;

    // Tìm trong state orders hiện tại
    const currentOrder = orders.find(o => o.id === orderId);
    if (currentOrder) {
      if (!resolvedTableId) resolvedTableId = currentOrder.tableId;
      orderTableName = currentOrder.tableName;
      orderTotal = currentOrder.total;
    }

    // 1. Cập nhật trạng thái đơn hàng sang paid
    setOrders(prev =>
      prev.map(o => {
        if (o.id === orderId) {
          if (!resolvedTableId) resolvedTableId = o.tableId;
          if (!orderTableName) orderTableName = o.tableName;
          if (!orderTotal) orderTotal = o.total;
          return {
            ...o,
            status: 'paid',
            paymentStatus: 'paid',
            paymentMethod,
            completedAt: Date.now(),
            updatedAt: Date.now(),
          };
        }
        return o;
      })
    );

    // 2. TỰ ĐỘNG CẬP NHẬT TRẠNG THÁI BÀN THÀNH TRỐNG (AVAILABLE)
    setTables(prev =>
      prev.map(t => {
        const isTargetTable = (resolvedTableId && t.id === resolvedTableId) || t.currentOrderId === orderId;
        if (isTargetTable) {
          return {
            ...t,
            status: 'available',
            currentOrderId: undefined,
          };
        }
        return t;
      })
    );

    addAuditLog(
      'Thanh toán hoàn tất',
      `Đơn ${orderId} (${orderTableName || 'Bàn khách'}) thanh toán thành công qua ${paymentMethod} (${orderTotal.toLocaleString('vi-VN')}₫). Bàn đã tự động cập nhật sang trạng thái TRỐNG.`
    );

    soundEffects.playPaymentSuccess();
    broadcastSync();
  };

  // --- Gọi Nhân Viên ---
  const callStaff = (branchId: string, tableId: string, type: StaffCallType, note?: string) => {
    const table = tables.find(t => t.id === tableId);
    const tableName = table ? table.name : 'Bàn khách';

    const newCall: StaffCallRequest = {
      id: `call-${Date.now()}`,
      branchId,
      tableId,
      tableName,
      type,
      note,
      createdAt: Date.now(),
      status: 'pending',
    };

    setStaffCalls(prev => [newCall, ...prev]);
    soundEffects.playCallStaff();
    addAuditLog('Khách gọi phục vụ', `${tableName} gửi yêu cầu: ${type}`);
    broadcastSync();
  };

  const fulfillStaffCall = (callId: string) => {
    setStaffCalls(prev =>
      prev.map(c => (c.id === callId ? { ...c, status: 'fulfilled' } : c))
    );
    broadcastSync();
  };

  // --- Đánh Giá ---
  const addReview = (reviewData: Omit<Review, 'id' | 'createdAt'>) => {
    const newRev: Review = {
      ...reviewData,
      id: `rev-${Date.now()}`,
      createdAt: Date.now(),
    };
    setReviews(prev => [newRev, ...prev]);
    addAuditLog('Khách gửi đánh giá', `Đánh giá ${newRev.overallRating} sao cho đơn ${newRev.orderId}`);
  };

  return (
    <RestaurantContext.Provider
      value={{
        branches,
        categories,
        menuItems,
        tables,
        orders,
        staffCalls,
        vouchers,
        reviews,
        auditLogs,
        activeTableId,
        setActiveTableId,
        updateTableStatus,
        transferTable,
        mergeTables,
        addTable,
        updateTable,
        deleteTable,
        addBranch,
        updateBranch,
        deleteBranch,
        addMenuItem,
        updateMenuItem,
        deleteMenuItem,
        toggleItemAvailability,
        addCategory,
        updateCategory,
        placeOrder,
        updateOrderStatus,
        updateOrderItemStatus,
        cancelOrder,
        payOrder,
        callStaff,
        fulfillStaffCall,
        validateVoucher,
        addVoucher,
        toggleVoucherStatus,
        addReview,
        addAuditLog,
      }}
    >
      {children}
    </RestaurantContext.Provider>
  );
};

export const useRestaurant = () => {
  const context = useContext(RestaurantContext);
  if (!context) {
    throw new Error('useRestaurant must be used within a RestaurantProvider');
  }
  return context;
};
