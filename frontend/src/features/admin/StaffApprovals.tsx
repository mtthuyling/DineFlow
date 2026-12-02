import { useState } from 'react';
import { useAction, useResource, type Page } from '../shared/apiHooks';
import { Heading, Pagination, Status } from '../shared/ui';
export function StaffApprovals() {
  const [page, setPage] = useState(1);
  const source = useResource<Page>('admin/registrations', { query: { page } });
  const action = useAction();
  return (
    <>
      <Heading
        title="Duyệt đăng ký nhân sự"
        description="Chỉ cấp vai trò và chi nhánh được ghi rõ trong yêu cầu"
      />
      <Status
        loading={source.loading}
        error={source.error}
        empty={source.data?.data.length === 0}
        retry={source.refresh}
      />
      {action.error && <p role="alert">{action.error}</p>}
      {source.data?.data.map((row) => (
        <article className="df-panel df-list-row" key={row.id}>
          <div>
            <strong>{row.name}</strong>
            <p>{row.email}</p>
            <p>
              {row.requested_role === 'staff' ? 'Phục vụ' : 'Bếp'} • {row.branch_name}
            </p>
          </div>
          <div className="df-actions">
            {['approved', 'rejected'].map((decision) => (
              <button
                disabled={action.busy}
                key={decision}
                onClick={() => {
                  if (
                    confirm(`${decision === 'approved' ? 'Cấp quyền cho' : 'Từ chối'} ${row.name}?`)
                  )
                    void action.run(
                      (api) =>
                        api.request(`admin/registrations/${row.id}`, {
                          method: 'PATCH',
                          body: { decision },
                        }),
                      source.refresh,
                    );
                }}
              >
                {decision === 'approved' ? 'Duyệt yêu cầu' : 'Từ chối'}
              </button>
            ))}
          </div>
        </article>
      ))}
      {source.data && (
        <Pagination page={page} last={source.data.meta.last_page} onChange={setPage} />
      )}
    </>
  );
}
