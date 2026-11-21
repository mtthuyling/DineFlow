import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/product_navigation.dart';
import '../../auth/domain/account.dart';
import '../../tables/presentation/tables_page.dart';
import '../data/service_desk.dart';
import 'order_boards.dart';
import 'service_desk.dart';

class StaffNavigation extends ConsumerStatefulWidget {
  const StaffNavigation({super.key, required this.branch});
  final String branch;
  @override
  ConsumerState<StaffNavigation> createState() => _StaffNavigationState();
}

class _StaffNavigationState extends ConsumerState<StaffNavigation> {
  int index = 0;
  @override
  Widget build(BuildContext context) {
    final desk = ref.watch(deskProvider(widget.branch)).asData?.value;
    final count = desk == null
        ? 0
        : [
            'support',
            'payments',
            'participants',
          ].fold<int>(0, (n, k) => n + (desk[k] as List? ?? []).length);
    return Column(
      children: [
        Expanded(
          child: switch (index) {
            0 => TablesPage(
              branch: widget.branch,
              workspace: AccountRole.staff,
            ),
            1 => DefaultTabController(
              length: 2,
              child: Column(
                children: [
                  const TabBar(
                    tabs: [
                      Tab(text: 'Đơn hàng'),
                      Tab(text: 'Hàng đợi'),
                    ],
                  ),
                  Expanded(
                    child: TabBarView(
                      children: [
                        ServiceOrders(
                          branch: widget.branch,
                          role: AccountRole.staff,
                        ),
                        LiveQueueBoard(branch: widget.branch),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            _ => ServiceDesk(branch: widget.branch),
          },
        ),
        ProductNavigation(
          selected: index,
          onSelect: (i) {
            if (i == 3) {
              context.push('/account');
            } else {
              setState(() => index = i);
            }
          },
          tabs: [
            (label: 'Bàn', icon: Icons.table_restaurant, count: 0),
            (label: 'Đơn hàng', icon: Icons.receipt_long, count: 0),
            (
              label: 'Thông báo',
              icon: Icons.notifications_outlined,
              count: count,
            ),
            (label: 'Tài khoản', icon: Icons.person_outline, count: 0),
          ],
        ),
      ],
    );
  }
}
