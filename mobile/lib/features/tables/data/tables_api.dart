import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/authorized_api.dart';

typedef DiningTable = ({
  String id,
  String name,
  int capacity,
  bool active,
  String? sessionId,
  bool needsPayment,
  int balance,
  int itemCount,
  String? attention,
});

final tablesApiProvider = Provider<TablesApi>(
  (ref) => TablesApi(ref.watch(authorizedApiProvider)),
);

final tablesProvider = FutureProvider.autoDispose
    .family<List<DiningTable>, String>((ref, branch) async {
      final api = ref.watch(tablesApiProvider);
      final cancel = CancelToken();
      ref.onDispose(cancel.cancel);
      final result = await api.list(branch, cancel);
      if (ref.mounted) {
        final timer = Timer(const Duration(seconds: 10), ref.invalidateSelf);
        ref.onDispose(timer.cancel);
      }
      return result;
    });

class TablesApi {
  TablesApi(this._api);

  final AuthorizedApi _api;

  String _path(String branch) =>
      'branches/${Uri.encodeComponent(branch)}/tables';

  Future<List<DiningTable>> list(String branch, CancelToken cancel) async {
    final tables = <DiningTable>[];
    var page = 1;
    int lastPage;
    do {
      final payload = await _request(
        'GET',
        _path(branch),
        page: page,
        cancel: cancel,
      );
      for (final row in payload['data'] as List) {
        tables.add((
          id: row['id'] as String,
          name: row['name'] as String,
          capacity: row['capacity'] as int,
          active: row['active'] as bool,
          sessionId: row['session_id'] as String?,
          needsPayment: row['needs_payment'] == true,
          balance: row['balance'] as int? ?? 0,
          itemCount: row['item_count'] as int? ?? 0,
          attention: row['attention'] as String?,
        ));
      }
      lastPage = (payload['meta'] as Map)['last_page'] as int;
      page++;
    } while (page <= lastPage);
    return tables;
  }

  Future<void> save(
    String branch, {
    String? id,
    required String name,
    required int capacity,
    required bool active,
  }) async {
    await _request(
      id == null ? 'POST' : 'PATCH',
      id == null ? _path(branch) : '${_path(branch)}/$id',
      data: {'name': name, 'capacity': capacity, 'active': active},
    );
  }

  Future<String> open(String branch, String table) async {
    final response = await _request('POST', '${_path(branch)}/$table/sessions');
    return (response['data'] as Map)['id'] as String;
  }

  Future<String> qr(String branch, String table, String? session) async {
    final response = await _request('POST', '${_path(branch)}/$table/qr');
    return (response['data'] as Map)['code'] as String;
  }

  Future<void> close(String branch, String table, String session) async {
    await _request('POST', '${_path(branch)}/$table/sessions/$session/close');
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Map<String, dynamic>? data,
    int? page,
    CancelToken? cancel,
  }) async {
    return _api.request(
      method,
      path,
      data: data,
      query: page == null ? null : {'page': page},
      cancel: cancel,
    );
  }
}
