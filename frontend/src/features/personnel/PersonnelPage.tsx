import { useState } from 'react';
import { Plus, RefreshCw, ShieldCheck, Search } from 'lucide-react';
import { useAction, useResource, type Page, type Row } from '../shared/apiHooks';
import { Badge, dateTime, Heading, Modal, Pagination, Status } from '../shared/ui';
const roleNames: Record<string, string> = {
  staff: 'Phục vụ',
  kitchen: 'Bếp',
  admin: 'Admin',
  manager: 'Quản lý (legacy)',
};
export function PersonnelPage({ branches }: { branches: Row[] }) {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Row | null>(null);
  const [creating, setCreating] = useState(false);
  const people = useResource<Page>('admin/personnel', {
    query: { page, ...(query ? { search: query } : {}) },
  });
  return (
    <>
      <Heading
        title="Nhân sự và phân quyền"
        description="Vai trò có hiệu lực và quyền được cấp được quản lý tại Laravel"
      >
        <button onClick={people.refresh}>
          <RefreshCw size={16} />
          Tải lại
        </button>
        <button className="df-primary" onClick={() => setCreating(true)}>
          <Plus size={16} />
          Gán nhân sự qua UID
        </button>
      </Heading>
      <form
        className="df-search"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(search.trim());
          setPage(1);
        }}
      >
        <Search size={18} />
        <input
          aria-label="Tìm nhân viên theo tên hoặc email"
          maxLength={100}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tên hoặc email nhân viên"
        />
        <button>Tìm</button>
      </form>
      <Status
        loading={people.loading}
        error={people.error}
        empty={people.data?.data.length === 0}
        retry={people.refresh}
      />
      <div className="df-personnel-list">
        {people.data?.data.map((person) => (
          <article className="df-panel df-list-row" key={person.id}>
            <div className="df-avatar">{person.name.slice(0, 1).toUpperCase()}</div>
            <div>
              <h2>{person.name}</h2>
              <p>{person.email}</p>
              <div className="df-actions">
                {person.effective_roles.length ? (
                  person.effective_roles.map((role: string) => (
                    <span className="df-badge" key={role}>
                      {roleNames[role]}
                    </span>
                  ))
                ) : (
                  <span>Chưa có quyền nội bộ hiệu lực</span>
                )}
              </div>
            </div>
            <Badge status={person.status} />
            <button onClick={() => setSelected(person)}>
              <ShieldCheck size={17} />
              Quyền và lịch sử
            </button>
          </article>
        ))}
      </div>
      {people.data && (
        <Pagination page={page} last={people.data.meta.last_page} onChange={setPage} />
      )}
      {selected && (
        <AccessEditor
          id={selected.id}
          name={selected.name}
          branches={branches}
          onClose={() => {
            setSelected(null);
            people.refresh();
          }}
        />
      )}
      {creating && (
        <CreateEmployee
          branches={branches}
          onClose={() => {
            setCreating(false);
            people.refresh();
          }}
        />
      )}
    </>
  );
}
function AccessEditor({
  id,
  name,
  branches,
  onClose,
}: {
  id: number;
  name: string;
  branches: Row[];
  onClose: () => void;
}) {
  const profile = useResource<{ data: Row }>(`admin/personnel/${id}/access`);
  const action = useAction();
  const [tab, setTab] = useState('access');
  const [page, setPage] = useState(1);
  const audit = useResource<Page>(tab === 'audit' ? `admin/personnel/${id}/audit` : null, {
    query: { page },
  });
  return (
    <Modal title={`Quyền • ${name}`} busy={action.busy} onClose={onClose}>
      <div className="df-category-strip">
        <button
          disabled={action.busy}
          aria-pressed={tab === 'access'}
          onClick={() => setTab('access')}
        >
          Vai trò và thời hạn
        </button>
        <button
          disabled={action.busy}
          aria-pressed={tab === 'audit'}
          onClick={() => setTab('audit')}
        >
          Nhật ký thay đổi
        </button>
      </div>
      {tab === 'access' ? (
        <>
          <Status loading={profile.loading} error={profile.error} retry={profile.refresh} />
          {profile.data && (
            <AccessForm
              key={profile.data.data.version}
              action={action}
              person={profile.data.data}
              branches={branches}
              onSaved={profile.refresh}
              onReload={() => {
                if (confirm('Tải lại sẽ bỏ các thay đổi chưa lưu. Tiếp tục?')) profile.refresh();
              }}
            />
          )}
        </>
      ) : (
        <>
          <Status
            loading={audit.loading}
            error={audit.error}
            empty={audit.data?.data.length === 0}
            retry={audit.refresh}
          />
          {audit.data?.data.map((entry) => (
            <article className="df-audit-entry" key={entry.id}>
              <strong>{entry.actor_name}</strong>
              <p>
                {entry.event} • {dateTime(entry.created_at)}
              </p>
              <details>
                <summary>Quyền trước và sau</summary>
                <pre>
                  {JSON.stringify(
                    typeof entry.changes === 'string' ? JSON.parse(entry.changes) : entry.changes,
                    null,
                    2,
                  )}
                </pre>
              </details>
            </article>
          ))}
          {audit.data && (
            <Pagination page={page} last={audit.data.meta.last_page} onChange={setPage} />
          )}
        </>
      )}
    </Modal>
  );
}
function localInput(value: string | null) {
  if (!value) return '';
  const parsed = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  return new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function AccessForm({
  person,
  branches,
  onSaved,
  onReload,
  action,
}: {
  action: ReturnType<typeof useAction>;
  person: Row;
  branches: Row[];
  onSaved: () => void;
  onReload: () => void;
}) {
  const [status, setStatus] = useState(person.status);
  const [grants, setGrants] = useState<Row[]>(() =>
    person.grants.map((g: Row) => ({
      ...g,
      mode: g.starts_at || g.expires_at ? 'custom' : 'permanent',
      starts_at: localInput(g.starts_at),
      expires_at: localInput(g.expires_at),
    })),
  );
  const change = (index: number, key: string, value: unknown) =>
    setGrants((rows) => rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  return (
    <form
      className="df-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (
          !confirm(
            `Lưu quyền và trạng thái tài khoản ${person.name}? Các phiên đang mở sẽ được cập nhật.`,
          )
        )
          return;
        void action.run(
          (api) =>
            api.request(`admin/personnel/${person.id}/access`, {
              method: 'PUT',
              body: {
                version: person.version,
                status,
                grants: grants.map((g) => ({
                  role: g.role,
                  branch_ids: g.role === 'admin' ? [] : g.branch_ids,
                  mode: g.mode,
                  starts_at:
                    g.mode === 'custom' && g.starts_at ? new Date(g.starts_at).toISOString() : null,
                  expires_at:
                    g.mode === 'custom' && g.expires_at
                      ? new Date(g.expires_at).toISOString()
                      : null,
                })),
              },
            }),
          onSaved,
        );
      }}
    >
      <p>
        Chỉ các vai trò đang hiệu lực mới mở được workspace. Admin không tự có quyền Bếp hoặc Phục
        vụ. Hệ thống không cho khóa, thu hồi hoặc đặt thời hạn cho Admin thường trực cuối cùng.
      </p>
      <label>
        Trạng thái tài khoản
        <select value={status} disabled={action.busy} onChange={(e) => setStatus(e.target.value)}>
          <option value="active">Hoạt động</option>
          <option value="locked">Khóa tài khoản</option>
        </select>
      </label>
      {[
        'staff',
        'kitchen',
        'admin',
        ...(person.grants.some((g: Row) => g.role === 'manager') ? ['manager'] : []),
      ].map((role) => (
        <fieldset key={role}>
          <legend>
            <label className="df-check">
              <input
                type="checkbox"
                checked={grants.some((g) => g.role === role)}
                disabled={action.busy}
                onChange={(e) =>
                  setGrants((rows) =>
                    e.target.checked
                      ? [
                          ...rows,
                          {
                            role,
                            mode: 'permanent',
                            branch_ids: role === 'admin' ? [] : branches[0] ? [branches[0].id] : [],
                            starts_at: '',
                            expires_at: '',
                          },
                        ]
                      : rows.filter((g) => g.role !== role),
                  )
                }
              />
              {roleNames[role]}
            </label>
          </legend>
          {grants.map((grant, index) =>
            grant.role !== role ? null : (
              <div className="df-grant-fields" key={index}>
                {role !== 'admin' && (
                  <fieldset>
                    <legend>Chi nhánh được thao tác</legend>
                    {branches.map((branch) => (
                      <label className="df-check" key={branch.id}>
                        <input
                          type="checkbox"
                          disabled={action.busy}
                          checked={grant.branch_ids.includes(branch.id)}
                          onChange={(e) =>
                            change(
                              index,
                              'branch_ids',
                              e.target.checked
                                ? [...grant.branch_ids, branch.id]
                                : grant.branch_ids.filter((id: string) => id !== branch.id),
                            )
                          }
                        />
                        {branch.name}
                      </label>
                    ))}
                  </fieldset>
                )}
                <label>
                  Thời hạn
                  <select
                    value={grant.mode}
                    disabled={action.busy}
                    onChange={(e) => change(index, 'mode', e.target.value)}
                  >
                    <option value="permanent">Lâu dài</option>
                    <option value="today">Trong ngày (giờ Việt Nam)</option>
                    <option value="custom">Khoảng thời gian tùy chỉnh</option>
                  </select>
                </label>
                {grant.mode === 'custom' && (
                  <>
                    <label>
                      Bắt đầu (giờ thiết bị)
                      <input
                        required
                        type="datetime-local"
                        value={grant.starts_at}
                        disabled={action.busy}
                        onChange={(e) => change(index, 'starts_at', e.target.value)}
                      />
                    </label>
                    <label>
                      Kết thúc (giờ thiết bị)
                      <input
                        required
                        type="datetime-local"
                        value={grant.expires_at}
                        disabled={action.busy}
                        onChange={(e) => change(index, 'expires_at', e.target.value)}
                      />
                    </label>
                  </>
                )}
                {grant.assigned_at && <small>Được cấp: {dateTime(grant.assigned_at)}</small>}
              </div>
            ),
          )}
        </fieldset>
      ))}
      {!grants.length && (
        <p role="status">Tài khoản sẽ không còn truy cập khu vực nhân viên sau khi lưu.</p>
      )}
      {action.error && (
        <p role="alert" className="df-error">
          {action.error}
        </p>
      )}
      <div className="df-actions">
        <button type="button" disabled={action.busy} onClick={onReload}>
          Tải lại quyền
        </button>
        <button className="df-primary" disabled={action.busy}>
          {action.busy ? 'Đang lưu…' : 'Lưu phân quyền'}
        </button>
      </div>
    </form>
  );
}
function CreateEmployee({ branches, onClose }: { branches: Row[]; onClose: () => void }) {
  const [uid, setUid] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('staff');
  const [branch, setBranch] = useState(branches[0]?.id ?? '');
  const action = useAction();
  return (
    <Modal title="Gán nhân sự theo Firebase UID" busy={action.busy} onClose={onClose}>
      <p>
        Tài khoản phải tồn tại trong Firebase, được xác minh email và chưa có hồ sơ Laravel. Tài
        khoản đã có trong danh sách được chỉnh bằng mục Quyền và lịch sử.
      </p>
      <form
        className="df-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await action.run((api) =>
            api.request(`admin/branches/${encodeURIComponent(branch)}/staff`, {
              method: 'POST',
              body: { firebase_uid: uid.trim(), name: name.trim(), role },
            }),
          );
          if (ok) onClose();
        }}
      >
        <label>
          Firebase UID
          <input required maxLength={128} value={uid} onChange={(e) => setUid(e.target.value)} />
        </label>
        <label>
          Họ tên
          <input required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Vai trò ban đầu
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="staff">Phục vụ</option>
            <option value="kitchen">Bếp</option>
          </select>
        </label>
        <label>
          Chi nhánh
          <select required value={branch} onChange={(e) => setBranch(e.target.value)}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        {action.error && <p role="alert">{action.error}</p>}
        <button className="df-primary" disabled={action.busy || !branch}>
          Gán nhân sự
        </button>
      </form>
    </Modal>
  );
}
