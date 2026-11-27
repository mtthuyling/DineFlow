import 'package:flutter/material.dart';

import '../../../l10n/app_localizations.dart';
import '../../admin/presentation/admin_workspace.dart';
import '../../auth/domain/account.dart';
import '../../tables/presentation/tables_page.dart';
import 'menu_availability.dart';
import 'order_boards.dart';
import 'service_desk.dart';

/// Operations available to a manager, scoped to the selected assigned branch.
class ManagerWorkspace extends StatelessWidget {
  const ManagerWorkspace({super.key, required this.branch});

  final String branch;

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final en = Localizations.localeOf(context).languageCode == 'en';
    return DefaultTabController(
      length: 6,
      child: Column(
        children: [
          Material(
            color: Theme.of(context).colorScheme.surface,
            child: TabBar(
              isScrollable: true,
              tabAlignment: TabAlignment.start,
              tabs: [
                Tab(
                  text: s.dashboard,
                  icon: const Icon(Icons.dashboard_outlined),
                ),
                Tab(text: s.tables, icon: const Icon(Icons.table_restaurant)),
                Tab(
                  text: s.orders,
                  icon: const Icon(Icons.receipt_long_outlined),
                ),
                Tab(
                  text: en ? 'Dish availability' : 'Tình trạng món',
                  icon: const Icon(Icons.restaurant_menu),
                ),
                Tab(
                  text: en ? 'Guest requests' : 'Yêu cầu khách',
                  icon: const Icon(Icons.room_service_outlined),
                ),
                Tab(text: s.revenue, icon: const Icon(Icons.bar_chart)),
              ],
            ),
          ),
          Expanded(
            child: TabBarView(
              children: [
                BranchRevenuePane(branch: branch, dashboard: true),
                TablesPage(branch: branch, workspace: AccountRole.manager),
                ServiceOrders(branch: branch, role: AccountRole.manager),
                MenuAvailability(branch: branch),
                ServiceDesk(branch: branch),
                BranchRevenuePane(branch: branch),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
