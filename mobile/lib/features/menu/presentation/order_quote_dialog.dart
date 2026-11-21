import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network.dart';
import '../../../core/app_theme.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/session.dart';
import '../data/cart.dart';
import '../data/pending_order.dart';
import '../data/tracked_orders.dart';
import 'order_tracking_sheet.dart';

class OrderQuoteDialog extends ConsumerStatefulWidget {
  const OrderQuoteDialog({
    super.key,
    required this.branch,
    required this.items,
    this.sessionCode,
    this.onPlaced,
  });

  final String branch;
  final Map<String, CartLine> items;
  final String? sessionCode;
  final Future<void> Function(OrderTracking)? onPlaced;

  @override
  ConsumerState<OrderQuoteDialog> createState() => _OrderQuoteDialogState();
}

class _OrderQuoteDialogState extends ConsumerState<OrderQuoteDialog> {
  final _cancel = CancelToken();
  late final _items = Map.of(widget.items);
  bool _busy = false;
  String? _error;
  ({String table, int total, String version})? _quote;
  String? _orderKey;
  String? _orderId;
  bool _needsStaff = false;
  String get _sessionCode => widget.sessionCode!;

  @override
  void dispose() {
    _cancel.cancel();
    super.dispose();
  }

  Future<void> _check() async {
    if (_busy) return;
    final strings = AppLocalizations.of(context);
    final code = widget.sessionCode;
    if (code == null) return;
    setState(() {
      _busy = true;
      _quote = null;
      _error = null;
    });
    try {
      final data = await ref
          .read(tableOrderApiProvider)
          .quote(widget.branch, _items.values.toList(), code, _cancel);
      if (!mounted) return;
      if (data['branch_id'] != widget.branch) {
        setState(() => _error = strings.sessionUnavailable);
        return;
      }
      setState(
        () => _quote = (
          table: data['table_name'] as String,
          total: data['total'] as int,
          version: data['quote_version'] as String,
        ),
      );
    } catch (error) {
      if (!mounted) return;
      final status = error is DioException ? error.response?.statusCode : null;
      setState(
        () => _error = switch (status) {
          401 => strings.sessionUnavailable,
          422 => strings.quoteInvalid,
          _ => errorMessage(strings, error),
        },
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _submit() async {
    final quote = _quote;
    if (_busy || quote == null || _orderId != null || _needsStaff) return;
    final strings = AppLocalizations.of(context);
    final uid = ref.read(identityProvider).asData?.value?.uid;
    final journal = PendingOrder(
      ref.read(trackingStorageProvider),
      uid ?? '',
      quote.version,
    );
    final previous = _orderKey;
    var isRetry = previous != null;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final String key;
      if (previous != null) {
        key = previous;
      } else {
        try {
          final saved = await journal.acquire();
          key = saved.key;
          isRetry = saved.retry;
        } catch (_) {
          if (mounted) {
            setState(
              () => _error = 'Chưa lưu được yêu cầu đặt món. Hãy kiểm tra bộ nhớ rồi thử lại.',
            );
          }
          return;
        }
      }
      if (!mounted || ref.read(identityProvider).asData?.value?.uid != uid) {
        return;
      }
      _orderKey = key;
      final data = await ref
          .read(tableOrderApiProvider)
          .place(
            widget.branch,
            _items.values.toList(),
            _sessionCode,
            quote.version,
            key,
            _cancel,
          );
      final id = data['id'] as String;
      if (!mounted) return;
      setState(() {
        _orderId = id;
        _items.clear();
      });
      try {
        await widget.onPlaced?.call(
          OrderTracking(branch: widget.branch, id: id, code: _sessionCode),
        );
        await journal.finish(key);
      } catch (_) {
        // Keeping a completed key allows a retry to recover the same receipt.
      }
    } catch (error) {
      if (!mounted) return;
      final status = error is DioException ? error.response?.statusCode : null;
      final attemptedKey = _orderKey;
      if (attemptedKey != null &&
          status != null &&
          status < 500 &&
          status != 429 &&
          !(isRetry && status == 401)) {
        try {
          await journal.finish(attemptedKey);
        } catch (_) {
          // The server still validates key and request content on every retry.
        }
        if (!mounted) return;
      }
      setState(() {
        if (isRetry && status == 401) {
          _needsStaff = true;
          _error = strings.orderCheckWithStaff;
        } else if (status == 401 || status == 409 || status == 422) {
          _quote = null;
          _orderKey = null;
          _error = switch (status) {
            401 => strings.sessionUnavailable,
            409 => strings.quoteChanged,
            _ => strings.quoteInvalid,
          };
        } else if (status != null && status < 500 && status != 429) {
          _quote = null;
          _orderKey = null;
          _error = errorMessage(strings, error);
        } else {
          // Nếu mất phản hồi, giữ cùng payload và key cho lần thử lại.
          _error = strings.orderRetry;
        }
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final strings = AppLocalizations.of(context);
    final format = MaterialLocalizations.of(context);
    final offline = ref.watch(offlineProvider).asData?.value == true;
    final canEdit = !_busy && _orderKey == null;
    return PopScope(
      canPop: canEdit || _needsStaff || _orderId != null,
      child: AlertDialog(
        title: Text(strings.cart),
        content: SingleChildScrollView(
          child: SizedBox(
            width: 420,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (_orderId case final id?)
                  Semantics(
                    liveRegion: true,
                    child: ListTile(
                      title: Text(strings.orderReceived),
                      subtitle: SelectableText(id),
                      trailing: IconButton(
                        tooltip: strings.trackOrder,
                        icon: const Icon(Icons.receipt_long_outlined),
                        onPressed: () => showOrderTracking(
                          context,
                          OrderTracking(
                            branch: widget.branch,
                            id: id,
                            code: _sessionCode,
                          ),
                        ),
                      ),
                    ),
                  )
                else if (_items.isEmpty)
                  Text(strings.emptyCart),
                for (final line in _items.values)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(line.item.name),
                    subtitle: Text(
                      [
                        '× ${line.quantity}',
                        line.description,
                      ].where((part) => part.isNotEmpty).join(' · '),
                    ),
                    trailing: IconButton(
                      tooltip: strings.removeItem,
                      icon: const Icon(Icons.remove_circle_outline),
                      onPressed: !canEdit
                          ? null
                          : () => setState(() {
                              if (line.quantity == 1) {
                                _items.remove(line.key);
                              } else {
                                _items[line.key] = line.withQuantity(
                                  line.quantity - 1,
                                );
                              }
                              _quote = null;
                              _error = null;
                            }),
                    ),
                  ),
                if (_items.isNotEmpty && widget.sessionCode == null)
                  Text(strings.scanTablePrompt),
                if (_busy)
                  LinearProgressIndicator(semanticsLabel: strings.loading),
                if (offline) Text(strings.offline),
                if (_error case final error?)
                  Semantics(liveRegion: true, child: Text(error)),
                if (_orderId == null)
                  if (_quote case final quote?)
                    Semantics(
                      liveRegion: true,
                      child: ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(strings.quoteReady),
                        subtitle: Text(
                          '${quote.table} · ${format.formatDecimal(quote.total)} ₫',
                        ),
                      ),
                    ),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: _busy || (!canEdit && _orderId == null && !_needsStaff)
                ? null
                : () => Navigator.pop(context, _items),
            child: Text(strings.dismiss),
          ),
          if (_orderId == null && !_needsStaff)
            DineAction(
              onPressed:
                  _busy ||
                      offline ||
                      _items.isEmpty ||
                      widget.sessionCode == null
                  ? null
                  : _quote == null
                  ? _check
                  : _submit,
              label: _quote == null
                  ? strings.previewOrder
                  : _orderKey == null
                  ? strings.placeOrder
                  : strings.retryOrder,
            ),
        ],
      ),
    );
  }
}
