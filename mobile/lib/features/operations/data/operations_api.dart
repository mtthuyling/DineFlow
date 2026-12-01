import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/authorized_api.dart';
import '../../auth/data/session.dart';
import '../../auth/data/active_role.dart';
import '../../auth/domain/account.dart';
import '../../menu/data/menu_api.dart';
import 'order_models.dart';

enum OrderView { staff, kitchen, admin, cashier, queue }

enum OrderAction { receive, dispatch, serve, cancel, payment, schedule }

typedef OrderQuery = ({
  String branch,
  OrderView view,
  String? status,
  int page,
  String? table,
});

final operationsApiProvider = Provider<OperationsApi>(
  (ref) => OperationsApi(ref.watch(authorizedApiProvider)),
);

final operationalOrdersProvider = FutureProvider.autoDispose
    .family<ApiPage<OperationalOrder>, OrderQuery>((ref, query) async {
      // A revoked workspace can stay mounted for a frame while GoRouter redirects.
      final role = ref.watch(activeRoleProvider);
      final allowed = switch (query.view) {
        OrderView.kitchen =>
          role == AccountRole.kitchen ||
              role == AccountRole.manager ||
              role == AccountRole.admin,
        OrderView.admin => role == AccountRole.admin,
        _ =>
          role == AccountRole.staff ||
              role == AccountRole.manager ||
              role == AccountRole.admin,
      };
      if (!allowed) return (rows: <OperationalOrder>[], lastPage: 1);
      final cancel = CancelToken();
      ref.onDispose(cancel.cancel);
      final timer = Timer(const Duration(seconds: 10), ref.invalidateSelf);
      ref.onDispose(timer.cancel);
      return ref.watch(operationsApiProvider).list(query, cancel);
    });

final adminBranchesProvider = FutureProvider.autoDispose<List<Branch>>((
  ref,
) async {
  final cancel = CancelToken();
  ref.onDispose(cancel.cancel);
  final api = ref.watch(authorizedApiProvider);
  final branches = <Branch>[];
  for (var page = 1; ; page++) {
    final data = readPage(
      await api.request(
        'GET',
        'admin/branches',
        query: {'page': page},
        cancel: cancel,
      ),
    );
    branches.addAll(
      data.rows.map(
        (row) => (id: row['id'] as String, name: row['name'] as String),
      ),
    );
    if (page >= data.lastPage) return branches;
  }
});

final operationalBranchProvider = NotifierProvider<OperationalBranch, String?>(
  OperationalBranch.new,
);

class OperationalBranch extends Notifier<String?> {
  @override
  String? build() {
    // Giữ chi nhánh trong cùng phiên, xóa lựa chọn nếu đổi UID hoặc đăng xuất.
    ref.watch(
      identityProvider.select((identity) => identity.asData?.value?.uid),
    );
    return null;
  }

  void select(String branch) => state = branch;
}

class OperationsApi {
  const OperationsApi(this._api);
  final AuthorizedApi _api;

  String _branch(String branch) => 'branches/${pathId(branch)}';

  Future<ApiPage<OperationalOrder>> list(
    OrderQuery query,
    CancelToken cancel,
  ) async {
    final prefix = _branch(query.branch);
    final path = switch (query.view) {
      OrderView.staff => '$prefix/orders',
      OrderView.kitchen => '$prefix/kitchen/orders',
      OrderView.admin => 'admin/$prefix/orders',
      OrderView.cashier => '$prefix/orders/awaiting-payment',
      OrderView.queue => '$prefix/queue',
    };
    final page = readPage(
      await _api.request(
        'GET',
        path,
        query: {
          'page': query.page,
          if (query.status != null) 'status': query.status,
          if (query.table != null) 'table_id': query.table,
        },
        cancel: cancel,
      ),
    );
    return (
      rows: page.rows.map(OperationalOrder.fromJson).toList(),
      lastPage: page.lastPage,
    );
  }

  Future<void> transition(
    String branch,
    String order,
    OrderAction action, {
    DateTime? scheduledFor,
  }) async {
    await _api.request(
      'POST',
      '${_branch(branch)}/orders/${pathId(order)}/${action == OrderAction.schedule ? 'receive' : action.name}',
      data: action == OrderAction.payment
          ? {'method': 'cash'}
          : scheduledFor == null
          ? null
          : {'scheduled_for': scheduledFor.toUtc().toIso8601String()},
    );
  }

  Future<void> prepare(
    String branch,
    String order,
    int item, {
    required bool ready,
  }) async {
    await _api.request(
      'PATCH',
      '${_branch(branch)}/kitchen/orders/${pathId(order)}/items/$item',
      data: {'status': ready ? 'ready' : 'preparing'},
    );
  }
}
