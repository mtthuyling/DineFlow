import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useAction, useResource, type Page, type Row } from '../shared/apiHooks';
import { Heading, Modal, money, Pagination, Status } from '../shared/ui';

type Field = {
  key: string;
  label: string;
  kind?: 'number' | 'checkbox' | 'textarea' | 'select' | 'url';
  required?: boolean;
  choices?: Record<string, string>;
};
const schemas: Record<string, Field[]> = {
  branches: [
    { key: 'name', label: 'Tên chi nhánh', required: true },
    { key: 'address', label: 'Địa chỉ', required: true },
    { key: 'phone', label: 'Điện thoại', required: true },
    { key: 'open_hours', label: 'Giờ mở cửa', required: true },
    {
      key: 'status',
      label: 'Trạng thái',
      kind: 'select',
      choices: { open: 'Mở cửa', closed: 'Đóng cửa', maintenance: 'Bảo trì' },
    },
  ],
  categories: [
    { key: 'name', label: 'Tên danh mục', required: true },
    { key: 'display_order', label: 'Thứ tự', kind: 'number' },
    { key: 'active', label: 'Đang sử dụng', kind: 'checkbox' },
  ],
  'menu-items': [
    { key: 'name', label: 'Tên món', required: true },
    { key: 'category_id', label: 'Danh mục', kind: 'select', required: true },
    { key: 'price', label: 'Giá (VND)', kind: 'number', required: true },
    { key: 'description', label: 'Mô tả', kind: 'textarea' },
    { key: 'image', label: 'URL ảnh', kind: 'url' },
    { key: 'is_available', label: 'Đang bán toàn hệ thống', kind: 'checkbox' },
    { key: 'is_best_seller', label: 'Món được yêu thích', kind: 'checkbox' },
    { key: 'is_new', label: 'Món mới', kind: 'checkbox' },
  ],
};
export function CatalogAdmin({
  resource,
  branch,
}: {
  resource: 'branches' | 'categories' | 'menu-items';
  branch: string;
}) {
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | null>(null);
  const [detail, setDetail] = useState<Row | null>(null);
  const result = useResource<Page>(`admin/${resource}`, { query: { page } });
  const categories = useResource<Page>(resource === 'menu-items' ? 'admin/categories' : null, {
    allPages: true,
  });
  const fields = schemas[resource].map((field) =>
    field.key === 'category_id'
      ? {
          ...field,
          choices: Object.fromEntries((categories.data?.data ?? []).map((c) => [c.id, c.name])),
        }
      : field,
  );
  const title = {
    branches: 'Chi nhánh',
    categories: 'Danh mục món',
    'menu-items': 'Thực đơn nhà hàng',
  }[resource];
  return (
    <>
      <Heading title={title} description="Thay đổi được lưu vào Laravel, không phải dữ liệu mẫu">
        <button
          className="df-primary"
          disabled={resource === 'menu-items' && !categories.data}
          onClick={() =>
            setEditing({ active: true, is_available: true, status: 'open', display_order: 0 })
          }
        >
          Thêm mới
        </button>
      </Heading>
      {resource === 'menu-items' && <Status error={categories.error} retry={categories.refresh} />}
      <Status
        loading={result.loading}
        error={result.error}
        empty={result.data?.data.length === 0}
        retry={result.refresh}
      />
      <div className="df-record-grid">
        {result.data?.data.map((row) => (
          <article className="df-panel" key={row.id}>
            <h2>{row.name}</h2>
            {row.price != null && <p>{money(Number(row.price))}</p>}
            {row.address && <p>{row.address}</p>}
            <div className="df-actions">
              <button onClick={() => setEditing(row)}>Chỉnh sửa</button>
              {resource === 'menu-items' && (
                <button onClick={() => setDetail(row)}>Tùy chọn / giá chi nhánh</button>
              )}
            </div>
          </article>
        ))}
      </div>
      {result.data && (
        <Pagination page={page} last={result.data.meta.last_page} onChange={setPage} />
      )}
      {editing && (
        <EditRecord
          title={editing.id ? 'Chỉnh sửa' : 'Thêm mới'}
          path={`admin/${resource}${editing.id ? '/' + encodeURIComponent(editing.id) : ''}`}
          method={editing.id ? 'PATCH' : 'POST'}
          initial={editing}
          fields={fields}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            result.refresh();
            window.dispatchEvent(new Event('dineflow:branches-updated'));
          }}
        />
      )}
      {detail && <MenuOptions item={detail} branch={branch} onClose={() => setDetail(null)} />}
    </>
  );
}
export function EditRecord({
  title,
  path,
  method,
  initial,
  fields,
  onClose,
  onSaved,
}: {
  title: string;
  path: string;
  method: 'POST' | 'PATCH' | 'PUT';
  initial: Row;
  fields: Field[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { api } = useAuth();
  const [draft, setDraft] = useState<Row>(() => ({
    ...initial,
    ...(initial.image && api ? { image: new URL(initial.image, api.base + '/').href } : {}),
  }));
  const action = useAction();
  return (
    <Modal title={title} busy={action.busy} onClose={onClose}>
      <form
        className="df-form"
        onSubmit={(e) => {
          e.preventDefault();
          const body: Row = {};
          for (const field of fields) {
            if (draft[field.key] !== undefined)
              body[field.key] =
                field.kind === 'number'
                  ? Number(draft[field.key])
                  : field.kind === 'checkbox'
                    ? !!draft[field.key]
                    : field.kind === 'url' && !draft[field.key]
                      ? null
                      : draft[field.key];
          }
          void action.run((api) => api.request(path, { method, body }), onSaved);
        }}
      >
        {fields.map((field) => (
          <label key={field.key}>
            {field.label}
            {field.kind === 'checkbox' ? (
              <input
                type="checkbox"
                checked={!!draft[field.key]}
                disabled={action.busy}
                onChange={(e) => setDraft({ ...draft, [field.key]: e.target.checked })}
              />
            ) : field.kind === 'textarea' ? (
              <textarea
                aria-label={field.label}
                maxLength={5000}
                value={draft[field.key] ?? ''}
                disabled={action.busy}
                onChange={(e) => setDraft({ ...draft, [field.key]: e.target.value })}
              />
            ) : field.kind === 'select' ? (
              <select
                aria-label={field.label}
                required={field.required}
                disabled={action.busy}
                value={draft[field.key] ?? ''}
                onChange={(e) => setDraft({ ...draft, [field.key]: e.target.value })}
              >
                <option value="">Chọn…</option>
                {Object.entries(field.choices ?? {}).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                aria-label={field.label}
                type={field.kind === 'number' ? 'number' : field.kind === 'url' ? 'url' : 'text'}
                required={field.required}
                min={0}
                max={100000000}
                maxLength={field.kind === 'url' ? 500 : 150}
                disabled={action.busy}
                value={draft[field.key] ?? ''}
                onChange={(e) => setDraft({ ...draft, [field.key]: e.target.value })}
              />
            )}
          </label>
        ))}
        {action.error && (
          <p role="alert" className="df-error">
            {action.error}
          </p>
        )}
        <button className="df-primary" disabled={action.busy}>
          {action.busy ? 'Đang lưu…' : 'Lưu thay đổi'}
        </button>
      </form>
    </Modal>
  );
}
function MenuOptions({
  item,
  branch,
  onClose,
}: {
  item: Row;
  branch: string;
  onClose: () => void;
}) {
  const result = useResource<{ data: Row }>(`admin/menu-items/${encodeURIComponent(item.id)}`);
  const [type, setType] = useState('sizes');
  const [editing, setEditing] = useState<Row | null>(null);
  return (
    <Modal title={`Tùy chọn • ${item.name}`} onClose={onClose}>
      <Status loading={result.loading} error={result.error} retry={result.refresh} />
      <BranchPrice item={item} branch={branch} />
      <div className="df-category-strip">
        {[
          ['sizes', 'Kích cỡ'],
          ['toppings', 'Topping'],
          ['ingredients', 'Nguyên liệu'],
        ].map(([value, label]) => (
          <button aria-pressed={type === value} key={value} onClick={() => setType(value)}>
            {label}
          </button>
        ))}
      </div>
      <button onClick={() => setEditing({ name: '', price: 0, sort_order: 0, active: true })}>
        Thêm tùy chọn
      </button>
      {result.data?.data[type]?.map((option: Row) => (
        <div className="df-list-row" key={option.id}>
          <span>
            {option.name} {option.price != null ? money(Number(option.price)) : ''}{' '}
            {!option.active ? '(ngừng sử dụng)' : ''}
          </span>
          <button onClick={() => setEditing(option)}>Sửa</button>
        </div>
      ))}
      {editing && (
        <EditRecord
          title="Tùy chọn món"
          path={`admin/menu-items/${encodeURIComponent(item.id)}/options/${type}${editing.id ? '/' + editing.id : ''}`}
          method={editing.id ? 'PATCH' : 'POST'}
          initial={editing}
          fields={[
            { key: 'name', label: 'Tên', required: true },
            ...(type === 'ingredients'
              ? []
              : [{ key: 'price', label: 'Giá thêm', kind: 'number' as const, required: true }]),
            { key: 'sort_order', label: 'Thứ tự', kind: 'number' },
            { key: 'active', label: 'Đang sử dụng', kind: 'checkbox' },
          ]}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            result.refresh();
          }}
        />
      )}
    </Modal>
  );
}
function BranchPrice({ item, branch }: { item: Row; branch: string }) {
  const [editing, setEditing] = useState(false);
  const result = useResource<Page>(
    branch ? `admin/branches/${encodeURIComponent(branch)}/menu-items` : null,
    { allPages: true },
  );
  const assignment = result.data?.data.find((row) => row.menu_item_id === item.id);
  return (
    <section className="df-panel">
      <h3>Phân phối tại chi nhánh đang chọn</h3>
      <Status loading={result.loading} error={result.error} retry={result.refresh} />
      {assignment ? (
        <p>
          {assignment.is_available ? 'Đang bán' : 'Tạm hết'} •{' '}
          {assignment.price == null ? 'Dùng giá toàn hệ thống' : money(Number(assignment.price))}
        </p>
      ) : (
        result.data && <p>Món chưa được gán vào chi nhánh này.</p>
      )}
      <button disabled={!branch || !result.data} onClick={() => setEditing(true)}>
        Đặt tình trạng và giá chi nhánh
      </button>
      {editing && (
        <BranchPriceForm
          branch={branch}
          item={item}
          assignment={assignment}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            result.refresh();
          }}
        />
      )}
    </section>
  );
}
function BranchPriceForm({
  branch,
  item,
  assignment,
  onClose,
  onSaved,
}: {
  branch: string;
  item: Row;
  assignment?: Row;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [available, setAvailable] = useState(!!assignment?.is_available);
  const [price, setPrice] = useState(assignment?.price == null ? '' : String(assignment.price));
  const action = useAction();
  return (
    <Modal title="Giá và tình trạng theo chi nhánh" busy={action.busy} onClose={onClose}>
      <form
        className="df-form"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(
            (api) =>
              api.request(
                `admin/branches/${encodeURIComponent(branch)}/menu-items/${encodeURIComponent(item.id)}`,
                {
                  method: 'PUT',
                  body: { is_available: available, price: price === '' ? null : Number(price) },
                },
              ),
            onSaved,
          );
        }}
      >
        <p>{item.name}. Để trống giá để dùng giá toàn hệ thống.</p>
        <label className="df-check">
          <input
            type="checkbox"
            checked={available}
            onChange={(e) => setAvailable(e.target.checked)}
          />
          Mở bán tại chi nhánh
        </label>
        <label>
          Giá riêng (VND)
          <input
            type="number"
            min={0}
            max={100000000}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
        {action.error && <p role="alert">{action.error}</p>}
        <button className="df-primary" disabled={action.busy}>
          Lưu phân phối
        </button>
      </form>
    </Modal>
  );
}
export function RestaurantSettings() {
  const result = useResource<{ data: Row }>('restaurant', { public: true });
  const [editing, setEditing] = useState(false);
  return (
    <section className="df-panel">
      <h2>Thông tin nhà hàng</h2>
      <Status loading={result.loading} error={result.error} retry={result.refresh} />
      {result.data && (
        <>
          <p>{result.data.data.name}</p>
          <button onClick={() => setEditing(true)}>Chỉnh sửa</button>
          {editing && (
            <EditRecord
              title="Thông tin nhà hàng"
              path="admin/restaurant"
              method="PUT"
              initial={result.data.data}
              fields={[
                { key: 'name', label: 'Tên nhà hàng', required: true },
                { key: 'logo_url', label: 'Logo HTTPS', kind: 'url' },
              ]}
              onClose={() => setEditing(false)}
              onSaved={() => {
                setEditing(false);
                result.refresh();
              }}
            />
          )}
        </>
      )}
    </section>
  );
}
