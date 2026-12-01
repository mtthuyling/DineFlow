import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/authorized_api.dart';

enum AdminSection {
  dashboard,
  restaurant,
  payments,
  branches,
  tables,
  categories,
  dishes,
  staff,
  approvals,
  orders,
  revenue,
}

String catalogPath(AdminSection section) => switch (section) {
  AdminSection.branches => 'admin/branches',
  AdminSection.categories => 'admin/categories',
  AdminSection.dishes => 'admin/menu-items',
  _ => throw ArgumentError.value(section),
};

typedef AdminQuery = ({AdminSection section, String branch, int page});
typedef RevenueQuery = ({
  String branch,
  String from,
  String to,
  bool weeklyTrend,
});

final adminRecordsProvider = FutureProvider.autoDispose
    .family<ApiPage<Json>, AdminQuery>((ref, query) async {
      final cancel = CancelToken();
      ref.onDispose(cancel.cancel);
      final path = query.section == AdminSection.staff
          ? 'admin/branches/${pathId(query.branch)}/staff'
          : catalogPath(query.section);
      return readPage(
        await ref
            .watch(authorizedApiProvider)
            .request('GET', path, query: {'page': query.page}, cancel: cancel),
      );
    });

final revenueProvider = FutureProvider.autoDispose
    .family<
      ({
        int total,
        int paid,
        int orders,
        int pending,
        int cash,
        int bank,
        int refunds,
        String? branchStatus,
        List<Json> days,
        List<Json> top,
      }),
      RevenueQuery
    >((ref, query) async {
      final cancel = CancelToken();
      ref.onDispose(cancel.cancel);
      final response = await ref
          .watch(authorizedApiProvider)
          .request(
            'GET',
            'admin/branches/${pathId(query.branch)}/reports/revenue',
            query: {
              'from': query.from,
              'to': query.to,
              if (query.weeklyTrend) 'weekly_trend': 1,
            },
            cancel: cancel,
          );
      final row = response['data'] as Json;
      return (
        total: (row['net_revenue'] ?? row['cash_revenue']) as int,
        orders: row['order_count'] as int? ?? 0,
        pending: row['pending_invoices'] as int? ?? 0,
        top: (row['top_items'] as List? ?? []).cast<Json>(),
        days: (row['daily_net'] as List? ?? []).cast<Json>(),
        cash: row['cash_revenue'] as int,
        branchStatus: row['branch_status'] as String?,
        bank: row['bank_revenue'] as int? ?? 0,
        refunds: row['refunds'] as int? ?? 0,
        paid: row['orders_paid'] as int,
      );
    });

Future<List<Json>> loadAdminRows(
  AuthorizedApi api,
  String path,
  CancelToken cancel,
) async {
  final rows = <Json>[];
  for (var page = 1; ; page++) {
    final data = readPage(
      await api.request('GET', path, query: {'page': page}, cancel: cancel),
    );
    rows.addAll(data.rows);
    if (page >= data.lastPage) return rows;
  }
}

final adminCategoriesProvider = FutureProvider.autoDispose<List<Json>>((ref) {
  final cancel = CancelToken();
  ref.onDispose(cancel.cancel);
  return loadAdminRows(
    ref.watch(authorizedApiProvider),
    'admin/categories',
    cancel,
  );
});

final adminDishProvider = FutureProvider.autoDispose.family<Json, String>((
  ref,
  id,
) async {
  final cancel = CancelToken();
  ref.onDispose(cancel.cancel);
  final response = await ref
      .watch(authorizedApiProvider)
      .request('GET', 'admin/menu-items/${pathId(id)}', cancel: cancel);
  return response['data'] as Json;
});

final branchMenuProvider = FutureProvider.autoDispose
    .family<List<Json>, String>((ref, branch) {
      final cancel = CancelToken();
      ref.onDispose(cancel.cancel);
      return loadAdminRows(
        ref.watch(authorizedApiProvider),
        'admin/branches/${pathId(branch)}/menu-items',
        cancel,
      );
    });

bool apiFlag(Object? value) => value == true || value == 1 || value == '1';
