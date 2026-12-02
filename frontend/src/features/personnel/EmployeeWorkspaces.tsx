import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {
  Building2, CheckCircle2, Eye, EyeOff, Filter, Lock, Mail,
  Pencil, Plus, RefreshCw, Search, ShieldCheck, Unlock, Users, X,
} from 'lucide-react';
import {useAuth} from '../../context/AuthContext';
import {firebaseAuth} from '../../lib/firebase';
import {ApiClient, ApiError} from '../../lib/apiClient';
import './EmployeeWorkspaces.css';

interface Employee {
  id: number;
  name: string;
  email: string;
  role: string;
  roles?: string[];
  status: string;
  branch_ids?: string[];
  branch_workspaces?: string[];
  _branchId?: string;
}

interface Profile extends Employee {
  enabled_workspaces: string[];
  branch_id?: string;
}

const ROLE_LABELS: Record<string, string> = {
  manager: 'Quản Lý Chi Nhánh',
  staff: 'Phục Vụ',
  kitchen: 'Bếp KDS',
};

const SUPPORT_LABELS: Record<string, string> = {
  staff: 'Phục Vụ',
  kitchen: 'Bếp KDS',
  manager: 'Quản Lý Chi Nhánh',
};

const ALL_ROLES = ['staff', 'kitchen', 'manager'] as const;

