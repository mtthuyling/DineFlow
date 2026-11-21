import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/authorized_api.dart';
import 'cart.dart';
import 'tracked_orders.dart';

final cartDraftsProvider = Provider(
  (ref) => CartDrafts(ref.watch(trackingStorageProvider)),
);

class CartDrafts {
  CartDrafts(this.storage);
  final SharedPreferencesAsync storage;
  Future<void> _writes = Future.value();

  static String key(String api, String uid, int participant) =>
      'dineflow_cart_${jsonEncode([api, uid, participant])}';

  Future<Map<String, CartLine>> read(String key) async {
    await _writes.catchError((Object _) {});
    final raw = await storage.getString(key);
    if (raw == null) return {};
    final result = <String, CartLine>{};
    for (final row in (jsonDecode(raw) as List).cast<Json>()) {
      DishOption option(Json data) => (
        id: data['id'] as int,
        name: data['name'] as String,
        price: data['price'] as int,
      );
      List<DishOption> options(String field) =>
          (row[field] as List).cast<Json>().map(option).toList();
      final line = CartLine(
        (
          id: row['id'] as String,
          name: row['name'] as String,
          description: null,
          price: row['price'] as int,
        ),
        row['quantity'] as int,
        size: row['size'] == null ? null : option(row['size'] as Json),
        toppings: options('toppings'),
        removed: options('removed'),
        note: row['note'] as String,
      );
      if (line.quantity >= 1 && line.quantity <= 20 && result.length < 30) {
        result[line.key] = line;
      }
    }
    return result;
  }

  Future<void> save(String key, Iterable<CartLine> lines) {
    Json option(DishOption value) => {
      'id': value.id,
      'name': value.name,
      'price': value.price,
    };
    final rows = [
      for (final line in lines)
        {
          'id': line.item.id,
          'name': line.item.name,
          'price': line.item.price,
          'quantity': line.quantity,
          'size': line.size == null ? null : option(line.size!),
          'toppings': line.toppings.map(option).toList(),
          'removed': line.removed.map(option).toList(),
          'note': line.note,
        },
    ];
    _writes = _writes
        .catchError((Object _) {})
        .then(
          (_) => rows.isEmpty
              ? storage.remove(key)
              : storage.setString(key, jsonEncode(rows)),
        );
    return _writes;
  }
}
