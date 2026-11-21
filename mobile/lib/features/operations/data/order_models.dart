import '../../../core/authorized_api.dart';
import '../../../l10n/app_localizations.dart';

class OperationalOrder {
  OperationalOrder.fromJson(Json json)
    : waitMinutes = json['wait_minutes'] as int?,
      alertAfter = json['alert_after_minutes'] as int?,
      id = json['id'] as String,
      table = json['table_name'] as String,
      status = json['status'] as String,
      total = json['total'] as int?,
      queue = json['queue'] is Json
          ? LiveQueue.fromJson(json['queue'] as Json)
          : null,
      items = (json['items'] as List)
          .cast<Json>()
          .map(OperationalItem.fromJson)
          .toList();

  final String id;
  final int? waitMinutes;
  final int? alertAfter;
  final String table;
  final String status;
  final int? total;
  final LiveQueue? queue;
  final List<OperationalItem> items;
}

class LiveQueue {
  LiveQueue.fromJson(Json json)
    : label = json['label'] as String?,
      businessDay = json['business_day'] as String?,
      scheduledFor = DateTime.tryParse(json['scheduled_for'] as String? ?? ''),
      ahead = json['orders_ahead'] as int?,
      minutes = json['estimated_wait_minutes'] as int?,
      updatedAt = DateTime.tryParse(json['updated_at'] as String? ?? ''),
      nearTurn = json['near_turn'] == true,
      scheduled = json['is_scheduled'] == true,
      ready = json['ready'] == true;

  final String? label;
  final String? businessDay;
  final DateTime? scheduledFor;
  final int? ahead;
  final int? minutes;
  final DateTime? updatedAt;
  final bool nearTurn;
  final bool scheduled;
  final bool ready;
}

class OperationalItem {
  OperationalItem.fromJson(Json json)
    : id = json['id'] as int,
      name = json['name'] as String,
      quantity = json['quantity'] as int,
      unitPrice = json['unit_price'] as int?,
      total = json['total'] as int?,
      status = json['status'] as String,
      options = json['options'] as Json?;

  final int id;
  final String name;
  final int quantity;
  final int? unitPrice;
  final int? total;
  final String status;
  final Json? options;

  String description(AppLocalizations s) {
    final values = options;
    if (values == null) return '';
    final size = values['size'] as Json?;
    final toppings = (values['toppings'] as List? ?? []).cast<Json>();
    final removed = (values['removed_ingredients'] as List? ?? []).cast<Json>();
    final note = values['note'] as String?;
    return [
      if (size != null) size['name'],
      ...toppings.map((entry) => entry['name']),
      if (removed.isNotEmpty)
        '${s.dishRemove} ${removed.map((entry) => entry['name']).join(', ')}',
      if (note != null && note.isNotEmpty) note,
    ].join(' · ');
  }
}

String orderStatusLabel(AppLocalizations s, String status) => switch (status) {
  'pending_confirm' => s.statusPending,
  'received' => s.statusReceived,
  'pending' => s.statusWaiting,
  'preparing' => s.statusPreparing,
  'ready' || 'item_completed' => s.statusReady,
  'serving' => s.statusServing,
  'served' => s.statusServed,
  'paid' => s.statusPaid,
  'cancelled' => s.statusCancelled,
  _ => status,
};
