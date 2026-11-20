import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network.dart';
import '../../auth/data/session.dart';

typedef DiningTable = ({
  String id,
  String name,
  int capacity,
  bool active,
  String? sessionId,
});

final tablesApiProvider = Provider<TablesApi>((ref) {
  final api = ref.watch(apiProvider);
  final user = ref.watch(identityProvider).asData?.value;
  if (api == null || user == null) throw StateError('Tables API unavailable');
  return TablesApi(api, (refresh) => user.getIdToken(refresh));
});

final tablesProvider = FutureProvider.autoDispose
    .family<List<DiningTable>, String>((ref, branch) async {
      final api = ref.watch(tablesApiProvider);
      final cancel = CancelToken();
      ref.onDispose(cancel.cancel);
      return api.list(branch, cancel);
    });

class TablesApi {
  TablesApi(this._api, this._token);

  final Dio _api;
  final Future<String?> Function(bool refresh) _token;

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
    Future<Map<String, dynamic>> send(bool refresh) async {
      final token = await _token(refresh);
      if (token == null || token.isEmpty) throw StateError('Missing ID token');
      final result = await _api.request<Map<String, dynamic>>(
        path,
        data: data,
        queryParameters: page == null ? null : {'page': page},
        options: Options(
          method: method,
          followRedirects: false,
          headers: {'Authorization': 'Bearer $token'},
        ),
        cancelToken: cancel,
      );
      return result.data!;
    }

    try {
      return await send(false);
    } on DioException catch (error) {
      // API trả 401 ở middleware trước khi có bất kỳ thay đổi nào.
      if (error.response?.statusCode != 401) rethrow;
      return send(true);
    }
  }
}
