import { useRef, useState } from 'react';
import { Search, Plus, ShoppingBag, Utensils } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../lib/apiClient';
import { addCartLine, type CartLine } from '../../lib/cartLines';
import { useTableSession } from './TableSession';
import { useAction, useResource, type Page, type Row } from '../shared/apiHooks';
import { Heading, Modal, money, Pagination, Status } from '../shared/ui';

export function MenuPanel({ branch, onOrders }: { branch: string; onOrders: () => void }) {
  const { api, currentUser, openLogin } = useAuth();
  const table = useTableSession();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<string | null>(null);
  const [cart, setCart] = useState(false);
  const attempt = table.attempt;
  const quote = attempt?.quote;
  const submitting = useRef(false);
  const action = useAction();
  const menu = useResource<Page>(branch ? 'menu-items' : null, {
    public: true,
    query: {
      branch_id: branch,
      page,
      ...(query ? { search: query } : {}),
      ...(category ? { category_id: category } : {}),
    },
    poll: 20000,
  });
  const categories = useResource<Page>(branch ? 'menu-categories' : null, {
    public: true,
    query: { branch_id: branch, per_page: 100 },
  });
  const payload = () => ({
    branch_id: table.locator?.branch ?? branch,
    items: table.draft.map(
      ({ menu_item_id, quantity, size_id, topping_ids, removed_ingredient_ids, note }) => ({
        menu_item_id,
        quantity,
        size_id,
        topping_ids,
        removed_ingredient_ids,
        note,
      }),
    ),
  });
  const requestQuote = () =>
    action.run(async (client) => {
      if (!table.participant?.code)
        throw new Error('Cần vào bàn và được phục vụ duyệt trước khi đặt món.');
      const body = payload();
      const result = await client.request<{ data: Row }>('order-quotes', {
        method: 'POST',
        identityOnly: true,
        participant: table.participant.code,
        body,
      });
      const key = crypto.randomUUID().replaceAll('-', '');
      table.setAttempt({
        key,
        body: { ...body, quote_version: result.data.quote_version },
        quote: result.data,
        sent: false,
      });
    });
  const place = async () => {
    if (!api || !attempt || submitting.current || !table.participant?.code) return;
    submitting.current = true;
    table.setAttempt({ ...attempt, sent: true });
    const ok = await action.run(async (client) => {
      try {
        return await client.request('orders', {
          method: 'POST',
          identityOnly: true,
          participant: table.participant!.code,
          idempotencyKey: attempt.key,
          body: attempt.body,
        });
      } catch (error) {
        if (error instanceof ApiError && error.status === 422)
          table.setAttempt({ ...attempt, sent: false });
        throw error;
      }
    });
    submitting.current = false;
    if (ok) {
      table.clear();
      setCart(false);
      onOrders();
    }
  };
  return (
    <>
      <Heading title="Thực đơn" description="Chọn món, tùy chỉnh theo ý bạn">
        <button className="df-primary" onClick={() => setCart(true)}>
          <ShoppingBag size={17} />
          Giỏ món ({table.draft.reduce((sum, row) => sum + row.quantity, 0)})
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
        <Search size={19} />
        <input
          aria-label="Tìm món"
          placeholder="Bạn muốn ăn gì hôm nay?"
          value={search}
          maxLength={100}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button>Tìm</button>
      </form>
      <div className="df-category-strip" role="group" aria-label="Danh mục món">
        <button
          aria-pressed={!category}
          onClick={() => {
            setCategory('');
            setPage(1);
          }}
        >
          Tất cả
        </button>
        {categories.data?.data.map((c) => (
          <button
            aria-pressed={category === c.id}
            key={c.id}
            onClick={() => {
              setCategory(c.id);
              setPage(1);
            }}
          >
            {c.name}
          </button>
        ))}
      </div>
      <Status
        loading={menu.loading}
        error={menu.error}
        empty={menu.data?.data.length === 0}
        retry={menu.refresh}
      />
      <div className="df-menu-grid">
        {menu.data?.data.map((item) => (
          <article className="df-dish" key={item.id}>
            <button
              className="df-dish-visual"
              aria-label={`Xem ${item.name}`}
              onClick={() => setDetail(item.id)}
            >
              <MealImage
                key={item.image}
                src={item.image ? new URL(item.image, api?.base + '/').toString() : undefined}
                name={item.name}
              />
              {item.is_best_seller && <span className="df-dish-tag">Được yêu thích</span>}
            </button>
            <div className="df-dish-content">
              <h2>{item.name}</h2>
              <p>{item.description}</p>
              <div>
                <strong>{money(item.price)}</strong>
                <button aria-label={`Thêm ${item.name}`} onClick={() => setDetail(item.id)}>
                  <Plus size={19} />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {menu.data && <Pagination page={page} last={menu.data.meta.last_page} onChange={setPage} />}
      {detail && (
        <DishDetail
          id={detail}
          branch={branch}
          onClose={() => setDetail(null)}
          onAdd={(row) => {
            try {
              if (attempt?.sent)
                throw new Error('Hoàn tất kiểm tra đơn đang gửi trước khi thêm món.');
              const lines = addCartLine(table.draft as CartLine[], row as CartLine);
              table.setAttempt(null);
              table.setDraft(lines);
              setDetail(null);
              window.dispatchEvent(
                new CustomEvent('dineflow:toast', { detail: 'Đã thêm món vào giỏ.' }),
              );
            } catch (error) {
              window.dispatchEvent(
                new CustomEvent('dineflow:toast', {
                  detail: error instanceof Error ? error.message : 'Không thể thêm món.',
                }),
              );
            }
          }}
        />
      )}
      {cart && (
        <Modal title="Giỏ món của bàn" busy={action.busy} onClose={() => setCart(false)}>
          {!quote ? (
            <>
              <Status empty={table.draft.length === 0} />
              {table.draft.map((line, index) => (
                <div className="df-cart-line" key={index}>
                  <div>
                    <strong>{line.name}</strong>
                    <p>{line.note}</p>
                  </div>
                  <label>
                    Số lượng
                    <input
                      aria-label={`Số lượng ${line.name}`}
                      type="number"
                      min={1}
                      max={20}
                      value={line.quantity}
                      onChange={(e) =>
                        table.setDraft(
                          table.draft.map((row, i) =>
                            i === index
                              ? {
                                  ...row,
                                  quantity: Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                                }
                              : row,
                          ),
                        )
                      }
                    />
                  </label>
                  <button onClick={() => table.setDraft(table.draft.filter((_, i) => i !== index))}>
                    Bỏ món
                  </button>
                </div>
              ))}
              {!currentUser ? (
                <button className="df-primary" onClick={() => openLogin('customer')}>
                  Đăng nhập để đặt món
                </button>
              ) : !table.participant?.code ? (
                <p>Quét QR bàn, gửi yêu cầu và chờ phục vụ duyệt để nhận báo giá.</p>
              ) : (
                <button
                  className="df-primary"
                  disabled={action.busy || !table.draft.length}
                  onClick={requestQuote}
                >
                  Xem báo giá từ nhà hàng
                </button>
              )}
            </>
          ) : (
            <>
              <h3>{quote.table_name}</h3>
              <p>Đối chiếu món và giá trước khi xác nhận.</p>
              {quote.items?.map((line: Row, index: number) => (
                <div className="df-list-row" key={index}>
                  <span>
                    {line.quantity} × {line.name}
                  </span>
                  <strong>{money(line.total)}</strong>
                </div>
              ))}
              <p className="df-large-total">Tổng: {money(quote.total)}</p>
              {attempt?.sent && (
                <p>
                  Đang xác nhận kết quả. Nếu mất kết nối, gửi lại sẽ dùng cùng mã yêu cầu để tránh
                  tạo đơn trùng.
                </p>
              )}
              <div className="df-actions">
                <button
                  disabled={action.busy || attempt?.sent}
                  onClick={() => table.setAttempt(null)}
                >
                  Sửa giỏ
                </button>
                <button className="df-primary" disabled={action.busy} onClick={place}>
                  {action.busy
                    ? 'Đang gửi…'
                    : attempt?.sent
                      ? 'Kiểm tra / gửi lại cùng mã'
                      : 'Xác nhận đặt món'}
                </button>
              </div>
            </>
          )}
          {action.error && (
            <p role="alert" className="df-error">
              {action.error}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}

function MealImage({ src, name }: { src?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? (
    <img loading="lazy" src={src} alt={name} onError={() => setFailed(true)} />
  ) : (
    <div className="df-image-placeholder" role="img" aria-label={`Chưa có ảnh ${name}`}>
      <Utensils size={26} />
      <span>Ảnh chưa sẵn sàng</span>
    </div>
  );
}

function DishDetail({
  id,
  branch,
  onClose,
  onAdd,
}: {
  id: string;
  branch: string;
  onClose: () => void;
  onAdd: (row: Row) => void;
}) {
  const result = useResource<{ data: Row }>(`menu-items/${encodeURIComponent(id)}`, {
    public: true,
    query: { branch_id: branch },
  });
  const [quantity, setQuantity] = useState(1);
  const [size, setSize] = useState('');
  const [toppings, setToppings] = useState<number[]>([]);
  const [removed, setRemoved] = useState<number[]>([]);
  const [note, setNote] = useState('');
  const item = result.data?.data;
  return (
    <Modal title={item?.name ?? 'Chi tiết món'} onClose={onClose}>
      <Status loading={result.loading} error={result.error} retry={result.refresh} />
      {item && (
        <form
          className="df-form"
          onSubmit={(e) => {
            e.preventDefault();
            onAdd({
              menu_item_id: id,
              name: item.name,
              quantity,
              size_id: size ? Number(size) : null,
              topping_ids: toppings,
              removed_ingredient_ids: removed,
              note,
            });
          }}
        >
          <p>{item.description}</p>
          <strong>{money(item.price)}</strong>
          {item.sizes?.length > 0 && (
            <label>
              Kích cỡ
              <select value={size} onChange={(e) => setSize(e.target.value)}>
                <option value="">Mặc định</option>
                {item.sizes.map((s: Row) => (
                  <option value={s.id} key={s.id}>
                    {s.name} (+{money(s.price)})
                  </option>
                ))}
              </select>
            </label>
          )}
          {item.toppings?.length > 0 && (
            <fieldset>
              <legend>Thêm topping</legend>
              {item.toppings.map((t: Row) => (
                <label className="df-check" key={t.id}>
                  <input
                    type="checkbox"
                    checked={toppings.includes(t.id)}
                    onChange={(e) =>
                      setToppings(
                        e.target.checked ? [...toppings, t.id] : toppings.filter((v) => v !== t.id),
                      )
                    }
                  />
                  {t.name} (+{money(t.price)})
                </label>
              ))}
            </fieldset>
          )}
          {item.ingredients?.length > 0 && (
            <fieldset>
              <legend>Bỏ nguyên liệu</legend>
              {item.ingredients.map((t: Row) => (
                <label className="df-check" key={t.id}>
                  <input
                    type="checkbox"
                    checked={removed.includes(t.id)}
                    onChange={(e) =>
                      setRemoved(
                        e.target.checked ? [...removed, t.id] : removed.filter((v) => v !== t.id),
                      )
                    }
                  />
                  {t.name}
                </label>
              ))}
            </fieldset>
          )}
          <label>
            Số lượng
            <input
              type="number"
              min={1}
              max={20}
              required
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
            />
          </label>
          <label>
            Ghi chú
            <textarea
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: ít cay, không hành"
            />
          </label>
          <button className="df-primary">Thêm vào giỏ</button>
        </form>
      )}
    </Modal>
  );
}
