import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'core/app_theme.dart';
import 'features/auth/data/session.dart';
import 'features/auth/domain/account.dart';
import 'features/auth/presentation/session_page.dart';
import 'features/auth/presentation/sign_in_page.dart';
import 'features/menu/presentation/menu_page.dart';
import 'l10n/app_localizations.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final router = GoRouter(
    initialLocation: '/login',
    redirect: (context, state) {
      final path = state.matchedLocation;
      if (path == '/menu' ||
          (path == '/login' && ref.read(registrationProvider))) {
        return null;
      }
      final identity = ref.read(identityProvider);
      if (identity.isLoading || identity.hasError) return '/session';
      if (identity.asData?.value == null) return '/login';
      final account = ref.read(accountProvider).asData?.value;
      if (account == null) return '/session';
      if (path == '/account') return null;
      if (AccountRole.values.any(
        (workspace) => workspace.route == path && account.canOpen(workspace),
      )) {
        return null;
      }
      return account.role == AccountRole.customer
          ? '/menu'
          : account.role.route;
    },
    routes: [
      GoRoute(path: '/login', builder: (_, _) => const SignInPage()),
      GoRoute(path: '/session', builder: (_, _) => const SessionPage()),
      GoRoute(
        path: '/account',
        builder: (_, _) => const SessionPage(accountPage: true),
      ),
      GoRoute(path: '/menu', builder: (_, _) => const MenuPage()),
      for (final role in AccountRole.values.where(
        (role) => role != AccountRole.customer,
      ))
        GoRoute(
          path: role.route,
          builder: (_, _) => SessionPage(role: role),
        ),
    ],
  );
  ref.listen(identityProvider, (_, _) => router.refresh());
  ref.listen(accountProvider, (_, _) => router.refresh());
  ref.listen(registrationProvider, (_, _) => router.refresh());
  ref.onDispose(router.dispose);
  return router;
});

class DineFlowApp extends ConsumerWidget {
  const DineFlowApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => MaterialApp.router(
    routerConfig: ref.watch(routerProvider),
    theme: dineFlowTheme(Brightness.light),
    darkTheme: dineFlowTheme(Brightness.dark),
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    onGenerateTitle: (context) => AppLocalizations.of(context).appName,
  );
}
