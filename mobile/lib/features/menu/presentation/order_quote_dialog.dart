import 'dart:math';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../data/menu_api.dart';

class OrderQuoteDialog extends ConsumerStatefulWidget {
  const OrderQuoteDialog({
    super.key,
    required this.branch,
    required this.items,
  });

  final String branch;
  final Map<String, ({MenuItem item, int quantity})> items;

  @override
  ConsumerState<OrderQuoteDialog> createState() => _OrderQuoteDialogState();
}

class _OrderQuoteDialogState extends ConsumerState<OrderQuoteDialog> {
  final _code = TextEditingController();
  final _cancel = CancelToken();
  late final _items = Map.of(widget.items);
  bool _busy = false;
  String? _error;
  ({String table, int total, String version})? _quote;
  String? _orderKey;
  String? _orderId;
  bool _needsStaff = false;

  Map<String, Object> get _payload => {
    'branch_id': widget.branch,
    'items': [
      for (final line in _items.values)
        {'menu_item_id': line.item.id, 'quantity': line.quantity},
    ],
  };

  String get _sessionCode => _code.text.trim().toLowerCase();

  @override
  void dispose() {
    _cancel.cancel();
    _code.dispose();
    super.dispose();
  }

  Future<void> _check() async {
    final strings = AppLocalizations.of(context);
    final code = _sessionCode;
    if (!RegExp(r'^[a-f0-9]{48}$').hasMatch(code)) {
      setState(() => _error = strings.invalidSessionCode);
      return;
    }
    setState(() {
      _busy = true;
      _quote = null;
      _error = null;
    });
    try {
      final response = await ref
          .read(apiProvider)!
          .post<Map<String, dynamic>>(
            'order-quotes',
            data: _payload,
            options: Options(
              headers: {'X-Table-Session': code},
              followRedirects: false,
            ),
            cancelToken: _cancel,
          );
      final data = response.data!['data'] as Map;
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
    final isRetry = _orderKey != null;
    final random = Random.secure();
    final key =
        _orderKey ??
        List.generate(
          16,
          (_) => random.nextInt(256).toRadixString(16).padLeft(2, '0'),
        ).join();
    setState(() {
      _orderKey = key;
      _busy = true;
      _error = null;
    });
    try {
      final response = await ref
          .read(apiProvider)!
          .post<Map<String, dynamic>>(
            'orders',
            data: {..._payload, 'quote_version': quote.version},
            options: Options(
              headers: {
                'X-Table-Session': _sessionCode,
                'Idempotency-Key': key,
              },
              followRedirects: false,
            ),
            cancelToken: _cancel,
          );
      final id = (response.data!['data'] as Map)['id'] as String;
      if (!mounted) return;
      setState(() {
        _orderId = id;
        _items.clear();
      });
    } catch (error) {
      if (!mounted) return;
      final status = error is DioException ? error.response?.statusCode : null;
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
      canPop: canEdit || _needsStaff,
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
                    ),
                  )
                else if (_items.isEmpty)
                  Text(strings.emptyCart),
                for (final line in _items.values)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(line.item.name),
                    subtitle: Text('× ${line.quantity}'),
                    trailing: IconButton(
                      tooltip: strings.removeItem,
                      icon: const Icon(Icons.remove_circle_outline),
                      onPressed: !canEdit
                          ? null
                          : () => setState(() {
                              if (line.quantity == 1) {
                                _items.remove(line.item.id);
                              } else {
                                _items[line.item.id] = (
                                  item: line.item,
                                  quantity: line.quantity - 1,
                                );
                              }
                              _quote = null;
                              _error = null;
                            }),
                    ),
                  ),
                if (_items.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  TextField(
                    controller: _code,
                    enabled: canEdit,
                    autocorrect: false,
                    enableSuggestions: false,
                    decoration: InputDecoration(labelText: strings.sessionCode),
                    onChanged: (_) => setState(() {
                      _quote = null;
                      _error = null;
                    }),
                  ),
                  const SizedBox(height: 12),
                  Text(strings.quoteOnly),
                ],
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
            FilledButton(
              onPressed: _busy || offline || _items.isEmpty
                  ? null
                  : _quote == null
                  ? _check
                  : _submit,
              child: Text(
                _quote == null
                    ? strings.previewOrder
                    : _orderKey == null
                    ? strings.placeOrder
                    : strings.retryOrder,
              ),
            ),
        ],
      ),
    );
  }
}
