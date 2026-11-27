import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../core/app_theme.dart';
import '../../../core/dine_widgets.dart';
import '../../../core/network.dart';
import '../../../core/status_view.dart';
import '../../../l10n/app_localizations.dart';
import '../../admin/presentation/admin_workspace.dart';
import '../../auth/domain/account.dart';
import '../../menu/data/menu_api.dart';
import 'staff_navigation.dart';
import 'manager_workspace.dart';
import '../data/operations_api.dart';
import 'order_boards.dart';

class WorkspaceBody extends ConsumerWidget {
  const WorkspaceBody({super.key, required this.account, required this.role});
  final Account account;
  final AccountRole role;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppLocalizations.of(context);
    if (ref.watch(offlineProvider).asData?.value == true) {
      return StatusView(icon: LucideIcons.wifiOff, message: s.offline);
    }
    final admin = role == AccountRole.admin;
    final source = admin ? adminBranchesProvider : branchesProvider;
    final data = ref.watch(source);
    final preferred = ref.watch(operationalBranchProvider);
    if (admin && !data.hasValue) {
      if (data.hasError) {
        return requestFailed(
          context,
          data.error!,
          () => ref.invalidate(source),
        );
      }
      return const Center(child: CircularProgressIndicator());
    }
    final known = data.asData?.value ?? <Branch>[];
    final branches = admin
        ? known
        : [
            for (final id in account.branchesFor(role))
              known.where((entry) => entry.id == id).firstOrNull ??
                  (id: id, name: id),
          ];
    if (branches.isEmpty) {
      return StatusView(icon: LucideIcons.store, message: s.noBranches);
    }
    final branch =
        branches.where((entry) => entry.id == preferred).firstOrNull ??
        branches.first;
    final kitchen = role == AccountRole.kitchen;
    final dark = kitchen || Theme.of(context).brightness == Brightness.dark;
    final content = ColoredBox(
      color: kitchen
          ? const Color(0xff09130e)
          : dark
          ? dineInk
          : dineCream,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Material(
            color: kitchen
                ? const Color(0xff13281d)
                : Theme.of(context).colorScheme.surface,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
              child: Row(
                children: [
                  const Icon(LucideIcons.mapPin, color: dineOrange, size: 19),
                  const SizedBox(width: 10),
                  Expanded(
                    child: DropdownButtonHideUnderline(
                      child: DropdownButton<String>(
                        value: branch.id,
                        isExpanded: true,
                        dropdownColor: kitchen ? const Color(0xff13281d) : null,
                        style: kitchen
                            ? const TextStyle(
                                color: Colors.white,
                                fontFamily: 'Plus Jakarta Sans',
                              )
                            : null,
                        iconEnabledColor: kitchen ? Colors.white : null,
                        items: [
                          for (final entry in branches)
                            DropdownMenuItem(
                              value: entry.id,
                              child: Text(
                                entry.name,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                        ],
                        onChanged: (id) {
                          if (id != null) {
                            ref
                                .read(operationalBranchProvider.notifier)
                                .select(id);
                          }
                        },
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          Expanded(
            child: switch (role) {
              AccountRole.admin => AdminWorkspace(
                branch: branch.id,
                branches: branches,
              ),
              AccountRole.kitchen => KitchenBoard(branch: branch.id),
              AccountRole.manager => ManagerWorkspace(
                key: ValueKey(branch.id),
                branch: branch.id,
              ),
              AccountRole.staff => StaffNavigation(
                key: ValueKey(branch.id),
                branch: branch.id,
              ),
            },
          ),
        ],
      ),
    );
    return SafeArea(
      child: kitchen
          ? Theme(data: dineFlowTheme(Brightness.dark), child: content)
          : content,
    );
  }
}
