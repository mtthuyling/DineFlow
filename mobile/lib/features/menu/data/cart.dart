import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/authorized_api.dart';
import '../../../core/network.dart';
import '../../auth/data/session.dart';
import 'menu_api.dart';

typedef DishOption = ({int id, String name, int price});

class CartLine {
  const CartLine(
    this.item,
    this.quantity, {
    this.size,
    this.toppings = const [],
    this.removed = const [],
    this.note = '',
  });

  final MenuItem item;
  final int quantity;
  final DishOption? size;
  final List<DishOption> toppings;
  final List<DishOption> removed;
  final String note;

  String get key =>
      jsonEncode([item.id, size?.id, toppingIds, removedIds, note]);
  List<int> get toppingIds =>
      toppings.map((option) => option.id).toList()..sort();
  List<int> get removedIds =>
      removed.map((option) => option.id).toList()..sort();
  int get unitPrice =>
      item.price +
      (size?.price ?? 0) +
      toppings.fold(0, (sum, option) => sum + option.price);
  String get description => [
    if (size != null) size!.name,
    ...toppings.map((option) => option.name),
    if (note.isNotEmpty) note,
  ].join(' · ');

  CartLine withQuantity(int quantity) => CartLine(
    item,
    quantity,
    size: size,
    toppings: toppings,
    removed: removed,
    note: note,
  );

  Json toJson() => {
    'menu_item_id': item.id,
    'quantity': quantity,
    if (size != null) 'size_id': size!.id,
    if (toppings.isNotEmpty) 'topping_ids': toppingIds,
    if (removed.isNotEmpty) 'removed_ingredient_ids': removedIds,
    if (note.isNotEmpty) 'note': note,
  };
}

typedef DishDetails = ({
  List<DishOption> sizes,
  List<DishOption> toppings,
  List<DishOption> ingredients,
  int price,
});

final dishDetailsProvider = FutureProvider.autoDispose
    .family<DishDetails, ({String branch, String item})>((ref, key) async {
      final cancel = CancelToken();
      ref.onDispose(cancel.cancel);
      final response = await ref
          .watch(apiProvider)!
          .get<Json>(
            'menu-items/${pathId(key.item)}',
            queryParameters: {'branch_id': key.branch},
            cancelToken: cancel,
          );
      final row = response.data!['data'] as Json;
      List<DishOption> options(String key) => (row[key] as List)
          .cast<Json>()
          .map(
            (option) => (
              id: option['id'] as int,
              name: option['name'] as String,
              price: option['price'] as int? ?? 0,
            ),
          )
          .toList();
      return (
        sizes: options('sizes'),
        toppings: options('toppings'),
        ingredients: options('ingredients'),
        price: row['price'] as int,
      );
    });

final tableOrderApiProvider = Provider<TableOrderApi>((ref) {
  final user = ref.watch(identityProvider).asData?.value;
  return TableOrderApi(
    AuthorizedApi(
      ref.watch(apiProvider)!,
      (refresh) async => user?.getIdToken(refresh),
      isCurrent: () =>
          ref.mounted &&
          ref.read(identityProvider).asData?.value?.uid == user?.uid,
    ),
  );
});

class TableOrderApi {
  const TableOrderApi(this._api);
  final AuthorizedApi _api;

  Future<Json> table(String branch, String code, CancelToken cancel) =>
      _request(
        'GET',
        'table-session',
        code,
        cancel,
        query: {'branch_id': branch},
      );

  Future<Json> quote(
    String branch,
    List<CartLine> lines,
    String code,
    CancelToken cancel,
  ) => _request(
    'POST',
    'order-quotes',
    code,
    cancel,
    data: {
      'branch_id': branch,
      'items': lines.map((line) => line.toJson()).toList(),
    },
  );

  Future<Json> place(
    String branch,
    List<CartLine> lines,
    String code,
    String version,
    String key,
    CancelToken cancel,
  ) => _request(
    'POST',
    'orders',
    code,
    cancel,
    data: {
      'branch_id': branch,
      'items': lines.map((line) => line.toJson()).toList(),
      'quote_version': version,
    },
    key: key,
  );

  Future<Json> status(
    String branch,
    String id,
    String code,
    CancelToken cancel,
  ) => _request(
    'GET',
    'orders/${pathId(id)}',
    code,
    cancel,
    query: {'branch_id': branch},
  );

  Future<Json> subscribe(
    OrderTracking tracking,
    String token,
    CancelToken cancel,
  ) => _request(
    'POST',
    'orders/${pathId(tracking.id)}/push',
    tracking.code,
    cancel,
    data: {'branch_id': tracking.branch, 'token': token},
  );

  Future<Json> sessionRequest(
    String method,
    String path,
    String code, {
    Json? data,
    CancelToken? cancel,
  }) => _request(method, path, code, cancel ?? CancelToken(), data: data);

  Future<Json> _request(
    String method,
    String path,
    String code,
    CancelToken cancel, {
    Json? data,
    Json? query,
    String? key,
  }) async {
    final result = await _api.request(
      method,
      path,
      data: data,
      query: query,
      cancel: cancel,
      headers: {
        if (code.isNotEmpty) 'X-Table-Session': code,
        'Idempotency-Key': ?key,
      },
    );
    return result['data'] as Json;
  }
}

class OrderTracking {
  const OrderTracking({
    required this.branch,
    required this.id,
    required this.code,
  });
  final String branch;
  final String id;
  final String code;
}