function errorText(error: unknown) {
  if (error instanceof ApiError && error.code === 'email_unverified') {
    return 'Cần xác minh email Firebase trước khi dùng API.';
  }
  if (error instanceof ApiError && error.status === 409) {
    const body = error.body as {message?: string} | null;
    return body?.message || 'Dữ liệu đã thay đổi ở nơi khác. Hãy tải lại trước khi lưu.';
  }
  if (error instanceof ApiError && error.body && typeof error.body === 'object' && 'message' in error.body) {
    const msg = (error.body as {message?: unknown}).message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return error instanceof Error ? error.message : 'Không thể kết nối Laravel.';
}

export function EmployeeWorkspaces() {
  const {currentUser, currentRole} = useAuth();
  const [branches, setBranches] = useState<{id: string; name: string}[]>([]);
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [rows, setRows] = useState<Employee[]>([]);
  const [search, setSearch] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Modal phân quyền hỗ trợ
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileBranchId, setProfileBranchId] = useState('');
  const [draft, setDraft] = useState<string[]>([]);
  const permDialog = useRef<HTMLDialogElement>(null);

  // Modal thêm nhân viên & phân quyền
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('12345678');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newRole, setNewRole] = useState<'staff' | 'kitchen' | 'manager'>('staff');
  const [newBranchId, setNewBranchId] = useState('');
  const [newSupportRoles, setNewSupportRoles] = useState<string[]>([]);
  const [modalError, setModalError] = useState('');
  const addDialog = useRef<HTMLDialogElement>(null);

  // Modal sửa thông tin / vai trò / trạng thái
  const [editing, setEditing] = useState<Employee | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<'staff' | 'kitchen' | 'manager'>('staff');
  const [editBranchId, setEditBranchId] = useState('');
  const [editStatus, setEditStatus] = useState<'active' | 'locked'>('active');
  const editDialog = useRef<HTMLDialogElement>(null);

  const config = useMemo(() => {
    let active = false;
    const lifetime = {activate: () => {active = true;}, deactivate: () => {active = false;}};
    try {
      return {
        api: new ApiClient({
          base: import.meta.env.VITE_API_URL ?? '',
          production: import.meta.env.PROD,
          session: () => {
            const identity = firebaseAuth?.currentUser;
            return active && identity && identity.uid === currentUser?.id && currentRole === 'admin'
              ? {uid: identity.uid, workspace: 'admin' as const, token: refresh => identity.getIdToken(refresh)}
              : null;
          },
        }),
        lifetime,
        error: '',
      };
    } catch (e) {
      return {api: null, lifetime, error: errorText(e)};
    }
  }, [currentRole, currentUser?.id]);

  useLayoutEffect(() => {
    config.lifetime.activate();
    return () => config.lifetime.deactivate();
  }, [config]);

  const api = config.api;

  // Tải danh sách chi nhánh 1 lần (không gọi lại mỗi lần refresh danh sách nhân sự)
  useEffect(() => {
    if (!api || currentRole !== 'admin') return;
    const cancel = new AbortController();
    (async () => {
      const all: {id: string; name: string}[] = [];
      for (let p = 1; ; p++) {
        const result = await api.request<{data: typeof all; meta: {last_page: number}}>('admin/branches', {
          query: {page: p},
          signal: cancel.signal,
        });
        all.push(...result.data);
        if (p >= result.meta.last_page) break;
      }
      if (!cancel.signal.aborted) {
        setBranches(all);
        setNewBranchId(prev => prev || all[0]?.id || '');
      }
    })().catch(e => {
      if (!cancel.signal.aborted) {
        setError(errorText(e));
        setLoading(false);
      }
    });
    return () => cancel.abort();
  }, [api, currentRole]);

  // Tải danh sách nhân viên (hiển thị ngay từng chi nhánh vừa tải xong, không bị cắt ngang)
  useEffect(() => {
    if (!api || branches.length === 0) return;
    const cancel = new AbortController();
    setLoading(true);
    const targetBranches = selectedBranch === 'all' ? branches.map(b => b.id) : [selectedBranch];

    (async () => {
      const merged = new Map<number, Employee>();
      for (const bId of targetBranches) {
        for (let p = 1; ; p++) {
          const result = await api.request<{data: Employee[]; meta: {last_page: number}}>(
            `admin/branches/${encodeURIComponent(bId)}/staff`,
            {query: {page: p}, signal: cancel.signal},
          );
          for (const emp of result.data) {
            const existing = merged.get(emp.id);
            if (!existing) {
              merged.set(emp.id, {...emp, _branchId: emp.branch_ids?.[0] || bId});
            } else {
              const branchIds = Array.from(new Set([...(existing.branch_ids ?? []), ...(emp.branch_ids ?? []), bId]));
              const workspaces = Array.from(new Set([...(existing.branch_workspaces ?? []), ...(emp.branch_workspaces ?? [])]));
              merged.set(emp.id, {...existing, branch_ids: branchIds, branch_workspaces: workspaces});
            }
          }
          if (p >= result.meta.last_page) break;
        }
        // Cập nhật giao diện ngay sau khi tải xong từng chi nhánh
        if (!cancel.signal.aborted) {
          const partial = Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
          setError('');
          setRows(partial);
        }
      }
    })()
      .catch(e => {
        if (!cancel.signal.aborted) {
          setError(errorText(e));
        }
      })
      .finally(() => {
        if (!cancel.signal.aborted) setLoading(false);
      });

    return () => cancel.abort();
  }, [api, branches, selectedBranch, revision]);

  // Chỉ hẹn giờ làm mới tự động (30s) SAU KHI lần tải hiện tại đã hoàn tất
  useEffect(() => {
    if (!api || currentRole !== 'admin' || loading || addOpen || !!editing || !!profile) return;
    const timer = window.setTimeout(() => setRevision(n => n + 1), 30000);
    return () => window.clearTimeout(timer);
  }, [api, currentRole, loading, addOpen, editing, profile]);

  useEffect(() => {
    if (profile) permDialog.current?.showModal();
  }, [profile]);

  useEffect(() => {
    if (addOpen) addDialog.current?.showModal();
  }, [addOpen]);

  useEffect(() => {
    if (editing) editDialog.current?.showModal();
  }, [editing]);

  const branchNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of branches) map.set(b.id, b.name);
    return map;
  }, [branches]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return rows.filter(person => {
      if (roleFilter !== 'all' && person.role !== roleFilter && !(person.roles ?? []).includes(roleFilter)) {
        return false;
      }
      if (!q) return true;
      return `${person.name} ${person.email} #${person.id}`.toLocaleLowerCase().includes(q);
    });
  }, [rows, roleFilter, search]);

  async function openPermissions(person: Employee) {
    const targetBranch = selectedBranch !== 'all' ? selectedBranch : (person.branch_ids?.[0] || person._branchId || branches[0]?.id || '');
    if (!api || busy || !targetBranch) return;
    setBusy(true);
    setModalError('');
    setNotice('');
    try {
      const result = await api.request<{data: Profile}>(
        `admin/branches/${encodeURIComponent(targetBranch)}/staff/${person.id}/workspaces`,
      );
      setProfileBranchId(targetBranch);
      setDraft(result.data.enabled_workspaces);
      setProfile(result.data);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function savePermissions() {
    if (!api || !profile || !profileBranchId || busy) return;
    setBusy(true);
    setModalError('');
    try {
      await api.request(
        `admin/branches/${encodeURIComponent(profileBranchId)}/staff/${profile.id}/workspaces`,
        {method: 'PUT', body: {roles: draft, expected_roles: profile.enabled_workspaces}},
      );
      permDialog.current?.close();
      setProfile(null);
      setRevision(n => n + 1);
      setNotice(`Đã cập nhật quyền hỗ trợ cho ${profile.name}.`);
    } catch (e) {
      setModalError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  function openAddModal() {
    setNewName('');
    setNewEmail('');
    setNewPassword('12345678');
    setShowNewPassword(false);
    setNewRole('staff');
    setNewBranchId(selectedBranch !== 'all' ? selectedBranch : (branches[0]?.id || ''));
    setNewSupportRoles([]);
    setModalError('');
    setAddOpen(true);
  }

  async function handleCreateStaff(event: React.FormEvent) {
    event.preventDefault();
    if (!api || busy) return;
    const cleanName = newName.trim();
    const cleanEmail = newEmail.trim();
    if (cleanName.length < 2) {
      setModalError('Họ và tên phải có ít nhất 2 ký tự.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setModalError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    if (newPassword.length < 8) {
      setModalError('Mật khẩu ban đầu phải có tối thiểu 8 ký tự.');
      return;
    }
    if (!newBranchId) {
      setModalError('Vui lòng chọn chi nhánh phụ trách.');
      return;
    }

    setBusy(true);
    setModalError('');
    try {
      await api.request(`admin/branches/${encodeURIComponent(newBranchId)}/staff`, {
        method: 'POST',
        body: {
          name: cleanName,
          email: cleanEmail,
          password: newPassword,
          role: newRole,
          support_roles: newSupportRoles,
        },
      });
      addDialog.current?.close();
      setAddOpen(false);
      setRevision(n => n + 1);
      setNotice(`Đã tạo tài khoản ${cleanEmail} (${ROLE_LABELS[newRole]}) và đồng bộ phân quyền thành công!`);
    } catch (e) {
      setModalError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  function openEditModal(person: Employee) {
    setEditing(person);
    setEditName(person.name);
    setEditRole((['staff', 'kitchen', 'manager'].includes(person.role) ? person.role : 'staff') as 'staff' | 'kitchen' | 'manager');
    setEditBranchId(person.branch_ids?.[0] || person._branchId || branches[0]?.id || '');
    setEditStatus(person.status === 'locked' ? 'locked' : 'active');
    setModalError('');
  }

  async function handleUpdateStaff(event: React.FormEvent) {
    event.preventDefault();
    if (!api || !editing || busy) return;
    const cleanName = editName.trim();
    if (cleanName.length < 2) {
      setModalError('Họ và tên phải có ít nhất 2 ký tự.');
      return;
    }
    if (!editBranchId) {
      setModalError('Vui lòng chọn chi nhánh phụ trách.');
      return;
    }

    setBusy(true);
    setModalError('');
    try {
      await api.request(`admin/staff/${editing.id}`, {
        method: 'PATCH',
        body: {
          name: cleanName,
          role: editRole,
          status: editStatus,
          branch_ids: [editBranchId],
        },
      });
      editDialog.current?.close();
      setEditing(null);
      setRevision(n => n + 1);
      setNotice(`Đã cập nhật thông tin và phân quyền cho ${cleanName}.`);
    } catch (e) {
      setModalError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function toggleLockStaff(person: Employee) {
    if (!api || busy) return;
    const nextStatus = person.status === 'locked' ? 'active' : 'locked';
    const actionLabel = nextStatus === 'locked' ? 'khóa' : 'mở khóa';
    if (!window.confirm(`Bạn có chắc muốn ${actionLabel} tài khoản "${person.name}" (${person.email})?`)) {
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.request(`admin/staff/${person.id}`, {
        method: 'PATCH',
        body: {status: nextStatus},
      });
      setRevision(n => n + 1);
      setNotice(`Đã ${actionLabel} tài khoản ${person.name}.`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (currentRole !== 'admin') {
    return (
      <section className="card" style={{padding: 24}}>
        <p role="alert">Chỉ workspace Admin được quản lý tài khoản và phân quyền nhân sự.</p>
      </section>
    );
  }

  if (!api) {
    return (
      <section className="card" style={{padding: 24}}>
        <h2>Nhân sự & Phân quyền</h2>
        <p role="alert">{config.error}</p>
        <p>Cần cấu hình URL Laravel thật (`VITE_API_URL`). Danh sách mẫu trên trình duyệt không được dùng thay dữ liệu server.</p>
      </section>
    );
  }

  return (
    <section className="emp-page">
      {/* Header theo bố cục mẫu, giữ nguyên bảng màu DineFlow */}
      <header className="emp-header">
        <div className="emp-header-left">
          <span className="emp-kicker">
            <Users size={13} />
            HỆ THỐNG PHÂN QUYỀN &amp; NHÂN SỰ NỘI BỘ
          </span>
          <h2 className="emp-title">Quản Lý Nhân Viên</h2>
          <p className="emp-subtitle">
            Quản trị tài khoản, gán vai trò nghiệp vụ (Quản lý, Phục vụ, Bếp) và quyền hỗ trợ theo từng chi nhánh.
          </p>
        </div>

        <div className="emp-header-actions">
          <span className="emp-realtime-pill" title="Tự động đồng bộ dữ liệu từ Laravel sau mỗi 30 giây">
            <span className="emp-realtime-dot" />
            Realtime tự động (30s)
          </span>
          <button
            type="button"
            className="emp-btn-refresh"
            disabled={busy || loading}
            onClick={() => setRevision(n => n + 1)}
          >
            <RefreshCw size={15} className={loading ? 'emp-spin' : ''} />
            Làm mới
          </button>
          <button
            type="button"
            className="emp-btn-add"
            disabled={busy || branches.length === 0}
            onClick={openAddModal}
          >
            <Plus size={16} />
            Thêm Nhân Viên
          </button>
        </div>
      </header>

      {/* Thanh tìm kiếm & bộ lọc */}
      <div className="emp-filter-bar">
        <div className="emp-search-box">
          <Search size={16} className="emp-search-icon" />
          <input
            className="emp-search-input"
            aria-label="Tìm theo họ tên hoặc email đăng nhập"
            placeholder="Tìm theo họ tên, email đăng nhập hoặc ID..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <label className="emp-select-group" aria-label="Lọc theo chi nhánh">
          <Building2 size={15} />
          <select
            className="emp-select"
            value={selectedBranch}
            disabled={busy}
            onChange={e => setSelectedBranch(e.target.value)}
          >
            <option value="all">Tất cả chi nhánh</option>
            {branches.map(b => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </label>

        <label className="emp-select-group" aria-label="Lọc theo vai trò">
          <Filter size={15} />
          <select
            className="emp-select"
            value={roleFilter}
            disabled={busy}
            onChange={e => setRoleFilter(e.target.value)}
          >
            <option value="all">Tất cả vai trò</option>
            <option value="manager">Quản Lý Chi Nhánh</option>
            <option value="staff">Phục Vụ</option>
            <option value="kitchen">Bếp KDS</option>
          </select>
        </label>
      </div>

      {/* Thông báo lỗi / thành công */}
      {error && (
        <div className="emp-alert emp-alert-error" role="alert">
          <span>{error}</span>
          <button type="button" className="emp-dialog-close" onClick={() => setError('')} aria-label="Đóng thông báo">
            <X size={16} />
          </button>
        </div>
      )}
      {notice && (
        <div className="emp-alert emp-alert-success" role="status">
          <span>{notice}</span>
          <button type="button" className="emp-dialog-close" onClick={() => setNotice('')} aria-label="Đóng thông báo">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Bảng nhân sự */}
      <div className="emp-table-card">
        <div className="emp-table-scroll">
          <table className="emp-table">
            <thead>
              <tr>
                <th>Họ &amp; Tên</th>
                <th>Email Đăng Nhập</th>
                <th>Chi Nhánh Phụ Trách</th>
                <th>Vai Trò (Role)</th>
                <th>Trạng Thái</th>
                <th>Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="emp-empty-row">Đang tải danh sách nhân sự từ Laravel…</td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="emp-empty-row">
                    {error ? 'Không tải được dữ liệu nhân sự.' : 'Chưa có nhân sự phù hợp với bộ lọc hiện tại.'}
                  </td>
                </tr>
              ) : (
                filteredRows.map(person => {
                  const branchLabels = (person.branch_ids?.length ? person.branch_ids : person._branchId ? [person._branchId] : [])
                    .map(id => branchNameMap.get(id) || id)
                    .join(', ');
                  const extraWorkspaces = (person.branch_workspaces ?? []).filter(r => r !== person.role);
                  const roleClass =
                    person.role === 'manager'
                      ? 'emp-role-manager'
                      : person.role === 'kitchen'
                        ? 'emp-role-kitchen'
                        : 'emp-role-staff';
                  const isLocked = person.status === 'locked';

                  return (
                    <tr key={person.id}>
                      <td>
                        <div className="emp-name-cell">
                          <span className="emp-name">{person.name}</span>
                          <span className="emp-id">ID: #{person.id}</span>
                        </div>
                      </td>
                      <td>
                        <div className="emp-contact-cell">
                          <Mail size={14} />
                          <span>{person.email}</span>
                        </div>
                      </td>
                      <td className="emp-branch-cell">{branchLabels || '—'}</td>
                      <td>
                        <div className="emp-role-wrap">
                          <span className={`emp-role-badge ${roleClass}`}>
                            {ROLE_LABELS[person.role] ?? person.role}
                          </span>
                          {extraWorkspaces.map(extra => (
                            <span key={extra} className="emp-role-extra">
                              + {SUPPORT_LABELS[extra] ?? extra}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <span className={`emp-status-badge ${isLocked ? 'emp-status-locked' : 'emp-status-active'}`}>
                          {isLocked ? <Lock size={13} /> : <CheckCircle2 size={13} />}
                          {isLocked ? 'Đã khóa' : 'Hoạt động'}
                        </span>
                      </td>
                      <td>
                        <div className="emp-actions-cell">
                          <button
                            type="button"
                            className="emp-action-btn emp-action-btn-perm"
                            disabled={busy}
                            onClick={() => openPermissions(person)}
                            title="Cấp / thu hồi quyền hỗ trợ theo ca"
                          >
                            <ShieldCheck size={14} />
                            Phân quyền
                          </button>
                          <button
                            type="button"
                            className="emp-action-btn"
                            disabled={busy}
                            onClick={() => openEditModal(person)}
                            title="Sửa thông tin, vai trò chính hoặc chi nhánh"
                          >
                            <Pencil size={14} />
                            Sửa
                          </button>
                          <button
                            type="button"
                            className={`emp-action-btn emp-action-btn-icon ${isLocked ? 'emp-action-btn-unlock' : 'emp-action-btn-danger'}`}
                            disabled={busy}
                            onClick={() => toggleLockStaff(person)}
                            title={isLocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                            aria-label={isLocked ? `Mở khóa ${person.name}` : `Khóa ${person.name}`}
                          >
                            {isLocked ? <Unlock size={14} /> : <Lock size={14} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="emp-pagination">
          <span>
            Hiển thị <strong>{filteredRows.length}</strong> / {rows.length} nhân sự nội bộ
          </span>
          <span>Đồng bộ trực tiếp với Firebase Auth &amp; Laravel API</span>
        </div>
      </div>

      {/* Modal 1: Thêm Nhân Viên & Phân Quyền */}
      {addOpen && (
        <dialog
          ref={addDialog}
          className="emp-dialog"
          aria-labelledby="add-staff-title"
          onCancel={e => {
            if (busy) e.preventDefault();
            else setAddOpen(false);
          }}
        >
          <div className="emp-dialog-header">
            <h3 id="add-staff-title" className="emp-dialog-title">Thêm Nhân Viên &amp; Phân Quyền</h3>
            <button
              type="button"
              className="emp-dialog-close"
              disabled={busy}
              onClick={() => {addDialog.current?.close(); setAddOpen(false);}}
              aria-label="Đóng"
            >
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleCreateStaff}>
            <div className="emp-dialog-body">
              <label className="emp-field">
                <span className="emp-field-label">Họ và tên nhân viên *</span>
                <input
                  className="emp-field-input"
                  required
                  minLength={2}
                  maxLength={150}
                  placeholder="Ví dụ: Nguyễn Minh Tuấn"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                />
              </label>

              <label className="emp-field">
                <span className="emp-field-label">Email đăng nhập *</span>
                <input
                  className="emp-field-input"
                  type="email"
                  required
                  placeholder="nhanvien@dineflow.vn"
                  value={newEmail}
                  onChange={e => setNewEmail(e.target.value)}
                />
              </label>

              <label className="emp-field">
                <span className="emp-field-label">Mật khẩu ban đầu (tối thiểu 8 ký tự) *</span>
                <div className="emp-password-wrap">
                  <input
                    className="emp-field-input"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="emp-password-toggle"
                    onClick={() => setShowNewPassword(v => !v)}
                    aria-label={showNewPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <div className="emp-field-row">
                <label className="emp-field">
                  <span className="emp-field-label">Chi nhánh phụ trách *</span>
                  <select
                    className="emp-field-input"
                    value={newBranchId}
                    onChange={e => setNewBranchId(e.target.value)}
                  >
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </label>

                <label className="emp-field">
                  <span className="emp-field-label">Vai trò chính *</span>
                  <select
                    className="emp-field-input"
                    value={newRole}
                    onChange={e => setNewRole(e.target.value as 'staff' | 'kitchen' | 'manager')}
                  >
                    <option value="staff">Phục Vụ</option>
                    <option value="kitchen">Bếp KDS</option>
                    <option value="manager">Quản Lý Chi Nhánh</option>
                  </select>
                </label>
              </div>

              <div className="emp-field">
                <span className="emp-field-label">Thêm vai trò thứ 2, thứ 3 tại chi nhánh (tùy chọn)</span>
                <div className="emp-checkbox-box">
                  {ALL_ROLES.map(r => {
                    const isPrimary = newRole === r;
                    const checked = isPrimary || newSupportRoles.includes(r);
                    return (
                      <label key={r} className="emp-checkbox-item">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={busy || isPrimary}
                          onChange={e =>
                            setNewSupportRoles(prev =>
                              e.target.checked ? [...prev, r] : prev.filter(item => item !== r),
                            )
                          }
                        />
                        <span>
                          {SUPPORT_LABELS[r]}
                          {isPrimary ? ' (vai trò chính)' : ''}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {modalError && <div className="emp-alert emp-alert-error" role="alert">{modalError}</div>}
            </div>

            <div className="emp-dialog-footer">
              <button
                type="button"
                className="emp-btn-refresh"
                disabled={busy}
                onClick={() => {addDialog.current?.close(); setAddOpen(false);}}
              >
                Hủy
              </button>
              <button type="submit" className="emp-btn-add" disabled={busy}>
                <Plus size={16} />
                {busy ? 'Đang tạo tài khoản…' : 'Tạo tài khoản & phân quyền'}
              </button>
            </div>
          </form>
        </dialog>
      )}

      {/* Modal 2: Sửa thông tin & vai trò nhân viên */}
      {editing && (
        <dialog
          ref={editDialog}
          className="emp-dialog"
          aria-labelledby="edit-staff-title"
          onCancel={e => {
            if (busy) e.preventDefault();
            else setEditing(null);
          }}
        >
          <div className="emp-dialog-header">
            <h3 id="edit-staff-title" className="emp-dialog-title">Chỉnh Sửa Nhân Viên</h3>
            <button
              type="button"
              className="emp-dialog-close"
              disabled={busy}
              onClick={() => {editDialog.current?.close(); setEditing(null);}}
              aria-label="Đóng"
            >
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleUpdateStaff}>
            <div className="emp-dialog-body">
              <div className="emp-field">
                <span className="emp-field-label">Email tài khoản</span>
                <input className="emp-field-input" value={editing.email} disabled />
              </div>

              <label className="emp-field">
                <span className="emp-field-label">Họ và tên *</span>
                <input
                  className="emp-field-input"
                  required
                  minLength={2}
                  maxLength={150}
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                />
              </label>

              <div className="emp-field-row">
                <label className="emp-field">
                  <span className="emp-field-label">Chi nhánh phụ trách *</span>
                  <select
                    className="emp-field-input"
                    value={editBranchId}
                    onChange={e => setEditBranchId(e.target.value)}
                  >
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </label>

                <label className="emp-field">
                  <span className="emp-field-label">Vai trò chính *</span>
                  <select
                    className="emp-field-input"
                    value={editRole}
                    onChange={e => setEditRole(e.target.value as 'staff' | 'kitchen' | 'manager')}
                  >
                    <option value="staff">Phục Vụ</option>
                    <option value="kitchen">Bếp KDS</option>
                    <option value="manager">Quản Lý Chi Nhánh</option>
                  </select>
                </label>
              </div>

              <label className="emp-field">
                <span className="emp-field-label">Trạng thái tài khoản</span>
                <select
                  className="emp-field-input"
                  value={editStatus}
                  onChange={e => setEditStatus(e.target.value as 'active' | 'locked')}
                >
                  <option value="active">Hoạt động (Cho phép đăng nhập)</option>
                  <option value="locked">Đã khóa (Tạm ngưng truy cập)</option>
                </select>
              </label>

              {modalError && <div className="emp-alert emp-alert-error" role="alert">{modalError}</div>}
            </div>

            <div className="emp-dialog-footer">
              <button
                type="button"
                className="emp-btn-refresh"
                disabled={busy}
                onClick={() => {editDialog.current?.close(); setEditing(null);}}
              >
                Hủy
              </button>
              <button type="submit" className="emp-btn-add" disabled={busy}>
                {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </dialog>
      )}

      {/* Modal 3: Phân quyền hỗ trợ theo ca */}
      {profile && (
        <dialog
          ref={permDialog}
          className="emp-dialog"
          aria-labelledby="permissions-title"
          onCancel={e => {
            if (busy) e.preventDefault();
            else setProfile(null);
          }}
        >
          <div className="emp-dialog-header">
            <h3 id="permissions-title" className="emp-dialog-title">Phân Quyền &amp; Vai Trò Bổ Sung — {profile.name}</h3>
            <button
              type="button"
              className="emp-dialog-close"
              disabled={busy}
              onClick={() => {permDialog.current?.close(); setProfile(null);}}
              aria-label="Đóng"
            >
              <X size={18} />
            </button>
          </div>
          <div className="emp-dialog-body">
            <p className="emp-subtitle">
              Chi nhánh áp dụng: <strong>{branchNameMap.get(profileBranchId) || profileBranchId}</strong>.
              Bạn có thể tích thêm vai trò thứ 2, thứ 3 cho nhân sự này mà không làm thay đổi vai trò chính.
            </p>
            <div className="emp-checkbox-box">
              {ALL_ROLES.map(role => (
                <label key={role} className="emp-checkbox-item">
                  <input
                    type="checkbox"
                    checked={draft.includes(role)}
                    disabled={busy || (profile.role === role && profile.enabled_workspaces.includes(role))}
                    onChange={e =>
                      setDraft(previous => (e.target.checked ? [...previous, role] : previous.filter(r => r !== role)))
                    }
                  />
                  <span>
                    {SUPPORT_LABELS[role]}
                    {profile.role === role ? ' (vai trò chính)' : ''}
                  </span>
                </label>
              ))}
            </div>
            {modalError && <div className="emp-alert emp-alert-error" role="alert">{modalError}</div>}
          </div>
          <div className="emp-dialog-footer">
            <button
              type="button"
              className="emp-btn-refresh"
              disabled={busy}
              onClick={() => {permDialog.current?.close(); setProfile(null);}}
            >
              Hủy
            </button>
            <button
              type="button"
              className="emp-btn-add"
              disabled={busy || [...draft].sort().join() === [...profile.enabled_workspaces].sort().join()}
              onClick={savePermissions}
            >
              {busy ? 'Đang lưu…' : 'Lưu phân quyền'}
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
