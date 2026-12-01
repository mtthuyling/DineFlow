import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../core/authorized_api.dart';
import '../../../core/dine_widgets.dart';
import '../../../core/status_view.dart';
import '../../../l10n/app_localizations.dart';
import '../../menu/data/menu_api.dart';
import '../../operations/data/operations_api.dart';
import '../data/admin_api.dart';
import 'admin_editor.dart';
import 'staff_workspace_permissions.dart';

class AdminRecords extends ConsumerStatefulWidget {
  const AdminRecords({
    super.key,
    required this.section,
    required this.branch,
    required this.branches,
    required this.title,
  });
  final AdminSection section;
  final String branch;
  final List<Branch> branches;
  final String title;

  @override
  ConsumerState<AdminRecords> createState() => _AdminRecordsState();
}

class _AdminRecordsState extends ConsumerState<AdminRecords> {
  int _page = 1;

  AdminQuery get _query =>
      (branch: widget.branch, section: widget.section, page: _page);

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final provider = adminRecordsProvider(_query);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 12, 6),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  widget.title,
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
              IconButton(
                tooltip: s.refresh,
                onPressed: () => ref.invalidate(provider),
                icon: const Icon(LucideIcons.refreshCw),
              ),
              if (widget.section != AdminSection.dishes ||
                  ref.watch(adminCategoriesProvider).hasValue)
                IconButton(
                  tooltip: s.createRecord,
                  onPressed: () => _edit(),
                  icon: const Icon(LucideIcons.plus),
                ),
            ],
          ),
        ),
        if (widget.section == AdminSection.dishes &&
            ref.watch(adminCategoriesProvider).hasError)
          requestFailed(
            context,
            ref.watch(adminCategoriesProvider).error!,
            () => ref.invalidate(adminCategoriesProvider),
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
                data: (data) => data.rows.isEmpty && _page == 1
                    ? StatusView(icon: LucideIcons.list, message: s.noRecords)
                    : ListView(
                        padding: const EdgeInsets.all(16),
                        children: [
                          for (final row in data.rows)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 8),
                              child: Card(
                                child: ListTile(
                                  title: Text(row['name'] as String),
                                  subtitle: Text(_subtitle(s, row)),
                                  trailing: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      if (widget.section == AdminSection.staff)
                                        IconButton(
                                          tooltip: s.workspacePermissions,
                                          onPressed: () => _permissions(row),
                                          icon: const Icon(
                                            Icons.manage_accounts_outlined,
                                          ),
                                        ),
                                      const Icon(LucideIcons.chevronRight),
                                    ],
                                  ),
                                  onTap: () =>
                                      widget.section == AdminSection.dishes
                                      ? _dish(row)
                                      : _edit(row),
                                ),
                              ),
                            ),
                          PageControls(
                            page: _page,
                            lastPage: data.lastPage,
                            change: (page) => setState(() => _page = page),
                          ),
                        ],
                      ),
              ),
        ),
      ],
    );
  }

  String _subtitle(AppLocalizations s, Json row) => switch (widget.section) {
    AdminSection.staff =>
      '${(row['branch_workspaces'] as List? ?? [row['role']]).map((role) => _roleLabel(s, role)).join(', ')} · ${row['status'] == 'locked' ? s.lockedLabel : s.activeLabel}',
    AdminSection.dishes => money(context, row['price'] as int),
    AdminSection.branches => row['address'] as String,
    _ => apiFlag(row['active']) ? s.activeLabel : s.inactiveLabel,
  };

  Future<void> _permissions(Json row) async {
    final saved = await editStaffWorkspaces(
      context,
      query: (branch: widget.branch, user: row['id'].toString()),
      name: row['name'] as String,
      branchName:
          widget.branches
              .where((branch) => branch.id == widget.branch)
              .firstOrNull
              ?.name ??
          widget.branch,
    );
    if (!mounted || !saved) return;
    ref.invalidate(adminRecordsProvider);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(AppLocalizations.of(context).workspacePermissionsSaved),
      ),
    );
  }

  Future<void> _dish(Json row) async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (_) => _DishAdminSheet(
        item: row,
        branch: widget.branch,
        edit: () => _edit(row),
      ),
    );
  }

  Future<void> _edit([Json? row]) async {
    final s = AppLocalizations.of(context);
    final creating = row == null;
    final staff = widget.section == AdminSection.staff;
    final catalog = staff ? null : catalogPath(widget.section);
    final path = staff
        ? (creating
              ? 'admin/branches/${pathId(widget.branch)}/staff'
              : 'admin/staff/${pathId(row['id'])}')
        : (creating ? catalog! : '$catalog/${pathId(row['id'])}');
    final initial = Json.of(row ?? {});
    final requiredName = AdminField('name', s.name, required: true);
    final fields = switch (widget.section) {
      AdminSection.branches => [
        requiredName,
        AdminField('address', s.addressLabel, required: true),
        AdminField('phone', s.phoneLabel, required: true),
        AdminField('open_hours', s.openHours, required: true),
        AdminField(
          'status',
          s.recordStatus,
          kind: FieldKind.choice,
          choices: {
            'open': s.branchOpen,
            'closed': s.branchClosed,
            'maintenance': s.branchMaintenance,
          },
        ),
      ],
      AdminSection.categories => [
        requiredName,
        AdminField('display_order', s.displayOrder, kind: FieldKind.integer),
        AdminField('active', s.activeLabel, kind: FieldKind.flag),
      ],
      AdminSection.dishes => [
        requiredName,
        AdminField(
          'category_id',
          s.category,
          kind: FieldKind.choice,
          required: true,
          choices: {
            for (final category
                in ref.read(adminCategoriesProvider).asData?.value ?? <Json>[])
              category['id'] as String: category['name'] as String,
          },
        ),
        AdminField(
          'price',
          s.priceLabel,
          kind: FieldKind.integer,
          required: true,
        ),
        AdminField('description', s.descriptionLabel, nullable: true),
        AdminField('image', s.imageUrl, nullable: true),
        AdminField('is_available', s.activeLabel, kind: FieldKind.flag),
        AdminField('is_best_seller', s.bestSeller, kind: FieldKind.flag),
        AdminField('is_new', s.newDish, kind: FieldKind.flag),
      ],
      AdminSection.staff => [
        if (creating) AdminField('firebase_uid', s.firebaseUid, required: true),
        requiredName,
        AdminField(
          'role',
          s.roleLabel,
          kind: FieldKind.choice,
          required: true,
          choices: {
            for (final role in ['staff', 'kitchen', 'manager'])
              role: _roleLabel(s, role),
          },
        ),
        if (!creating) ...[
          AdminField(
            'status',
            s.recordStatus,
            kind: FieldKind.choice,
            choices: {'active': s.activeLabel, 'locked': s.lockedLabel},
          ),
          AdminField(
            'branch_ids',
            s.branchesTitle,
            kind: FieldKind.multiple,
            required: true,
            choices: {
              for (final branch in widget.branches) branch.id: branch.name,
            },
          ),
        ],
      ],
      _ => <AdminField>[],
    };
    if (creating) {
      if (widget.section == AdminSection.categories) initial['active'] = true;
      if (widget.section == AdminSection.dishes) initial['is_available'] = true;
    }
    final saved = await editAdminRecord(
      context,
      title: creating ? s.createRecord : s.editRecord,
      method: creating ? 'POST' : 'PATCH',
      path: path,
      fields: fields,
      initial: initial,
    );
    if (!mounted || !saved) return;
    ref.invalidate(adminRecordsProvider);
    if (widget.section == AdminSection.branches) {
      ref.invalidate(adminBranchesProvider);
    }
    if (widget.section == AdminSection.categories) {
      ref.invalidate(adminCategoriesProvider);
    }
    if (widget.section == AdminSection.dishes) {
      ref.invalidate(adminDishProvider);
    }
  }

  String _roleLabel(AppLocalizations s, Object? role) => switch (role) {
    'staff' => s.staffRole,
    'kitchen' => s.kitchenRole,
    'cashier' => s.cashierRole,
    'manager' => s.managerRole,
    _ => role?.toString() ?? '',
  };
}

