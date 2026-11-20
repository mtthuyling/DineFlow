import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network.dart';
import '../../../core/status_view.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/domain/account.dart';
import '../../menu/data/menu_api.dart';
import '../data/tables_api.dart';

class TablesPage extends ConsumerStatefulWidget {
  const TablesPage({super.key, required this.account, required this.workspace});

  final Account account;
  final AccountRole workspace;

  @override
  ConsumerState<TablesPage> createState() => _TablesPageState();
}

class _TablesPageState extends ConsumerState<TablesPage> {
  String? _branch;
  bool _busy = false;

  bool get _canEdit => const {
    AccountRole.manager,
    AccountRole.admin,
  }.contains(widget.workspace);

  @override
  Widget build(BuildContext context) {
    final strings = AppLocalizations.of(context);
    final offline = ref.watch(offlineProvider).asData?.value == true;
    final branches = ref.watch(branchesProvider);
    final List<Branch>? allowed = widget.account.role == AccountRole.admin
        ? branches.asData?.value
        : widget.account.branchIds
              .map(
                (id) => (
                  id: id,
                  name:
                      branches.asData?.value
                          .where((branch) => branch.id == id)
                          .firstOrNull
                          ?.name ??
                      id,
                ),
              )
              .toList();
    if (offline) {
      return StatusView(icon: Icons.wifi_off, message: strings.offline);
    }
    if (allowed == null) {
      return branches.hasError
          ? StatusView(
              icon: Icons.error_outline,
              message: errorMessage(strings, branches.error!),
              action: TextButton(
                onPressed: () => ref.invalidate(branchesProvider),
                child: Text(strings.retry),
              ),
            )
          : Center(
              child: CircularProgressIndicator(semanticsLabel: strings.loading),
            );
    }
    if (allowed.isEmpty) {
      return StatusView(
        icon: Icons.storefront_outlined,
        message: strings.noBranches,
      );
    }
    final branch = allowed.any((entry) => entry.id == _branch)
        ? _branch!
        : allowed.first.id;
    final provider = tablesProvider(branch);
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Expanded(
                child: DropdownButton<String>(
                  value: branch,
                  isExpanded: true,
                  items: allowed
                      .map(
                        (entry) => DropdownMenuItem(
                          value: entry.id,
                          child: Text(entry.name),
                        ),
                      )
                      .toList(),
                  onChanged: _busy
                      ? null
                      : (value) => setState(() => _branch = value),
                ),
              ),
              IconButton(
                tooltip: strings.retry,
                onPressed: _busy ? null : () => ref.invalidate(provider),
                icon: const Icon(Icons.refresh),
              ),
              if (_canEdit)
                IconButton(
                  tooltip: strings.addTable,
                  onPressed: _busy ? null : () => _edit(branch),
                  icon: const Icon(Icons.add),
                ),
            ],
          ),
        ),
        if (_busy) const LinearProgressIndicator(),
        Expanded(
          child: ref
              .watch(provider)
              .when(
                loading: () => Center(
                  child: CircularProgressIndicator(
                    semanticsLabel: strings.loading,
                  ),
                ),
                error: (error, _) => StatusView(
                  icon: Icons.error_outline,
                  message: errorMessage(strings, error),
                  action: TextButton(
                    onPressed: () => ref.invalidate(provider),
                    child: Text(strings.retry),
                  ),
                ),
                data: (tables) => tables.isEmpty
                    ? StatusView(
                        icon: Icons.table_restaurant_outlined,
                        message: strings.noTables,
                      )
                    : ListView(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        children: [
                          for (final table in tables)
                            Card(
                              child: ListTile(
                                title: Text(table.name),
                                subtitle: Text(
                                  '${strings.capacity} ${table.capacity} · ${table.sessionId != null
                                      ? strings.tableOccupied
                                      : table.active
                                      ? strings.tableAvailable
                                      : strings.tableInactive}',
                                ),
                                trailing: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    if (_canEdit)
                                      IconButton(
                                        tooltip: strings.editTable,
                                        onPressed: _busy
                                            ? null
                                            : () => _edit(branch, table),
                                        icon: const Icon(Icons.edit_outlined),
                                      ),
                                    if (table.sessionId case final session?)
                                      IconButton(
                                        tooltip: strings.closeTable,
                                        onPressed: _busy
                                            ? null
                                            : () => _close(
                                                branch,
                                                table,
                                                session,
                                              ),
                                        icon: const Icon(Icons.lock_outline),
                                      )
                                    else if (table.active)
                                      IconButton(
                                        tooltip: strings.openTable,
                                        onPressed: _busy
                                            ? null
                                            : () => _open(branch, table),
                                        icon: const Icon(
                                          Icons.lock_open_outlined,
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                            ),
                        ],
                      ),
              ),
        ),
      ],
    );
  }

  Future<void> _run(
    String branch,
    Future<void> Function(TablesApi api) action,
  ) async {
    if (_busy) return;
    final strings = AppLocalizations.of(context);
    setState(() => _busy = true);
    try {
      await action(ref.read(tablesApiProvider));
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(errorMessage(strings, error))));
      }
    } finally {
      if (mounted) {
        ref.invalidate(tablesProvider(branch));
        setState(() => _busy = false);
      }
    }
  }

  Future<void> _edit(String branch, [DiningTable? table]) async {
    final draft = await showDialog<({String name, int capacity, bool active})>(
      context: context,
      builder: (context) => _TableForm(table: table),
    );
    if (!mounted || draft == null) return;
    await _run(
      branch,
      (api) => api.save(
        branch,
        id: table?.id,
        name: draft.name,
        capacity: draft.capacity,
        active: draft.active,
      ),
    );
  }

  Future<void> _open(String branch, DiningTable table) => _run(branch, (
    api,
  ) async {
    final code = await api.open(branch, table.id);
    if (!mounted) return;
    final strings = AppLocalizations.of(context);
    await showDialog<void>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: Text(strings.sessionCode),
        content: SelectableText(code),
        actions: [
          TextButton(
            onPressed: () async {
              await Clipboard.setData(ClipboardData(text: code));
              if (dialog.mounted) {
                ScaffoldMessenger.of(dialog)
                    .showSnackBar(SnackBar(content: Text(strings.codeCopied)));
              }
            },
            child: Text(strings.copyCode),
          ),
          TextButton(
            onPressed: () => Navigator.pop(dialog),
            child: Text(strings.dismiss),
          ),
        ],
      ),
    );
  });

  Future<void> _close(String branch, DiningTable table, String session) async {
    final strings = AppLocalizations.of(context);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        content: Text(strings.closeTableConfirm),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog),
            child: Text(strings.cancel),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: Text(strings.closeTable),
          ),
        ],
      ),
    );
    if (!mounted || confirmed != true) return;
    await _run(branch, (api) => api.close(branch, table.id, session));
  }
}

