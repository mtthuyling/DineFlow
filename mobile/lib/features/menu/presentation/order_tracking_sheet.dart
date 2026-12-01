import 'dart:async';

import 'package:dio/dio.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/dine_widgets.dart';
import '../../../core/app_theme.dart';
import '../../../core/firebase_services.dart';
import '../../../core/push_notifications.dart';
import '../../../l10n/app_localizations.dart';
import '../../operations/data/order_models.dart';
import '../data/cart.dart';

void showOrderTracking(BuildContext context, OrderTracking tracking) {
  showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    showDragHandle: true,
    builder: (_) => _TrackingSheet(tracking),
  );
}

final _trackingProvider = FutureProvider.autoDispose
    .family<OperationalOrder, OrderTracking>((ref, tracking) async {
      final cancel = CancelToken();
      ref.onDispose(cancel.cancel);
      final order = OperationalOrder.fromJson(
        await ref
            .watch(tableOrderApiProvider)
            .status(tracking.branch, tracking.id, tracking.code, cancel),
      );
      if (!{'paid', 'served', 'cancelled'}.contains(order.status)) {
        final timer = Timer(const Duration(seconds: 10), ref.invalidateSelf);
        ref.onDispose(timer.cancel);
      }
      return order;
    });

class _TrackingSheet extends ConsumerStatefulWidget {
  const _TrackingSheet(this.tracking);
  final OrderTracking tracking;

  @override
  ConsumerState<_TrackingSheet> createState() => _TrackingSheetState();
}

class _TrackingSheetState extends ConsumerState<_TrackingSheet> {
  bool _subscribing = false;
  bool _subscribed = false;
  String? _pushMessage;
  StreamSubscription<RemoteMessage>? _messages;
  StreamSubscription<String>? _refreshes;

  @override
  void dispose() {
    _messages?.cancel();
    _refreshes?.cancel();
    super.dispose();
  }

  Future<void> _enablePush() async {
    final s = AppLocalizations.of(context);
    final cancel = CancelToken();
    setState(() {
      _subscribing = true;
      _pushMessage = null;
    });
    try {
      final token = await requestPushToken();
      if (!mounted) return;
      await ref
          .read(tableOrderApiProvider)
          .subscribe(widget.tracking, token, cancel);
      if (!mounted) return;
      _messages ??= FirebaseMessaging.onMessage.listen((message) {
        if (mounted && message.data['order_id'] == widget.tracking.id) {
          ref.invalidate(_trackingProvider(widget.tracking));
        }
      });
      // Đồng bộ registration token với backend HTTP v1.
      // ignore: deprecated_member_use
      _refreshes ??= FirebaseMessaging.instance.onTokenRefresh.listen((
        token,
      ) async {
        if (!mounted) return;
        try {
          await ref
              .read(tableOrderApiProvider)
              .subscribe(widget.tracking, token, CancelToken());
        } catch (_) {
          if (mounted) {
            setState(() {
              _subscribed = false;
              _pushMessage = s.queuePushFailed;
            });
          }
        }
      });
      setState(() {
        _subscribed = true;
        _pushMessage = s.queuePushEnabled;
      });
    } catch (_) {
      if (mounted) setState(() => _pushMessage = s.queuePushFailed);
    } finally {
      if (mounted) setState(() => _subscribing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final tracking = widget.tracking;
    final provider = _trackingProvider(tracking);
    return SafeArea(
      top: false,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(s.trackOrder, style: Theme.of(context).textTheme.titleLarge),
            SelectableText(tracking.id),
            ref
                .watch(provider)
                .when(
                  loading: () => const LinearProgressIndicator(),
                  error: (error, _) =>
                      error is DioException && error.response?.statusCode == 401
                      ? Text(s.invalidTableLink)
                      : requestFailed(
                          context,
                          error,
                          () => ref.invalidate(provider),
                        ),
                  data: (order) => Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const SizedBox(height: 12),
                      DinePill(orderStatusLabel(s, order.status)),
                      if (order.queue case final queue?) ...[
                        const SizedBox(height: 20),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(20),
                          decoration: BoxDecoration(
                            color: dineOrangeLight,
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(s.queueNumber),
                              Text(
                                queue.label ?? '—',
                                style: Theme.of(context).textTheme.displayMedium
                                    ?.copyWith(
                                      color: dineOrangeEnd,
                                      fontWeight: FontWeight.w800,
                                    ),
                              ),
                              if (queue.businessDay != null)
                                Text(queue.businessDay!),
                              const SizedBox(height: 12),
                              if (queue.scheduled && queue.scheduledFor != null)
                                Text(
                                  s.queueScheduledFor(
                                    queue.scheduledFor!
                                        .toUtc()
                                        .add(const Duration(hours: 7))
                                        .toString()
                                        .substring(0, 16),
                                  ),
                                )
                              else
                                Text(
                                  queue.ahead != null
                                      ? s.queueAhead(queue.ahead!)
                                      : order.status == 'pending_confirm'
                                      ? s.queueNotAccepted
                                      : s.queueFinished,
                                ),
                              Text(
                                queue.minutes == null
                                    ? s.queueInsufficientHistory
                                    : s.queueEstimate(queue.minutes!),
                              ),
                              if (queue.updatedAt case final updated?)
                                Text(
                                  s.queueUpdated(
                                    MaterialLocalizations.of(context)
                                        .formatTimeOfDay(
                                          TimeOfDay.fromDateTime(
                                            updated.toUtc().add(
                                              const Duration(hours: 7),
                                            ),
                                          ),
                                          alwaysUse24HourFormat: true,
                                        ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                        if (queue.ready || queue.nearTurn)
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 12),
                            child: Semantics(
                              liveRegion: true,
                              child: Text(
                                queue.ready ? s.queueReady : s.queueNearTurn,
                                style: Theme.of(context).textTheme.titleMedium,
                              ),
                            ),
                          ),
                        if (FirebaseServices.pushEnabled)
                          OutlinedButton.icon(
                            onPressed: _subscribing || _subscribed
                                ? null
                                : _enablePush,
                            icon: const Icon(
                              Icons.notifications_active_outlined,
                            ),
                            label: Text(
                              _subscribed
                                  ? s.queuePushEnabled
                                  : s.queueEnablePush,
                            ),
                          ),
                        if (_pushMessage != null) Text(_pushMessage!),
                      ],
                      for (final item in order.items)
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          title: Text('${item.quantity} × ${item.name}'),
                          subtitle: Text(orderStatusLabel(s, item.status)),
                        ),
                      Text(
                        money(context, order.total ?? 0),
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      TextButton.icon(
                        onPressed: () => ref.invalidate(provider),
                        icon: const Icon(Icons.refresh),
                        label: Text(s.refresh),
                      ),
                    ],
                  ),
                ),
          ],
        ),
      ),
    );
  }
}