class _DishAdminSheet extends ConsumerWidget {
  const _DishAdminSheet({
    required this.item,
    required this.branch,
    required this.edit,
  });
  final Json item;
  final String branch;
  final Future<void> Function() edit;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppLocalizations.of(context);
    final id = item['id'] as String;
    final source = adminDishProvider(id);
    final menus = branchMenuProvider(branch);
    final types = {
      'sizes': s.dishSize,
      'toppings': s.dishToppings,
      'ingredients': s.ingredientsLabel,
    };
    return SafeArea(
      top: false,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              item['name'] as String,
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton(
                onPressed: () async {
                  Navigator.pop(context);
                  await edit();
                },
                child: Text(s.editRecord),
              ),
            ),
            ref
                .watch(menus)
                .when(
                  loading: () => const LinearProgressIndicator(),
                  error: (error, _) => requestFailed(
                    context,
                    error,
                    () => ref.invalidate(menus),
                  ),
                  data: (rows) {
                    final row = rows
                        .where((row) => row['menu_item_id'] == id)
                        .firstOrNull;
                    return OutlinedButton(
                      onPressed: () async {
                        final saved = await editAdminRecord(
                          context,
                          title: s.branchAvailability,
                          method: 'PUT',
                          path:
                              'admin/branches/${pathId(branch)}/menu-items/${pathId(id)}',
                          fields: [
                            AdminField(
                              'is_available',
                              s.activeLabel,
                              kind: FieldKind.flag,
                            ),
                            AdminField(
                              'price',
                              s.branchPrice,
                              kind: FieldKind.integer,
                              nullable: true,
                            ),
                          ],
                          initial: {
                            'is_available': row?['is_available'] ?? true,
                            'price': row?['price'],
                          },
                        );
                        if (context.mounted && saved) ref.invalidate(menus);
                      },
                      child: Text(s.branchAvailability),
                    );
                  },
                ),
            ref
                .watch(source)
                .when(
                  loading: () => const LinearProgressIndicator(),
                  error: (error, _) => requestFailed(
                    context,
                    error,
                    () => ref.invalidate(source),
                  ),
                  data: (dish) => Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (final entry in types.entries) ...[
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                entry.value,
                                style: Theme.of(context).textTheme.titleMedium,
                              ),
                            ),
                            IconButton(
                              tooltip: '${s.createRecord} · ${entry.value}',
                              icon: const Icon(LucideIcons.plus),
                              onPressed: () => _option(
                                context,
                                ref,
                                id,
                                entry.key,
                                entry.value,
                              ),
                            ),
                          ],
                        ),
                        for (final option
                            in (dish[entry.key] as List).cast<Json>())
                          ListTile(
                            title: Text(option['name'] as String),
                            subtitle: Text(
                              apiFlag(option['active'])
                                  ? s.activeLabel
                                  : s.inactiveLabel,
                            ),
                            trailing: const Icon(LucideIcons.pencil),
                            onTap: () => _option(
                              context,
                              ref,
                              id,
                              entry.key,
                              entry.value,
                              option,
                            ),
                          ),
                      ],
                    ],
                  ),
                ),
          ],
        ),
      ),
    );
  }

  Future<void> _option(
    BuildContext context,
    WidgetRef ref,
    String id,
    String type,
    String label, [
    Json? option,
  ]) async {
    final s = AppLocalizations.of(context);
    final prefix = 'admin/menu-items/${pathId(id)}/options/$type';
    final saved = await editAdminRecord(
      context,
      title: label,
      method: option == null ? 'POST' : 'PATCH',
      path: option == null ? prefix : '$prefix/${pathId(option['id'])}',
      fields: [
        AdminField('name', s.name, required: true),
        if (type != 'ingredients')
          AdminField(
            'price',
            s.priceLabel,
            kind: FieldKind.integer,
            required: true,
          ),
        AdminField('sort_order', s.displayOrder, kind: FieldKind.integer),
        AdminField('active', s.activeLabel, kind: FieldKind.flag),
      ],
      initial: option ?? {'active': true},
    );
    if (context.mounted && saved) ref.invalidate(adminDishProvider(id));
  }
}
