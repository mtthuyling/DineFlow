import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../core/app_theme.dart';
import '../../../core/dine_widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../data/active_role.dart';
import '../data/session.dart';
import '../domain/account.dart';

String roleLabel(AppLocalizations s, AccountRole role) => switch (role) {
  AccountRole.staff => s.staffRole,
  AccountRole.kitchen => s.kitchenRole,
  AccountRole.manager => s.managerRole,
  AccountRole.admin => s.adminRole,
};

String roleDescription(AppLocalizations s, AccountRole role) => switch (role) {
  AccountRole.staff => s.roleDescriptionStaff,
  AccountRole.kitchen => s.roleDescriptionKitchen,
  AccountRole.manager => s.roleDescriptionManager,
  AccountRole.admin => s.roleDescriptionAdmin,
};

IconData _roleIcon(AccountRole role) => switch (role) {
  AccountRole.staff => LucideIcons.layoutGrid,
  AccountRole.kitchen => LucideIcons.chefHat,
  AccountRole.manager => LucideIcons.store,
  AccountRole.admin => LucideIcons.shield,
};

void _openRole(BuildContext context, WidgetRef ref, AccountRole role) {
  if (ref.read(roleSelectionProvider.notifier).select(role)) {
    context.go(role.route);
  }
}

class RoleSwitcher extends ConsumerWidget {
  const RoleSwitcher({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final profile = ref.watch(accountProvider);
    final account = profile.asData?.value;
    final active = ref.watch(activeRoleProvider);
    if (profile.isLoading || account == null || account.roles.length < 2) {
      return const SizedBox.shrink();
    }
    final s = AppLocalizations.of(context);
    return PopupMenuButton<AccountRole>(
      tooltip: s.switchWorkspace,
      initialValue: active,
      icon: MediaQuery.sizeOf(context).width < 600
          ? const Icon(Icons.grid_view_outlined)
          : null,
      child: MediaQuery.sizeOf(context).width >= 600
          ? Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.grid_view_outlined),
                  const SizedBox(width: 8),
                  Text(s.switchWorkspace),
                ],
              ),
            )
          : null,
      onSelected: (role) => _openRole(context, ref, role),
      itemBuilder: (_) => [
        for (final role in account.roles)
          PopupMenuItem(
            value: role,
            enabled: account.canActivate(role),
            child: ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(_roleIcon(role)),
              title: Text(roleLabel(s, role)),
            ),
          ),
      ],
    );
  }
}

class RoleSelectionPage extends ConsumerWidget {
  const RoleSelectionPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppLocalizations.of(context);
    final account = ref.watch(accountProvider).asData?.value;
    final active = ref.watch(activeRoleProvider);
    final requested = ref.watch(signInRoleProvider);
    final uid = ref.watch(identityProvider).asData?.value?.uid;
    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 64,
        title: DineBrand(title: s.chooseWorkspace),
        actions: [
          if (ref.watch(authProvider) case final auth?)
            IconButton(
              tooltip: s.logout,
              icon: const Icon(LucideIcons.logOut),
              onPressed: () async {
                try {
                  await signOut(auth);
                } catch (error) {
                  if (context.mounted) {
                    ScaffoldMessenger.of(context)
                        .showSnackBar(SnackBar(content: Text(s.actionError)));
                  }
                }
              },
            ),
        ],
      ),
      body: ColoredBox(
        color: dineCream,
        child: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 920),
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Padding(
                    padding: const EdgeInsets.only(bottom: 24),
                    child: Text(
                      ref.watch(identityProvider).asData?.value?.email ??
                          s.authChooseRole,
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                  ),
                  if (requested?.role != null &&
                      requested != null &&
                      uid != null &&
                      requested.uid == uid &&
                      account?.canActivate(requested.role) != true)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Text(
                        s.activeRoleUnavailable,
                        style: TextStyle(
                          color: Theme.of(context).colorScheme.error,
                        ),
                      ),
                    ),
                  LayoutBuilder(
                    builder: (context, constraints) {
                      final columns = constraints.maxWidth >= 640 ? 2 : 1;
                      return Wrap(
                        spacing: 12,
                        runSpacing: 12,
                        children: [
                          for (final role in account?.roles ?? <AccountRole>[])
                            SizedBox(
                              width:
                                  (constraints.maxWidth - (columns - 1) * 12) /
                                  columns,
                              child: Card(
                                clipBehavior: Clip.antiAlias,
                                child: ListTile(
                                  contentPadding: const EdgeInsets.symmetric(
                                    horizontal: 20,
                                    vertical: 16,
                                  ),
                                  enabled: account?.canActivate(role) == true,
                                  selected: role == active,
                                  leading: CircleAvatar(
                                    backgroundColor: dineOrangeLight,
                                    child: Icon(
                                      _roleIcon(role),
                                      color: dineOrangeEnd,
                                    ),
                                  ),
                                  title: Text(
                                    roleLabel(s, role),
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  subtitle: Padding(
                                    padding: const EdgeInsets.only(top: 6),
                                    child: Text(
                                      account?.canActivate(role) == true
                                          ? roleDescription(s, role)
                                          : s.accountNeedsBranch,
                                    ),
                                  ),
                                  trailing: const Icon(
                                    LucideIcons.chevronRight,
                                  ),
                                  onTap: () => _openRole(context, ref, role),
                                ),
                              ),
                            ),
                        ],
                      );
                    },
                  ),
                  const SizedBox(height: 16),
                  TextButton.icon(
                    onPressed: () => context.go('/menu'),
                    icon: const Icon(Icons.restaurant_menu),
                    label: Text(s.menu),
                  ),
                  OutlinedButton.icon(
                    onPressed: () => context.go('/registration'),
                    icon: const Icon(Icons.person_add_alt),
                    label: Text(s.registerWorkspace),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
