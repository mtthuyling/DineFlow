import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/authorized_api.dart';
import '../../../core/dine_widgets.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/domain/account.dart';
import '../../auth/presentation/role_selection_page.dart';

final approvalsProvider = FutureProvider.autoDispose.family<ApiPage<Json>, int>(
  (ref, page) async {
    return readPage(
      await ref
          .watch(authorizedApiProvider)
          .request('GET', 'admin/registrations', query: {'page': page}),
    );
  },
);

class StaffApprovals extends ConsumerStatefulWidget {
  const StaffApprovals({super.key});
  @override
  ConsumerState<StaffApprovals> createState() => _StaffApprovalsState();
}

class _StaffApprovalsState extends ConsumerState<StaffApprovals> {
  int _page = 1;
  bool _busy = false;
  String? _message;

  Future<void> _review(Json application, bool approve) async {
    final s = AppLocalizations.of(context);
    final decision = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(approve ? s.approve : s.reject),
        content: Text(
          '${application['name']} · ${roleLabel(s, AccountRole.values.byName(application['requested_role'] as String))} · ${application['branch_name']}',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(s.cancel),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(approve ? s.approve : s.reject),
          ),
        ],
      ),
    );
    if (!mounted || decision != true) return;
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      await ref
          .read(authorizedApiProvider)
          .request(
            'PATCH',
            'admin/registrations/${pathId(application['id'])}',
            data: {'decision': approve ? 'approved' : 'rejected'},
          );
      ref.invalidate(approvalsProvider);
    } catch (error) {
      if (mounted) setState(() => _message = errorMessage(s, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final provider = approvalsProvider(_page);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  s.approvals,
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
              IconButton(
                tooltip: s.refresh,
                onPressed: _busy ? null : () => ref.invalidate(provider),
                icon: const Icon(Icons.refresh),
              ),
            ],
          ),
        ),
        if (_busy) const LinearProgressIndicator(),
        if (_message != null)
          Padding(padding: const EdgeInsets.all(16), child: Text(_message!)),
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
                data: (page) => ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    if (page.rows.isEmpty) Text(s.noApplications),
                    for (final application in page.rows)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: Card(
                          child: Padding(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  application['name'] as String,
                                  style: Theme.of(context)
                                      .textTheme
                                      .titleMedium,
                                ),
                                Text(application['email'] as String),
                                Text(
                                  '${roleLabel(s, AccountRole.values.byName(application['requested_role'] as String))} · ${application['branch_name']}',
                                ),
                                const SizedBox(height: 12),
                                Wrap(
                                  spacing: 8,
                                  children: [
                                    FilledButton(
                                      onPressed: _busy
                                          ? null
                                          : () => _review(application, true),
                                      child: Text(s.approve),
                                    ),
                                    OutlinedButton(
                                      onPressed: _busy
                                          ? null
                                          : () => _review(application, false),
                                      child: Text(s.reject),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    PageControls(
                      page: _page,
                      lastPage: page.lastPage,
                      change: (page) => setState(() => _page = page),
                    ),
                  ],
                ),
              ),
        ),
      ],
    );
  }
}
