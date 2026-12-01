import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../../core/network.dart';
import '../../../core/status_view.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/domain/account.dart';
import '../../menu/data/table_entry.dart';
import '../../operations/presentation/order_boards.dart';
import '../../../core/app_theme.dart';
import '../../../core/dine_widgets.dart';
import '../data/tables_api.dart';
import 'print_table_qr.dart';

class TablesPage extends ConsumerStatefulWidget {
  const TablesPage({super.key, required this.branch, required this.workspace});

  final String branch;
  final AccountRole workspace;

  @override
  ConsumerState<TablesPage> createState() => _TablesPageState();
}

class _TablesPageState extends ConsumerState<TablesPage> {
  bool _busy = false;

  bool get _canOrder => const {
    AccountRole.staff,
    AccountRole.manager,
    AccountRole.admin,
  }.contains(widget.workspace);

  bool get _canEdit =>
      const {AccountRole.manager, AccountRole.admin}.contains(widget.workspace);

  @override
  Widget build(BuildContext context) {
    final strings = AppLocalizations.of(context);
    final offline = ref.watch(offlineProvider).asData?.value == true;
    if (offline) {
      return StatusView(icon: Icons.wifi_off, message: strings.offline);
    }
    final branch = widget.branch;
    final provider = tablesProvider(branch);
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  strings.floorPlan,
                  style: Theme.of(context).textTheme.titleLarge,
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
                    : GridView.builder(
                        padding: const EdgeInsets.all(16),
                        gridDelegate:
                            const SliverGridDelegateWithMaxCrossAxisExtent(
                              maxCrossAxisExtent: 240,
                              mainAxisExtent: 154,
                              crossAxisSpacing: 10,
                              mainAxisSpacing: 10,
                            ),
                        itemCount: tables.length,
                        itemBuilder: (context, index) {
                          final table = tables[index];
                          final occupied = table.sessionId != null;
                          final label =
                              switch (table.attention) {
                                'support' => 'Cần hỗ trợ',
                                'payment' => 'Chờ thu tiền',
                                'new_order' => 'Vừa gọi món',
                                'ready' => 'Sẵn sàng phục vụ',
                                'cooking' => 'Bếp đang làm',
                                _ => null,
                              } ??
                              (table.needsPayment
                                  ? strings.tableNeedsPayment
                                  : occupied
                                  ? strings.tableOccupied
                                  : table.active
                                  ? strings.tableAvailable
                                  : strings.tableInactive);
                          return Card(
                            clipBehavior: Clip.antiAlias,
                            child: InkWell(
                              onTap: _busy
                                  ? null
                                  : () => _details(branch, table, label),
                              child: Padding(
                                padding: const EdgeInsets.all(10),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      table.name,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: Theme.of(context)
                                          .textTheme
                                          .titleLarge,
                                    ),
                                    Text(
                                      '${strings.capacity} ${table.capacity}',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                    if (occupied)
                                      Text(
                                        '${table.itemCount} món · ${money(context, table.balance)}',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    const Spacer(),
                                    FittedBox(
                                      fit: BoxFit.scaleDown,
                                      child: DinePill(
                                        label,
                                        color: table.needsPayment
                                            ? const Color(0xff991b1b)
                                            : occupied
                                            ? const Color(0xff92400e)
                                            : dineGreen,
                                        background: table.needsPayment
                                            ? const Color(0xfffee2e2)
                                            : occupied
                                            ? const Color(0xfffef3c7)
                                            : table.active
                                            ? const Color(0xffd1fae5)
                                            : const Color(0xffe2e8f0),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          );
                        },
                      ),
              ),
        ),
      ],
    );
  }

  Future<void> _details(String branch, DiningTable table, String label) async {
    final s = AppLocalizations.of(context);
    final selected = await showModalBottomSheet<String>(
      context: context,
      useSafeArea: true,
      showDragHandle: true,
      builder: (context) => SafeArea(
        top: false,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                table.name,
                style: Theme.of(context).textTheme.headlineMedium,
              ),
              Text('${s.capacity} ${table.capacity} · $label'),
              const SizedBox(height: 14),
              if (_canEdit && table.active && table.sessionId == null)
                OutlinedButton.icon(
                  icon: const Icon(Icons.qr_code),
                  label: Text(s.showTableQr),
                  onPressed: () => Navigator.pop(context, 'qr'),
                ),
              if (_canOrder && table.sessionId != null) ...[
                DineAction(
                  label: s.newTableOrder,
                  icon: LucideIcons.receipt,
                  onPressed: () => Navigator.pop(context, 'order'),
                ),
                OutlinedButton.icon(
                  icon: const Icon(LucideIcons.qrCode),
                  label: Text(s.showTableQr),
                  onPressed: () => Navigator.pop(context, 'qr'),
                ),
                OutlinedButton(
                  onPressed: () => Navigator.pop(context, 'orders'),
                  child: Text(s.tableOrders),
                ),
              ],
              if (table.sessionId != null || table.active)
                if (table.sessionId == null)
                  DineAction(
                    label: s.openTable,
                    onPressed: () => Navigator.pop(context, 'session'),
                  )
                else
                  OutlinedButton(
                    onPressed: () => Navigator.pop(context, 'session'),
                    child: Text(s.closeTable),
                  ),
              if (_canEdit)
                OutlinedButton(
                  onPressed: () => Navigator.pop(context, 'edit'),
                  child: Text(s.editTable),
                ),
            ],
          ),
        ),
      ),
    );
    if (!mounted || _busy) return;
    if (selected == 'edit') {
      await _edit(branch, table);
    } else if (selected == 'orders') {
      await showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        showDragHandle: true,
        useSafeArea: true,
        builder: (_) => FractionallySizedBox(
          heightFactor: .85,
          child: ServiceOrders(
            branch: branch,
            role: widget.workspace,
            table: table.id,
          ),
        ),
      );
      if (mounted) ref.invalidate(tablesProvider(branch));
    } else if (selected == 'qr' || selected == 'order') {
      final session = table.sessionId;
      await _run(
        branch,
        (api) =>
            _showEntry(api, branch, table, session, order: selected == 'order'),
      );
    } else if (selected == 'session') {
      final session = table.sessionId;
      if (session == null) {
        await _open(branch, table);
      } else {
        await _close(branch, table, session);
      }
    }
  }

  Future<void> _run(
    String branch,
    Future<void> Function(TablesApi api) action, {
    String? conflictMessage,
  }) async {
    if (_busy) return;
    final strings = AppLocalizations.of(context);
    setState(() => _busy = true);
    try {
      await action(ref.read(tablesApiProvider));
    } catch (error) {
      if (mounted) {
        final conflict =
            error is DioException && error.response?.statusCode == 409;
        final message = conflict && conflictMessage != null
            ? conflictMessage
            : errorMessage(strings, error);
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(message)));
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

  Future<void> _open(String branch, DiningTable table) =>
      _run(branch, (api) async {
        final session = await api.open(branch, table.id);
        if (!mounted || !_canOrder) return;
        await _showEntry(api, branch, table, session);
      });

  Future<void> _showEntry(
    TablesApi api,
    String branch,
    DiningTable table,
    String? session, {
    bool order = false,
  }) async {
    final entry = TableEntry(
      workspaceIssued: true,
      branch: branch,
      code: await api.qr(branch, table.id, session),
    );
    if (!mounted) return;
    if (order) {
      await _openMenu(entry);
      return;
    }
    final strings = AppLocalizations.of(context);
    final url = entry.shareLink();
    final orderHere = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        scrollable: true,
        title: Text('${strings.showTableQr} · ${table.name}'),
        content: url == null
            ? Text(strings.qrWebConfig)
            : Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Semantics(
                    label: strings.scanTablePrompt,
                    image: true,
                    child: QrImageView(
                      data: url.toString(),
                      size: 228,
                      padding: const EdgeInsets.all(20),
                      backgroundColor: Colors.white,
                      eyeStyle: const QrEyeStyle(
                        eyeShape: QrEyeShape.square,
                        color: dineInk,
                      ),
                      dataModuleStyle: const QrDataModuleStyle(
                        dataModuleShape: QrDataModuleShape.square,
                        color: dineInk,
                      ),
                    ),
                  ),
                  Text(strings.scanTablePrompt),
                ],
              ),
        actions: [
          if (canPrintTableQr && url != null && entry.code.startsWith('tqr1.'))
            TextButton.icon(
              icon: const Icon(Icons.print_outlined),
              label: Text(strings.printTableQr),
              onPressed: () async {
                try {
                  await printTableQr(table.name, url);
                } catch (_) {
                  if (dialog.mounted) {
                    ScaffoldMessenger.of(dialog).showSnackBar(
                      SnackBar(content: Text(strings.printQrFailed)),
                    );
                  }
                }
              },
            ),
          if (url != null)
            TextButton(
              onPressed: () async {
                await Clipboard.setData(ClipboardData(text: url.toString()));
                if (dialog.mounted) {
                  ScaffoldMessenger.of(
                    dialog,
                  ).showSnackBar(SnackBar(content: Text(strings.codeCopied)));
                }
              },
              child: Text(strings.copyTableLink),
            ),
          TextButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: Text(strings.newTableOrder),
          ),
          TextButton(
            onPressed: () => Navigator.pop(dialog),
            child: Text(strings.dismiss),
          ),
        ],
      ),
    );
    if (mounted && orderHere == true) await _openMenu(entry);
  }

  Future<void> _openMenu(TableEntry entry) async {
    await context.push(
      Uri(
        path: '/table',
        queryParameters: {'branch': entry.branch, 'session': entry.code},
      ).toString(),
    );
  }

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
    await _run(
      branch,
      (api) => api.close(branch, table.id, session),
      conflictMessage: strings.closeTableConflict,
    );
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
