import React, { useState } from 'react';
import { User, UserRole } from '../../types';
import { initialUsers } from '../../data/duLieuKhoiTao';
import { useRestaurant } from '../../context/RestaurantContext';
import { Plus, Lock, Unlock, X } from 'lucide-react';

export const QuanLyNhanSu: React.FC = () => {
  const { branches } = useRestaurant();
  const [staffList, setStaffList] = useState<User[]>(() => {
    const s = localStorage.getItem('df_staff_list');
    return s ? JSON.parse(s) : initialUsers;
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('staff');
  const [branchId, setBranchId] = useState(branches[0]?.id || 'b-q1');

  const handleToggleLock = (id: string) => {
    const updated = staffList.map(u =>
      u.id === id ? { ...u, status: u.status === 'active' ? 'locked' : 'active' } as User : u
    );
    setStaffList(updated);
    localStorage.setItem('df_staff_list', JSON.stringify(updated));
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newStaff: User = {
      id: `u-${Date.now()}`,
      name,
      email,
      phone,
      role,
      branchId,
      status: 'active',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
    };

    const updated = [...staffList, newStaff];
    setStaffList(updated);
    localStorage.setItem('df_staff_list', JSON.stringify(updated));
    setIsModalOpen(false);
  };

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'admin': return <span className="badge badge-tag-bestseller">👑 Quản trị viên</span>;
      case 'manager': return <span className="badge badge-ordering">🏢 Quản lý chi nhánh</span>;
      case 'kitchen': return <span className="badge badge-serving">🍳 Bếp KDS</span>;
      default: return <span className="badge badge-available">🛎️ Phục vụ bàn</span>;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
            Quản Lý Nhân Sự & Phân Quyền RBAC
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Danh sách nhân sự nội bộ. Tài khoản đăng nhập, vai trò và khóa truy cập được quản lý trong Firebase Console; thay đổi tại đây chỉ cập nhật dữ liệu mẫu trên trình duyệt.
          </p>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="btn btn-primary btn-sm">
          <Plus size={16} /> Thêm nhân viên
        </button>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border-light)', color: 'var(--text-muted)', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '14px 18px' }}>Họ và tên</th>
                <th style={{ padding: '14px 18px' }}>Email & SĐT</th>
                <th style={{ padding: '14px 18px' }}>Vai trò / Quyền hạn</th>
                <th style={{ padding: '14px 18px' }}>Chi nhánh làm việc</th>
                <th style={{ padding: '14px 18px' }}>Trạng thái</th>
                <th style={{ padding: '14px 18px', textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {staffList.map(user => {
                const br = branches.find(b => b.id === user.branchId);
                return (
                  <tr key={user.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '14px 18px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <img
                          src={user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80'}
                          alt={user.name}
                          style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover' }}
                        />
                        <span style={{ fontWeight: 800, color: '#0f172a' }}>{user.name}</span>
                      </div>
                    </td>
                    <td style={{ padding: '14px 18px', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                      <div>{user.email}</div>
                      <div>{user.phone}</div>
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      {getRoleBadge(user.role)}
                    </td>
                    <td style={{ padding: '14px 18px', color: 'var(--text-muted)' }}>
                      {br?.name || 'Tất cả chi nhánh'}
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      <span className={`badge ${user.status === 'active' ? 'badge-available' : 'badge-maintenance'}`}>
                        {user.status === 'active' ? '🟢 Hoạt động' : '🔴 Bị khóa'}
                      </span>
                    </td>
                    <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                      {user.role !== 'admin' && (
                        <button
                          onClick={() => handleToggleLock(user.id)}
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.78rem', padding: '5px 10px', color: user.status === 'active' ? '#ef4444' : '#16a34a' }}
                        >
                          {user.status === 'active' ? <><Lock size={13} /> Khóa</> : <><Unlock size={13} /> Mở khóa</>}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>Thêm Nhân Viên Mới</h3>
              <button onClick={() => setIsModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleAddStaff}>
              <div className="modal-body" style={{ padding: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Họ và tên:</label>
                  <input type="text" placeholder="Nguyễn Văn A" value={name} onChange={e => setName(e.target.value)} className="form-input" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Email đăng nhập:</label>
                  <input type="email" placeholder="staff@dineflow.vn" value={email} onChange={e => setEmail(e.target.value)} className="form-input" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Số điện thoại:</label>
                  <input type="tel" placeholder="0901234567" value={phone} onChange={e => setPhone(e.target.value)} className="form-input" required />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Vai trò (Role):</label>
                    <select value={role} onChange={e => setRole(e.target.value as any)} className="form-select">
                      <option value="staff">Phục vụ bàn</option>
                      <option value="kitchen">Đầu bếp KDS</option>
                      <option value="manager">Quản lý chi nhánh</option>
                      <option value="admin">Quản trị viên</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Chi nhánh:</label>
                    <select value={branchId} onChange={e => setBranchId(e.target.value)} className="form-select">
                      {branches.map(b => (
                        <option key={b.id} value={b.id}>{b.name.split(' (')[0]}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">Hủy</button>
                <button type="submit" className="btn btn-primary">Tạo tài khoản</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
