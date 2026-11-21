import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/network.dart';
import '../../../core/dine_widgets.dart';
import '../../../core/status_view.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../../operations/presentation/workspace_body.dart';
import '../data/active_role.dart';
import '../data/session.dart';
import '../domain/account.dart';
import 'role_selection_page.dart';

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
    final registration = ref.watch(registrationProvider);
    final delivery = user != null && registration.uid == user.uid
        ? registration.delivery
        : null;
    final auth = ref.watch(authProvider);
    final account = ref.watch(accountProvider);
    final offline = ref.watch(offlineProvider).asData?.value == true;
    final role = widget.role;
    final active = ref.watch(activeRoleProvider);
    final resolvedAccount = account.asData?.value;
    final showWorkspace =
        resolvedAccount != null &&
        role != null &&
        active == role &&
        resolvedAccount.canActivate(role);
    final verifying = user != null && !user.emailVerified && role == null;
    final signIn = ref.watch(signInRoleProvider);
    final signingIn = signIn != null && signIn.uid == null;
    final title = role == null
        ? (verifying ? strings.verifyEmail : strings.account)
        : roleLabel(strings, role);

    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 64,
        title: DineBrand(title: title),
        actions: [
          const RoleSwitcher(),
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
          if (showWorkspace && role != AccountRole.kitchen)
            IconButton(
              tooltip: strings.menu,
              onPressed: () => context.go('/menu'),
              icon: const Icon(Icons.menu_book_outlined),
            ),
          if (widget.accountPage && active != null)
            IconButton(
              tooltip: strings.tables,
              onPressed: () => context.go(active.route),
              icon: const Icon(Icons.table_restaurant_outlined),
            ),
        ],
      ),
      body: showWorkspace
          ? WorkspaceBody(account: resolvedAccount, role: role)
          : SafeArea(
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 480),
                  child: ListView(
                    shrinkWrap: true,
                    padding: const EdgeInsets.all(24),
                    children: [
                      if (_busy ||
                          signingIn ||
                          (role == null &&
                              !verifying &&
                              (identity.isLoading || account.isLoading)))
                        LinearProgressIndicator(semanticsLabel: strings.loading)
                      else if (verifying) ...[
                        if (delivery != null && _message == null)
                          Semantics(
                            liveRegion: true,
                            child: Text(
                              delivery == VerificationDelivery.sent
                                  ? strings.registrationVerificationSent
                                  : strings.registrationVerificationFailed,
                              textAlign: TextAlign.center,
                            ),
                          ),
                        StatusView(
                          icon: Icons.mark_email_unread_outlined,
                          message: strings.verificationInstructions,
                        ),
                        FilledButton(
                          onPressed: offline
                              ? null
                              : () => _run(() async {
                                  await user.reload();
                                  if (!mounted) return null;
                                  if (auth?.currentUser?.emailVerified !=
                                      true) {
                                    return strings.unverified;
                                  }
                                  ref.invalidate(identityProvider);
                                  return null;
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
                      if (user?.emailVerified == true)
                        OutlinedButton.icon(
                          onPressed: () => context.go('/registration'),
                          icon: const Icon(Icons.person_add_alt),
                          label: Text(strings.registerWorkspace),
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
