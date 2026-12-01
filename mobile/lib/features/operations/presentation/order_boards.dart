import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../core/app_theme.dart';
import '../../../core/product_navigation.dart';
import '../../../core/dine_widgets.dart';
import '../../../core/status_view.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/domain/account.dart';
import '../data/operations_api.dart';
import '../data/order_models.dart';
import 'menu_availability.dart';

class ServiceOrders extends StatelessWidget {
  const ServiceOrders({
    super.key,
    required this.branch,
    required this.role,
    this.table,
  });
  final String branch;
  final AccountRole role;
  final String? table;

  @override
  Widget build(BuildContext context) => _OrderBoard(
    key: ValueKey((branch, table)),
    branch: branch,
    table: table,
    view: switch (role) {
      AccountRole.admin when table == null => OrderView.admin,
      _ => OrderView.staff,
    },
  );
}

class KitchenBoard extends StatelessWidget {
  const KitchenBoard({super.key, required this.branch});
  final String branch;

  @override
  Widget build(BuildContext context) => _OrderBoard(
    key: ValueKey(branch),
    branch: branch,
    view: OrderView.kitchen,
  );
}

class LiveQueueBoard extends StatelessWidget {
  const LiveQueueBoard({super.key, required this.branch});
  final String branch;

  @override
  Widget build(BuildContext context) =>
      _OrderBoard(key: ValueKey(branch), branch: branch, view: OrderView.queue);
}

class _OrderBoard extends ConsumerStatefulWidget {
  const _OrderBoard({
    super.key,
    required this.branch,
    required this.view,
    this.table,
  });
  final String branch;
  final OrderView view;
  final String? table;

  @override
  ConsumerState<_OrderBoard> createState() => _OrderBoardState();
}

class _OrderBoardState extends ConsumerState<_OrderBoard> {
  int _page = 1;
  String _filter = 'all';
  String? _busy;
  String? _feedback;

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final kitchen = widget.view == OrderView.kitchen;
    final staff = widget.view == OrderView.staff;
    final smallKitchen = kitchen && MediaQuery.sizeOf(context).width < 850;
    const stages = ['received', 'preparing', 'ready', 'overdue'];
    final status = smallKitchen && !stages.contains(_filter)
        ? stages.first
        : _filter;
    final query = (
      branch: widget.branch,
      view: widget.view,
      page: _page,
      status: staff || kitchen ? status : null,
      table: widget.table,
    );
    final provider = operationalOrdersProvider(query);
    Future<Object?> refresh() => ref.refresh(provider.future);

