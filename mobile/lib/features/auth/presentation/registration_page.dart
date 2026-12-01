import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/dine_widgets.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../../menu/data/menu_api.dart';
import '../data/registration.dart';
import '../data/session.dart';
import '../domain/account.dart';
import 'role_selection_page.dart';

class RegistrationPage extends ConsumerStatefulWidget {
  const RegistrationPage({super.key});
  @override
  ConsumerState<RegistrationPage> createState() => _RegistrationPageState();
}

class _RegistrationPageState extends ConsumerState<RegistrationPage> {
  AccountRole? _role;
  String? _branch;
  bool _busy = false;
  String? _message;

  Future<void> _submit(String? branch) async {
    final s = AppLocalizations.of(context);
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      await ref
          .read(registrationApiProvider)
          .request(
            'POST',
            'auth/register',
            data: {
              if (_role != null) 'requested_role': _role!.name,
              if (_role != null) 'branch_id': branch,
            },
          );
      ref.invalidate(accountProvider);
      ref.invalidate(applicationsProvider);
      if (!mounted) return;
      if (_role == null) {
        context.go('/menu');
      } else {
        setState(() => _message = s.requestSent);
      }
    } catch (error) {
      if (mounted) setState(() => _message = errorMessage(s, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final branches = ref.watch(branchesProvider);
    final items = branches.asData?.value ?? <Branch>[];
    final branch =
        items.where((item) => item.id == _branch).firstOrNull?.id ??
        items.firstOrNull?.id;
    final applications = ref.watch(applicationsProvider);
    final pending =
        applications.asData?.value.any((row) => row['status'] == 'pending') ==
        true;
    return Scaffold(
      appBar: AppBar(
        title: Text(s.registerWorkspace),
        leading: BackButton(onPressed: () => context.go('/account')),
      ),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560),
          child: ListView(
            padding: const EdgeInsets.all(24),
            children: [
              Text(s.registerStaffHint),
              const SizedBox(height: 20),
              DropdownButtonFormField<AccountRole?>(
                initialValue: _role,
                decoration: InputDecoration(labelText: s.roleLabel),
                hint: Text(s.customerRole),
                items: [
                  DropdownMenuItem(value: null, child: Text(s.customerRole)),
                  for (final role in AccountRole.values.where(
                    (role) =>
                        role == AccountRole.staff ||
                        role == AccountRole.kitchen,
                  ))
                    DropdownMenuItem(
                      value: role,
                      child: Text(roleLabel(s, role)),
                    ),
                ],
                onChanged: _busy
                    ? null
                    : (role) {
                        setState(() => _role = role);
                      },
              ),
              if (_role != null) ...[
                const SizedBox(height: 16),
                if (branches.hasError)
                  requestFailed(
                    context,
                    branches.error!,
                    () => ref.invalidate(branchesProvider),
                  )
                else if (branches.isLoading)
                  const LinearProgressIndicator()
                else if (branch != null)
                  DropdownButtonFormField<String>(
                    initialValue: branch,
                    decoration: InputDecoration(labelText: s.branchesTitle),
                    items: [
                      for (final item in items)
                        DropdownMenuItem(
                          value: item.id,
                          child: Text(item.name),
                        ),
                    ],
                    onChanged: _busy
                        ? null
                        : (id) => setState(() => _branch = id),
                  ),
              ],
              const SizedBox(height: 20),
              if (_busy) const LinearProgressIndicator(),
              FilledButton(
                onPressed:
                    _busy ||
                        applications.isLoading ||
                        applications.hasError ||
                        (_role != null && (branch == null || pending))
                    ? null
                    : () => _submit(branch),
                child: Text(
                  _role == null ? s.registerCustomer : s.requestAccess,
                ),
              ),
              if (_message != null)
                Semantics(liveRegion: true, child: Text(_message!)),
              if (applications.hasError)
                requestFailed(
                  context,
                  applications.error!,
                  () => ref.invalidate(applicationsProvider),
                ),
              for (final application in applications.asData?.value ?? [])
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(
                    roleLabel(
                      s,
                      AccountRole.values.byName(
                        application['requested_role'] as String,
                      ),
                    ),
                  ),
                  subtitle: Text(
                    application['status'] == 'pending'
                        ? s.pendingApproval
                        : application['status'] == 'approved'
                        ? s.applicationApproved
                        : s.applicationRejected,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
