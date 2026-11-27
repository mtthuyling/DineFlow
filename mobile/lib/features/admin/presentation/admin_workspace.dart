import '../../../core/authorized_api.dart';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../core/app_theme.dart';
import '../../../core/product_navigation.dart';

import 'package:go_router/go_router.dart';

import '../../../core/dine_widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/domain/account.dart';
import '../../menu/data/menu_api.dart';
import '../../operations/presentation/order_boards.dart';
import '../../tables/data/tables_api.dart';
import '../../tables/presentation/tables_page.dart';
import '../data/admin_api.dart';
import 'admin_records.dart';
import 'restaurant_profile_form.dart';
import '../../operations/presentation/service_desk.dart';
import 'staff_approvals.dart';

class AdminWorkspace extends StatefulWidget {
  const AdminWorkspace({
    super.key,
    required this.branch,
    required this.branches,
  });
  final String branch;
  final List<Branch> branches;

  @override
  State<AdminWorkspace> createState() => _AdminWorkspaceState();
}

class _AdminWorkspaceState extends State<AdminWorkspace> {
  AdminSection _section = AdminSection.dashboard;

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final entries = {
      AdminSection.restaurant: ('Nhà hàng', Icons.storefront),
      AdminSection.payments: ('Thanh toán và yêu cầu', Icons.payments_outlined),
      AdminSection.dashboard: (s.dashboard, LucideIcons.layoutDashboard),
      AdminSection.branches: (s.branchesTitle, LucideIcons.store),
      AdminSection.tables: (s.tables, LucideIcons.layoutGrid),
      AdminSection.categories: (s.categoriesTitle, LucideIcons.layers),
      AdminSection.dishes: (s.dishesTitle, LucideIcons.utensils),
      AdminSection.staff: (s.personnel, LucideIcons.users),
      AdminSection.approvals: (s.approvals, LucideIcons.userCheck),
      AdminSection.orders: (s.orders, LucideIcons.receipt),
      AdminSection.revenue: (s.revenue, LucideIcons.chartColumn),
    };
    final content = KeyedSubtree(
      key: ValueKey((widget.branch, _section)),
      child: switch (_section) {
        AdminSection.restaurant => const RestaurantProfileForm(),
        AdminSection.payments => ServiceDesk(branch: widget.branch),
        AdminSection.dashboard => BranchRevenuePane(
          branch: widget.branch,
          dashboard: true,
        ),
        AdminSection.revenue => BranchRevenuePane(branch: widget.branch),
        AdminSection.tables => TablesPage(
          branch: widget.branch,
          workspace: AccountRole.admin,
        ),
        AdminSection.orders => ServiceOrders(
          branch: widget.branch,
          role: AccountRole.admin,
        ),
        AdminSection.approvals => const StaffApprovals(),
        _ => AdminRecords(
          section: _section,
          branch: widget.branch,
          branches: widget.branches,
          title: entries[_section]!.$1,
        ),
      },
    );
    return LayoutBuilder(
      builder: (context, constraints) {
        final wide = constraints.maxWidth >= 850;
        if (!wide) {
          const groups = [
            [AdminSection.dashboard],
            [AdminSection.tables, AdminSection.orders, AdminSection.payments],
            [AdminSection.revenue],
            [
              AdminSection.branches,
              AdminSection.restaurant,
              AdminSection.categories,
              AdminSection.dishes,
              AdminSection.staff,
              AdminSection.approvals,
            ],
          ];
          final group = groups.indexWhere((list) => list.contains(_section));
          return Column(
            children: [
              if (groups[group].length > 1)
                SizedBox(
                  width: double.infinity,
                  child: ColoredBox(
                    color: dineGreen,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: DropdownButtonHideUnderline(
                        child: DropdownButton<AdminSection>(
                          isExpanded: true,
                          value: _section,
                          dropdownColor: dineGreen,
                          iconEnabledColor: Colors.white,
                          style: const TextStyle(
                            color: Colors.white,
                            fontFamily: 'Plus Jakarta Sans',
                          ),
                          items: [
                            for (final entry in entries.entries.where(
                              (entry) => groups[group].contains(entry.key),
                            ))
                              DropdownMenuItem(
                                value: entry.key,
                                child: Text(
                                  entry.value.$1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                          ],
                          onChanged: (section) {
                            if (section != null) {
                              setState(() => _section = section);
                            }
                          },
                        ),
                      ),
                    ),
                  ),
                ),
              Expanded(child: content),
              ProductNavigation(
                selected: group,
                onSelect: (i) {
                  if (i == 4) {
                    context.push('/account');
                  } else {
                    setState(() => _section = groups[i].first);
                  }
                },
                tabs: const [
                  (
                    label: 'Tổng quan',
                    icon: Icons.dashboard_outlined,
                    count: 0,
                  ),
                  (label: 'Vận hành', icon: Icons.table_restaurant, count: 0),
                  (label: 'Báo cáo', icon: Icons.bar_chart, count: 0),
                  (label: 'Quản lý', icon: Icons.tune, count: 0),
                  (label: 'Tài khoản', icon: Icons.person_outline, count: 0),
                ],
              ),
            ],
          );
        }
        return Row(
          children: [
            SizedBox(
              width: 260,
              child: ColoredBox(
                color: dineGreen,
                child: ListView(
                  padding: const EdgeInsets.all(12),
                  children: [
                    for (final entry in entries.entries)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            gradient: entry.key == _section
                                ? dineGradient
                                : null,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: ListTile(
                            textColor: Colors.white,
                            iconColor: Colors.white,
                            leading: Icon(entry.value.$2),
                            title: Text(entry.value.$1),
                            onTap: () => setState(() => _section = entry.key),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
            Expanded(child: content),
          ],
        );
      },
    );
  }
}

class BranchRevenuePane extends ConsumerStatefulWidget {
  const BranchRevenuePane({
    super.key,
    required this.branch,
    this.dashboard = false,
  });
  final String branch;
  final bool dashboard;

  @override
  ConsumerState<BranchRevenuePane> createState() => _BranchRevenuePaneState();
}

class _BranchRevenuePaneState extends ConsumerState<BranchRevenuePane> {
  DateTime _from = _today();
  DateTime _to = _today();

  static DateTime _today() {
    final local = DateTime.now().toUtc().add(const Duration(hours: 7));
    return DateTime(local.year, local.month, local.day);
  }

  String _date(DateTime date) => date.toIso8601String().substring(0, 10);

  Future<void> _select(bool from) async {
    final value = await showDatePicker(
      context: context,
      initialDate: from ? _from : _to,
      firstDate: DateTime(2020),
      lastDate: DateTime(2100),
    );
    if (!mounted || value == null) return;
    setState(() {
      if (from) {
        _from = value;
        if (_to.isBefore(value)) _to = value;
      } else {
        _to = value;
        if (_from.isAfter(value)) _from = value;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final query = (
      branch: widget.branch,
      from: _date(_from),
      to: _date(_to),
      weeklyTrend: widget.dashboard,
    );
    final source = revenueProvider(query);
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          widget.dashboard ? s.dashboard : s.revenue,
          style: Theme.of(context).textTheme.headlineMedium,
        ),
        const SizedBox(height: 12),
        if (!widget.dashboard)
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              OutlinedButton.icon(
                onPressed: () => _select(true),
                icon: const Icon(LucideIcons.calendar),
                label: Text('${s.dateFrom} ${query.from}'),
              ),
              OutlinedButton.icon(
                onPressed: () => _select(false),
                icon: const Icon(LucideIcons.calendar),
                label: Text('${s.dateTo} ${query.to}'),
              ),
            ],
          )
        else
          Text(query.from),
        const SizedBox(height: 14),
        ref
            .watch(source)
            .when(
              loading: () => const LinearProgressIndicator(),
              error: (error, _) =>
                  requestFailed(context, error, () => ref.invalidate(source)),
              data: (data) => Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  _Metric(
                    'Doanh thu thuần',
                    money(context, data.total),
                    LucideIcons.wallet,
                    dineOrangeEnd,
                  ),
                  _Metric(
                    'Đơn trong kỳ',
                    '${data.orders}',
                    Icons.receipt_long,
                    dineGreen,
                  ),
                  _Metric(
                    'Hóa đơn chờ thu',
                    '${data.pending}',
                    Icons.payments_outlined,
                    dineGreen,
                  ),
                  if (!widget.dashboard) ...[
                    _Metric(
                      'Tiền mặt',
                      money(context, data.cash),
                      Icons.payments_outlined,
                      dineGreen,
                    ),
                    _Metric(
                      'Chuyển khoản',
                      money(context, data.bank),
                      Icons.account_balance_outlined,
                      dineGreen,
                    ),
                    _Metric(
                      'Hoàn tiền',
                      money(context, data.refunds),
                      Icons.currency_exchange,
                      dineGreen,
                    ),
                  ],
                  if (data.branchStatus case final status?)
                    _Metric(
                      'Chi nhánh',
                      switch (status) {
                        'open' => s.branchOpen,
                        'closed' => 'Đã đóng',
                        'maintenance' => 'Bảo trì',
                        _ => status,
                      },
                      Icons.storefront,
                      dineGreen,
                    ),
                  if (data.days.isNotEmpty) _DailyRevenue(days: data.days),
                  for (final item in data.top)
                    _Metric(
                      item['name'] as String,
                      '${item['quantity']} phần',
                      Icons.restaurant_menu,
                      dineGreen,
                    ),
                  _Metric(
                    s.paidOrders,
                    '${data.paid}',
                    LucideIcons.receipt,
                    const Color(0xff1d4ed8),
                  ),
                ],
              ),
            ),
        if (widget.dashboard) ...[
          const SizedBox(height: 12),
          ref
              .watch(tablesProvider(widget.branch))
              .when(
                loading: () => const LinearProgressIndicator(),
                error: (error, _) => requestFailed(
                  context,
                  error,
                  () => ref.invalidate(tablesProvider(widget.branch)),
                ),
                data: (tables) => Wrap(
                  spacing: 10,
                  runSpacing: 10,
                  children: [
                    _Metric(
                      s.tableAvailable,
                      '${tables.where((table) => table.active && table.sessionId == null).length}',
                      LucideIcons.layoutGrid,
                      dineGreen,
                    ),
                    _Metric(
                      s.tableOccupied,
                      '${tables.where((table) => table.sessionId != null).length}',
                      LucideIcons.users,
                      const Color(0xff92400e),
                    ),
                  ],
                ),
              ),
        ],
      ],
    );
  }
}

class _DailyRevenue extends StatelessWidget {
  const _DailyRevenue({required this.days});
  final List<Json> days;

  @override
  Widget build(BuildContext context) {
    final largest = days.fold<int>(0, (max, day) {
      final amount = (day['net'] as int).abs();
      return amount > max ? amount : max;
    });
    return SizedBox(
      width: double.infinity,
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Doanh thu thuần theo ngày',
                style: Theme.of(context).textTheme.titleMedium,
              ),
              for (final day in days) ...[
                const SizedBox(height: 8),
                Wrap(
                  spacing: 12,
                  children: [
                    Text(day['date'] as String),
                    Text(money(context, day['net'] as int)),
                  ],
                ),
                LinearProgressIndicator(
                  value: largest == 0 ? 0 : (day['net'] as int).abs() / largest,
                  color: (day['net'] as int) < 0
                      ? Theme.of(context).colorScheme.error
                      : null,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _Metric extends StatelessWidget {
  const _Metric(this.label, this.value, this.icon, this.color);
  final String label;
  final String value;
  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: 248,
    child: Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: color),
            Text(label),
            Text(value, style: Theme.of(context).textTheme.titleLarge),
          ],
        ),
      ),
    ),
  );
}