class _TableForm extends StatefulWidget {
  const _TableForm({required this.table});

  final DiningTable? table;

  @override
  State<_TableForm> createState() => _TableFormState();
}

class _TableFormState extends State<_TableForm> {
  late final _name = TextEditingController(text: widget.table?.name);
  late final _capacity = TextEditingController(
    text: widget.table?.capacity.toString(),
  );
  late bool _active = widget.table?.active ?? true;
  bool _invalid = false;

  @override
  void dispose() {
    _name.dispose();
    _capacity.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final strings = AppLocalizations.of(context);
    return AlertDialog(
      title: Text(widget.table == null ? strings.addTable : strings.editTable),
      content: SingleChildScrollView(
        child: Column(
          children: [
            TextField(
              controller: _name,
              maxLength: 100,
              decoration: InputDecoration(labelText: strings.tableName),
            ),
            TextField(
              controller: _capacity,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(labelText: strings.capacity),
            ),
            SwitchListTile(
              title: Text(
                _active ? strings.tableAvailable : strings.tableInactive,
              ),
              value: _active,
              onChanged: (value) => setState(() => _active = value),
            ),
            if (_invalid) Text(strings.invalidTable),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(strings.cancel),
        ),
        FilledButton(
          onPressed: () {
            final name = _name.text.trim();
            final capacity = int.tryParse(_capacity.text.trim());
            if (name.isEmpty ||
                capacity == null ||
                capacity < 1 ||
                capacity > 50) {
              setState(() => _invalid = true);
              return;
            }
            Navigator.pop(context, (
              name: name,
              capacity: capacity,
              active: _active,
            ));
          },
          child: Text(strings.save),
        ),
      ],
    );
  }
}