    final filters = kitchen
        ? {'working': s.kitchenWorking, 'completed': s.history}
        : {
            'all': s.allOrders,
            'pending_confirm': s.statusPending,
            'received': s.statusReceived,
            'preparing': s.statusPreparing,
            'item_completed': s.statusReady,
            'serving': s.statusServing,
            'served': s.statusServed,
            'paid': s.statusPaid,
            'cancelled': s.statusCancelled,
          };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 8, 4),
          child: Row(
            children: [
              Icon(
                kitchen ? LucideIcons.chefHat : LucideIcons.receipt,
                color: dineOrange,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  kitchen
                      ? s.kitchenBoard
                      : widget.view == OrderView.cashier
                      ? s.cashPayment
                      : widget.view == OrderView.queue
                      ? s.liveQueue
                      : s.orders,
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
              if (kitchen)
                IconButton(
                  tooltip: Localizations.localeOf(context).languageCode == 'en'
                      ? 'Dish availability'
                      : 'Món đang bán / tạm hết',
                  icon: const Icon(Icons.restaurant_menu),
                  onPressed: () => showDialog<void>(
                    context: context,
                    builder: (context) => Dialog(
                      child: SizedBox(
                        width: 560,
                        height: 640,
                        child: Column(
                          children: [
                            Row(
                              children: [
                                const SizedBox(width: 16),
                                Expanded(
                                  child: Text(
                                    Localizations.localeOf(context)
                                                .languageCode ==
                                            'en'
                                        ? 'Dish availability'
                                        : 'Món đang bán / tạm hết',
                                  ),
                                ),
                                CloseButton(
                                  onPressed: () => Navigator.pop(context),
                                ),
                              ],
                            ),
                            Expanded(
                              child: MenuAvailability(branch: widget.branch),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              IconButton(
                tooltip: s.refresh,
                onPressed: _busy != null
                    ? null
                    : () => ref.invalidate(provider),
                icon: const Icon(LucideIcons.refreshCw),
              ),
            ],
          ),
        ),
        if (staff || (kitchen && !smallKitchen))
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: [
                for (final entry in filters.entries)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(entry.value),
                      selected:
                          (_filter == 'all' && kitchen ? 'working' : _filter) ==
                          entry.key,
                      onSelected: _busy != null
                          ? null
                          : (_) => setState(() {
                              _filter = entry.key;
                              _page = 1;
                              _feedback = null;
                            }),
                    ),
                  ),
              ],
            ),
          ),
        if (_feedback case final message?)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            child: Semantics(liveRegion: true, child: Text(message)),
          ),
        Expanded(
          child: ref
              .watch(provider)
              .when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (error, _) => requestFailed(
                  context,
                  error,
                  () => ref.invalidate(provider),
                ),
                data: (data) {
                  if (data.rows.isEmpty && _page == 1) {
                    return StatusView(
                      icon: kitchen ? LucideIcons.chefHat : LucideIcons.receipt,
                      message: s.noOrders,
                    );
                  }
                  Widget ticket(OperationalOrder order) => _Ticket(
                    order: order,
                    kitchen: kitchen,
                    busy: _busy != null,
                    action: kitchen
                        ? null
                        : (action) => _transition(
                            order,
                            action,
                            () => ref.invalidate(provider),
                          ),
                    cook: kitchen
                        ? (item) => _run(
                            order.id,
                            () => ref
                                .read(operationsApiProvider)
                                .prepare(
                                  widget.branch,
                                  order.id,
                                  item.id,
                                  ready: item.status == 'preparing',
                                ),
                            () => ref.invalidate(provider),
                          )
                        : null,
                    admin: widget.view == OrderView.admin,
                    canPay:
                        widget.view == OrderView.admin ||
                        widget.view == OrderView.cashier,
                  );
                  return RefreshIndicator(
                    onRefresh: () async {
                      try {
                        await refresh();
                      } catch (_) {
                        /* Provider hiển thị lỗi của lần tải lại. */
                      }
                    },
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.all(16),
                      children: [
                        if (!kitchen || smallKitchen || _filter == 'completed')
                          for (final order in data.rows) ticket(order)
                        else
                          _KitchenColumns(orders: data.rows, ticket: ticket),
                        PageControls(
                          page: _page,
                          lastPage: data.lastPage,
                          change: (page) => setState(() {
                            _page = page;
                            _feedback = null;
                          }),
                        ),
                      ],
                    ),
                  );
                },
              ),
        ),
        if (smallKitchen)
          ProductNavigation(
            selected: stages.indexOf(status),
            onSelect: (i) => setState(() {
              _filter = stages[i];
              _page = 1;
              _feedback = null;
            }),
            tabs: const [
              (label: 'Chờ làm', icon: Icons.schedule, count: 0),
              (label: 'Đang làm', icon: Icons.soup_kitchen_outlined, count: 0),
              (label: 'Hoàn thành', icon: Icons.task_alt, count: 0),
              (label: 'Quá hạn', icon: Icons.notifications_outlined, count: 0),
            ],
          ),
      ],
    );
  }

  Future<void> _transition(
    OperationalOrder order,
    OrderAction action,
    VoidCallback refresh,
  ) async {
    if (_busy != null) return;
    final s = AppLocalizations.of(context);
    if (action == OrderAction.payment || action == OrderAction.cancel) {
      final accepted = await confirmOrderAction(
        context,
        action == OrderAction.payment ? s.confirmCash : s.confirmCancelOrder,
      );
      if (!mounted || !accepted) return;
    }
    DateTime? scheduledFor;
    if (action == OrderAction.schedule) {
      final now = DateTime.now().toUtc().add(const Duration(hours: 7));
      final date = await showDatePicker(
        context: context,
        initialDate: now,
        firstDate: DateTime(now.year, now.month, now.day),
        lastDate: DateTime(2100),
      );
      if (!mounted || date == null) return;
      final time = await showTimePicker(
        context: context,
        initialTime: TimeOfDay.fromDateTime(
          now.add(const Duration(minutes: 30)),
        ),
      );
      if (!mounted || time == null) return;
      scheduledFor = DateTime.utc(
        date.year,
        date.month,
        date.day,
        time.hour,
        time.minute,
      ).subtract(const Duration(hours: 7));
    }
    await _run(
      order.id,
      () => ref
          .read(operationsApiProvider)
          .transition(
            widget.branch,
            order.id,
            action,
            scheduledFor: scheduledFor,
          ),
      refresh,
    );
  }

  Future<void> _run(
    String id,
    Future<void> Function() action,
    VoidCallback refresh,
  ) async {
    if (_busy != null) return;
    final s = AppLocalizations.of(context);
    setState(() {
      _busy = id;
      _feedback = null;
    });
    try {
      await action();
      if (mounted) refresh();
    } catch (error) {
      if (mounted) setState(() => _feedback = errorMessage(s, error));
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }
}

class _KitchenColumns extends StatelessWidget {
  const _KitchenColumns({required this.orders, required this.ticket});
  final List<OperationalOrder> orders;
  final Widget Function(OperationalOrder) ticket;

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final groups = [
      ('received', s.statusWaiting, const Color(0xff854d0e)),
      ('preparing', s.statusPreparing, const Color(0xff1e40af)),
      ('item_completed', s.statusReady, const Color(0xff064e3b)),
    ];
    return LayoutBuilder(
      builder: (context, constraints) {
        final wide = constraints.maxWidth >= 840;
        final children = <Widget>[
          for (final (status, label, color) in groups)
            Padding(
              padding: const EdgeInsets.all(4),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: const Color(0xff13281d),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(10),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      DinePill(
                        '$label · ${orders.where((order) => order.status == status).length}',
                        color: Colors.white,
                        background: color,
                      ),
                      const SizedBox(height: 8),
                      for (final order in orders.where(
                        (order) => order.status == status,
                      ))
                        ticket(order),
                    ],
                  ),
                ),
              ),
            ),
        ];
        return wide
            ? Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  for (final child in children) Expanded(child: child),
                ],
              )
            : Column(children: children);
      },
    );
  }
}

