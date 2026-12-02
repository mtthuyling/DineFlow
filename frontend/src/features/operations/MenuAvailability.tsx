import { useState } from 'react';
import { useAction, useResource, type Page } from '../shared/apiHooks';
import { Heading, Pagination, Status } from '../shared/ui';
export function MenuAvailability({ branch }: { branch: string }) {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const path = `branches/${encodeURIComponent(branch)}/kitchen/availability`;
  const result = useResource<Page>(branch ? path : null, {
    query: { page, ...(query ? { search: query } : {}) },
    poll: 15000,
  });
  const action = useAction();
  return (
    <>
      <Heading
        title="Món đang bán / tạm hết"
        description="Chỉ thay đổi tình trạng tại chi nhánh này; không mở lại món đã ngừng bán toàn hệ thống"
      />
      <form
        className="df-search"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(search.trim());
          setPage(1);
        }}
      >
        <input
          aria-label="Tìm món cần cập nhật"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          maxLength={100}
        />
        <button>Tìm món</button>
      </form>
      <Status
        loading={result.loading}
        error={result.error}
        empty={result.data?.data.length === 0}
        retry={result.refresh}
      />
      {action.error && <p role="alert">{action.error}</p>}
      <section className="df-panel">
        {result.data?.data.map((item) => (
          <div className="df-list-row" key={item.id}>
            <div>
              <strong>{item.name}</strong>
              <p>
                {!item.can_sell
                  ? 'Ngừng bán toàn hệ thống'
                  : item.is_available
                    ? 'Đang bán'
                    : 'Tạm hết'}
              </p>
            </div>
            <label className="df-check">
              <input
                type="checkbox"
                aria-label={`Đang bán ${item.name}`}
                checked={item.is_available}
                disabled={action.busy || !item.can_sell}
                onChange={(e) => {
                  const value = e.target.checked;
                  if (confirm(`${value ? 'Mở bán lại' : 'Báo tạm hết'} món ${item.name}?`))
                    void action.run(
                      (api) =>
                        api.request(`${path}/${encodeURIComponent(item.id)}`, {
                          method: 'PATCH',
                          body: { is_available: value },
                        }),
                      result.refresh,
                    );
                }}
              />
              Đang bán
            </label>
          </div>
        ))}
      </section>
      {result.data && (
        <Pagination page={page} last={result.data.meta.last_page} onChange={setPage} />
      )}
    </>
  );
}
