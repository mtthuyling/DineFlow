import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'core/app_theme.dart';
import 'core/firebase_services.dart';
import 'features/auth/data/active_role.dart';
import 'features/auth/data/session.dart';
import 'features/auth/domain/account.dart';
import 'features/auth/presentation/role_selection_page.dart';
import 'features/auth/presentation/session_page.dart';
import 'features/auth/presentation/sign_in_page.dart';
import 'features/auth/presentation/registration_page.dart';
import 'features/menu/presentation/menu_page.dart';
import 'features/menu/data/table_entry.dart';
import 'features/menu/presentation/table_link_page.dart';
import 'l10n/app_localizations.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final router = GoRouter(
    initialLocation: '/login',
    redirect: (context, state) {
      final path = state.matchedLocation;
      String? moveTo(String dest) => path == dest ? null : dest;
      if (path == '/menu' ||
          path == '/table' ||
          (path == '/login' && ref.read(registrationProvider).busy)) {
        return null;
      }
      final identity = ref.read(identityProvider);
      if (identity.isLoading || identity.hasError) return moveTo('/session');
      if (identity.asData?.value == null) return moveTo('/login');
      if (path == '/registration' &&
          identity.asData?.value?.emailVerified == true) {
        return null;
      }
      final requested = ref.read(signInRoleProvider);
      if (requested != null && requested.uid == null) return moveTo('/session');
      final profile = ref.read(accountProvider);
      final account = profile.asData?.value;
      if (profile.isLoading || account == null) return moveTo('/session');
      if (path == '/account') return null;
      if (account.roles.isEmpty ||
          (requested != null &&
              requested.role == null &&
              requested.uid != null)) {
        return '/menu';
      }
      if (path == '/roles' && account.roles.length > 1) return null;
      final role = ref.read(activeRoleProvider);
      if (role == null) return moveTo('/roles');
      return path == '/account' || path == role.route ? null : role.route;
    },
    routes: [
      GoRoute(path: '/login', builder: (_, _) => const SignInPage()),
      GoRoute(path: '/session', builder: (_, _) => const SessionPage()),
      GoRoute(path: '/roles', builder: (_, _) => const RoleSelectionPage()),
      GoRoute(
        path: '/registration',
        builder: (_, _) => const RegistrationPage(),
      ),
      GoRoute(
        path: '/account',
        builder: (_, _) => const SessionPage(accountPage: true),
      ),
      GoRoute(
        path: '/menu',
        builder: (_, state) =>
            MenuPage(view: state.uri.queryParameters['view']),
      ),
      GoRoute(
        path: '/table',
        builder: (_, state) => TableLinkPage(
          key: state.pageKey,
          entry: TableEntry.parse(state.uri),
        ),
      ),
      for (final role in AccountRole.values)
        GoRoute(
          path: role.route,
          builder: (_, _) => SessionPage(key: ValueKey(role), role: role),
        ),
    ],
  );
  ref.listen(identityProvider, (_, _) => router.refresh());
  ref.listen(accountProvider, (_, _) => router.refresh());
  ref.listen(activeRoleProvider, (_, _) => router.refresh());
  ref.listen(signInRoleProvider, (_, _) => router.refresh());
  ref.listen(registrationProvider, (_, _) => router.refresh());
  ref.onDispose(router.dispose);
  return router;
});

class DineFlowApp extends ConsumerStatefulWidget {
  const DineFlowApp({super.key});

  @override
  ConsumerState<DineFlowApp> createState() => _DineFlowAppState();
}

class _DineFlowAppState extends ConsumerState<DineFlowApp> {
  late final AppLifecycleListener _lifecycle;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(
      onResume: () {
        if (ref.read(identityProvider).asData?.value != null) {
          ref.invalidate(accountProvider);
        }
      },
    );
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(activeRoleProvider, (previous, next) {
      if (next != null && previous != next) {
        FirebaseServices.event(
          'workspace_open',
          parameters: {'role': next.name},
        );
      }
    });
    return MaterialApp.router(
      routerConfig: ref.watch(routerProvider),
      theme: dineFlowTheme(Brightness.light),
      themeMode: ThemeMode.light,
      localeResolutionCallback: (locale, supported) =>
          locale?.languageCode == 'en'
          ? const Locale('en')
          : const Locale('vi'),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      onGenerateTitle: (context) => AppLocalizations.of(context).appName,
    );
  }
}
