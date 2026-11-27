import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network.dart';

typedef Branch = ({String id, String name});
typedef MenuCategory = ({String id, String name});
typedef MenuItem = ({String id, String name, String? description, int price});
typedef MenuQuery = ({
  String branchId,
  int page,
  String search,
  String? category,
});
typedef MenuVisual = ({String? image, bool bestSeller, bool isNew});
typedef MenuPageData = ({
  List<MenuItem> items,
  int lastPage,
  Map<String, MenuVisual> visuals,
});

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
    final refresh = Timer(const Duration(seconds: 20), ref.invalidateSelf);
    ref.onDispose(refresh.cancel);
    final api = ref.watch(apiProvider)!;
    final token = CancelToken();
    ref.onDispose(token.cancel);
    final data = await api.get<Map<String, dynamic>>(
      'menu-items',
      queryParameters: {
        'branch_id': query.branchId,
        'page': query.page,
        if (query.search.isNotEmpty) 'search': query.search,
        if (query.category != null) 'category_id': query.category,
      },
      cancelToken: token,
    );
    final payload = data.data!;
    final rows = payload['data'] as List;
    return (
      visuals: {
        for (final row in rows)
          row['id'] as String: (
            image: row['image'] == null
                ? null
                : Uri.parse(api.options.baseUrl)
                      .resolve(row['image'] as String)
                      .toString(),
            bestSeller: row['is_best_seller'] == true,
            isNew: row['is_new'] == true,
          ),
      },
      items: rows
          .map(
            (row) => (
              id: row['id'] as String,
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

final categoriesProvider = FutureProvider.autoDispose
    .family<List<MenuCategory>, String>((ref, branch) async {
      final api = ref.watch(apiProvider)!;
      final cancel = CancelToken();
      ref.onDispose(cancel.cancel);
      final categories = <MenuCategory>[];
      var page = 1;
      int lastPage;
      do {
        final result = await api.get<Map<String, dynamic>>(
          'menu-categories',
          queryParameters: {'branch_id': branch, 'page': page, 'per_page': 50},
          cancelToken: cancel,
        );
        final payload = result.data!;
        for (final row in payload['data'] as List) {
          categories.add((
            id: row['id'] as String,
            name: row['name'] as String,
          ));
        }
        lastPage = (payload['meta'] as Map)['last_page'] as int;
        page++;
      } while (page <= lastPage);
      return categories;
    });
