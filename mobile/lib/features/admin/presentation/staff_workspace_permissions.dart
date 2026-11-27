import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/authorized_api.dart';
import '../../../core/dine_widgets.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/domain/account.dart';
import '../../auth/presentation/role_selection_page.dart';

typedef StaffWorkspaceQuery = ({String branch, String user});

String _path(StaffWorkspaceQuery query) =>
    'admin/branches/${pathId(query.branch)}/staff/${pathId(query.user)}/workspaces';

final staffWorkspacesProvider = FutureProvider.autoDispose
    .family<Json, StaffWorkspaceQuery>((ref, query) async {
      final cancel = CancelToken();
      ref.onDispose(cancel.cancel);
      final body = await ref
          .watch(authorizedApiProvider)
          .request('GET', _path(query), cancel: cancel);
      return body['data'] as Json;
    });

Future<bool> editStaffWorkspaces(
  BuildContext context, {
  required StaffWorkspaceQuery query,
  required String name,
  required String branchName,
}) async =>
    await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _StaffWorkspacePermissions(
        query: query,
        name: name,
        branchName: branchName,
      ),
    ) ??
    false;

class _StaffWorkspacePermissions extends ConsumerStatefulWidget {
  const _StaffWorkspacePermissions({
    required this.query,
    required this.name,
    required this.branchName,
  });
  final StaffWorkspaceQuery query;
  final String name;
  final String branchName;

  @override
  ConsumerState<_StaffWorkspacePermissions> createState() =>
      _StaffWorkspacePermissionsState();
}

class _StaffWorkspacePermissionsState
    extends ConsumerState<_StaffWorkspacePermissions> {
  Set<String>? _selected;
  Set<String> _original = {};
  bool _busy = false;
  bool _conflict = false;
  String? _error;

  void _reload() {
    setState(() {
      _selected = null;
      _error = null;
      _conflict = false;
    });
    ref.invalidate(staffWorkspacesProvider(widget.query));
  }

  Future<void> _save() async {
    if (_busy || _selected == null || _conflict) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final s = AppLocalizations.of(context);
    try {
      await ref
          .read(authorizedApiProvider)
          .request(
            'PUT',
            _path(widget.query),
            data: {
              'roles': [
                for (final role in ['staff', 'kitchen'])
                  if (_selected!.contains(role)) role,
              ],
              'expected_roles': [
                for (final role in ['staff', 'kitchen'])
                  if (_original.contains(role)) role,
              ],
            },
          );
      if (mounted) Navigator.pop(context, true);
    } catch (error) {
      if (mounted) {
        setState(() {
          _conflict =
              error is DioException && error.response?.statusCode == 409;
          _error = _conflict
              ? s.workspacePermissionsConflict
              : errorMessage(s, error);
        });
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final data = ref.watch(staffWorkspacesProvider(widget.query));
    return PopScope(
      canPop: !_busy,
      child: AlertDialog(
        scrollable: true,
        title: Text(s.workspacePermissions),
        content: SizedBox(
          width: 440,
          child: data.when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (error, _) => requestFailed(context, error, _reload),
            data: (profile) {
              if (_selected == null) {
                _original = (profile['enabled_workspaces'] as List)
                    .cast<String>()
                    .toSet();
                _selected = {..._original};
              }
              return Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    widget.name,
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  Text(widget.branchName),
                  const SizedBox(height: 12),
                  Text(s.workspaceSupportHint),
                  const SizedBox(height: 12),
                  for (final role in [AccountRole.staff, AccountRole.kitchen])
                    CheckboxListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(roleLabel(s, role)),
                      subtitle:
                          profile['role'] == role.name &&
                              _original.contains(role.name)
                          ? Text(s.workspacePrimaryHint)
                          : null,
                      value: _selected!.contains(role.name),
                      onChanged:
                          _busy ||
                              _conflict ||
                              (profile['role'] == role.name &&
                                  _original.contains(role.name))
                          ? null
                          : (enabled) => setState(() {
                              if (enabled == true) {
                                _selected!.add(role.name);
                              } else {
                                _selected!.remove(role.name);
                              }
                            }),
                    ),
                  if (_busy) const LinearProgressIndicator(),
                  if (_error != null)
                    Semantics(liveRegion: true, child: Text(_error!)),
                  if (_conflict)
                    TextButton(onPressed: _reload, child: Text(s.retry)),
                ],
              );
            },
          ),
        ),
        actions: [
          TextButton(
            onPressed: _busy ? null : () => Navigator.pop(context, false),
            child: Text(s.cancel),
          ),
          FilledButton(
            onPressed:
                _busy ||
                    _conflict ||
                    data.isLoading ||
                    data.hasError ||
                    _selected == null ||
                    setEquals(_original, _selected)
                ? null
                : _save,
            child: Text(s.save),
          ),
        ],
      ),
    );
  }
}
