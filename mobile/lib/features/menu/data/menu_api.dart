import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network.dart';

typedef Branch = ({String id, String name});
typedef MenuItem = ({String name, String? description, int price});
typedef MenuQuery = ({String branchId, int page, String search});
typedef MenuPageData = ({List<MenuItem> items, int lastPage});

final branchesProvider = FutureProvider.autoDispose<List<Branch>>((ref) async {
  final api = ref.watch(apiProvider)!;
  final token = CancelToken();
  ref.onDispose(token.cancel);
  final branches = <Branch>[];
  var page = 1;
  int lastPage;
  do {
    final data = await api.get<Map<String, dynamic>>(
      'branches',
      queryParameters: {'page': page, 'per_page': 50},
      cancelToken: token,
    );
    final payload = data.data!;
    final rows = payload['data'] as List;
    branches.addAll(
      rows.map((row) => (id: row['id'] as String, name: row['name'] as String)),
    );
    lastPage = (payload['meta'] as Map)['last_page'] as int;
    page++;
  } while (page <= lastPage);
  return branches;
});

final menuProvider = FutureProvider.autoDispose.family<MenuPageData, MenuQuery>(
  (ref, query) async {
    final api = ref.watch(apiProvider)!;
    final token = CancelToken();
    ref.onDispose(token.cancel);
    final data = await api.get<Map<String, dynamic>>(
      'menu-items',
      queryParameters: {
        'branch_id': query.branchId,
        'page': query.page,
        if (query.search.isNotEmpty) 'search': query.search,
      },
      cancelToken: token,
    );
    final payload = data.data!;
    final rows = payload['data'] as List;
    return (
      items: rows
          .map(
            (row) => (
              name: row['name'] as String,
              description: row['description'] as String?,
              price: row['price'] as int,
            ),
          )
          .toList(),
      lastPage: (payload['meta'] as Map)['last_page'] as int,
    );
  },
);