class _Ticket extends StatelessWidget {
  const _Ticket({
    required this.order,
    required this.kitchen,
    required this.busy,
    required this.action,
    required this.cook,
    required this.admin,
    required this.canPay,
  });
  final OperationalOrder order;
  final bool kitchen;
  final bool busy;
  final bool admin;
  final bool canPay;
  final ValueChanged<OrderAction>? action;
  final ValueChanged<OperationalItem>? cook;

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final actions = switch (order.status) {
      'pending_confirm' => {
        OrderAction.receive: s.receiveOrder,
        OrderAction.schedule: s.scheduleOrder,
        OrderAction.cancel: s.cancelOrder,
      },
      'received' => {OrderAction.cancel: s.cancelOrder},
      'preparing' when admin => {OrderAction.cancel: s.cancelOrder},
      'item_completed' => {
        OrderAction.dispatch: s.dispatchOrder,
        OrderAction.serve: s.serveOrder,
        if (admin) OrderAction.cancel: s.cancelOrder,
      },
      'serving' => {
        OrderAction.serve: s.serveOrder,
        if (admin) OrderAction.cancel: s.cancelOrder,
      },
      'served' when canPay => {OrderAction.payment: s.cashPayment},
      _ => <OrderAction, String>{},
    };
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Card(
        color: kitchen ? const Color(0xff1e293b) : null,
        clipBehavior: Clip.antiAlias,
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Wrap(
                spacing: 10,
                runSpacing: 6,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  if (order.queue?.label case final number?)
                    DinePill(
                      '#$number',
                      background: dineOrangeLight,
                      color: dineOrangeEnd,
                    ),
                  if (order.queue?.scheduled == true) DinePill(s.scheduleOrder),
                  Text(
                    order.table,
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  DinePill(
                    orderStatusLabel(s, order.status),
                    background: kitchen
                        ? const Color(0xff064e3b)
                        : dineOrangeLight,
                    color: kitchen
                        ? const Color(0xffa7f3d0)
                        : const Color(0xff9a3412),
                  ),
                ],
              ),
              if (!kitchen) SelectableText(order.id),
              if (kitchen && order.waitMinutes != null)
                Text(
                  '${order.waitMinutes} phút từ lúc vào bếp${order.alertAfter != null && order.waitMinutes! >= order.alertAfter! && order.status != 'item_completed' ? ' · Quá thời gian' : ''}',
                ),
              const SizedBox(height: 8),
              for (final item in order.items)
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: kitchen
                          ? switch (item.status) {
                              'preparing' => const Color(0xff1e3a5f),
                              'ready' || 'served' => const Color(0xff0f291e),
                              _ => const Color(0xff334155),
                            }
                          : Theme.of(context).colorScheme.surfaceContainerLow,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(10),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${item.quantity} × ${item.name}',
                            style: const TextStyle(fontWeight: FontWeight.w800),
                          ),
                          if (item.description(s).isNotEmpty)
                            Text(item.description(s)),
                          Text(orderStatusLabel(s, item.status)),
                          if (kitchen &&
                              [
                                'received',
                                'preparing',
                              ].contains(order.status) &&
                              ['pending', 'preparing'].contains(item.status))
                            FilledButton(
                              onPressed: busy ? null : () => cook?.call(item),
                              style: FilledButton.styleFrom(
                                foregroundColor: Colors.white,
                                backgroundColor: item.status == 'pending'
                                    ? const Color(0xff1d4ed8)
                                    : const Color(0xff047857),
                              ),
                              child: Text(
                                item.status == 'pending'
                                    ? s.startCooking
                                    : s.finishCooking,
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                ),
              if (order.total case final total?)
                Text(
                  money(context, total),
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              if (!kitchen && actions.isNotEmpty)
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    for (final entry in actions.entries)
                      if (entry.key == OrderAction.cancel)
                        OutlinedButton(
                          onPressed: busy
                              ? null
                              : () => action?.call(entry.key),
                          child: Text(entry.value),
                        )
                      else
                        DineAction(
                          label: entry.value,
                          onPressed: busy
                              ? null
                              : () => action?.call(entry.key),
                        ),
                  ],
                ),
            ],
          ),
        ),
      ),
    );
  }
}

Future<bool> confirmOrderAction(BuildContext context, String message) async {
  final s = AppLocalizations.of(context);
  return await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          content: Text(message),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: Text(s.cancel),
            ),
            DineAction(
              label: s.confirmAction,
              onPressed: () => Navigator.pop(context, true),
            ),
          ],
        ),
      ) ??
      false;
}
