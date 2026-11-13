import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/network.dart';
import '../../../core/status_view.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../data/session.dart';
import '../domain/account.dart';

class SessionPage extends ConsumerStatefulWidget {
  const SessionPage({super.key, this.role, this.accountPage = false});

  final AccountRole? role;
  final bool accountPage;

  @override
  ConsumerState<SessionPage> createState() => _SessionPageState();
}

class _SessionPageState extends ConsumerState<SessionPage> {
  bool _busy = false;
  String? _message;

  Future<void> _run(Future<String?> Function() action) async {
    if (_busy) return;
    final strings = AppLocalizations.of(context);
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      final message = await action();
      if (mounted) setState(() => _message = message);
    } catch (error) {
      if (mounted) setState(() => _message = errorMessage(strings, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final strings = AppLocalizations.of(context);
    final identity = ref.watch(identityProvider);
    final user = identity.asData?.value;
    final auth = ref.watch(authProvider);
    final account = ref.watch(accountProvider);
    final offline = ref.watch(offlineProvider).asData?.value == true;
    final role = widget.role;
    final verifying = user != null && !user.emailVerified && role == null;
    final title = role == null
        ? (verifying ? strings.verifyEmail : strings.account)
        : switch (role) {
            AccountRole.customer => strings.customerRole,
            AccountRole.staff => strings.staffRole,
            AccountRole.cashier => strings.cashierRole,
            AccountRole.kitchen => strings.kitchenRole,
            AccountRole.manager => strings.managerRole,
            AccountRole.admin => strings.adminRole,
          };

    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        actions: [
          if (auth != null && (user != null || identity.hasError))
            IconButton(
              tooltip: strings.logout,
              icon: const Icon(Icons.logout),
              onPressed: _busy
                  ? null
                  : () => _run(() async {
                      await signOut(auth);
                      return null;
                    }),
            ),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: ListView(
              shrinkWrap: true,
              padding: const EdgeInsets.all(24),
              children: [
                if (_busy ||
                    (role == null &&
                        !verifying &&
                        (identity.isLoading || account.isLoading)))
                  LinearProgressIndicator(semanticsLabel: strings.loading)
                else if (verifying) ...[
                  StatusView(
                    icon: Icons.mark_email_unread_outlined,
                    message: strings.verificationInstructions,
                  ),
                  FilledButton(
                    onPressed: offline
                        ? null
                        : () => _run(() async {
                            await user.reload();
                            return auth?.currentUser?.emailVerified == true
                                ? null
                                : strings.unverified;
                          }),
                    child: Text(strings.checkVerification),
                  ),
                  TextButton(
                    onPressed: offline
                        ? null
                        : () => _run(() async {
                            await user.sendEmailVerification();
                            return strings.verificationSent;
                          }),
                    child: Text(strings.resendVerification),
                  ),
                ] else if (widget.accountPage)
                  StatusView(
                    icon: Icons.person_outline,
                    message: user?.email ?? title,
                  )
                else if (role != null)
                  StatusView(
                    icon: Icons.restaurant_outlined,
                    message: strings.workspacePending,
                  )
                else ...[
                  StatusView(
                    icon: Icons.error_outline,
                    message: offline
                        ? strings.offline
                        : identity.hasError
                        ? errorMessage(strings, identity.error!)
                        : account.hasError
                        ? errorMessage(strings, account.error!)
                        : strings.apiUnavailable,
                    action: identity.hasError || account.hasError
                        ? OutlinedButton(
                            onPressed: offline
                                ? null
                                : () {
                                    ref.invalidate(identityProvider);
                                    ref.invalidate(accountProvider);
                                  },
                            child: Text(strings.retry),
                          )
                        : null,
                  ),
                ],
                if (_message != null)
                  Semantics(
                    liveRegion: true,
                    child: Text(_message!, textAlign: TextAlign.center),
                  ),
                TextButton(
                  onPressed: _busy ? null : () => context.go('/menu'),
                  child: Text(strings.menu),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
