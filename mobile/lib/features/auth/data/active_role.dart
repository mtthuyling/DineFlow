import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../domain/account.dart';
import 'session.dart';

final roleSelectionProvider = NotifierProvider<RoleSelection, AccountRole?>(
  RoleSelection.new,
);

typedef SignInRoleIntent = ({AccountRole? role, String? uid});

final signInRoleProvider = NotifierProvider<SignInRole, SignInRoleIntent?>(
  SignInRole.new,
);

class SignInRole extends Notifier<SignInRoleIntent?> {
  @override
  SignInRoleIntent? build() {
    ref.listen(
      identityProvider.select((identity) => identity.asData?.value?.uid),
      (previous, next) {
        if (previous != null && previous != next && state?.uid == previous) {
          state = null;
        }
      },
    );
    return null;
  }

  Future<void> signIn(
    AccountRole? role,
    Future<String> Function() authenticate,
  ) async {
    // Gắn lựa chọn với UID Firebase vừa xác thực trước khi mở workspace.
    state = (role: role, uid: null);
    try {
      final uid = await authenticate();
      if (!ref.mounted) return;
      state = (role: role, uid: uid);
      if (ref.read(identityProvider).asData?.value?.uid != uid) {
        ref.invalidate(identityProvider);
      }
    } catch (_) {
      if (ref.mounted) state = null;
      rethrow;
    }
  }

  void clear() => state = null;
}

final activeRoleProvider = Provider<AccountRole?>((ref) {
  final uid = ref.watch(identityProvider).asData?.value?.uid;
  if (uid == null) return null;
  final accountState = ref.watch(accountProvider);
  final selected = ref.watch(roleSelectionProvider);
  final requested = ref.watch(signInRoleProvider);
  final account = accountState.asData?.value;
  if (accountState.isLoading || account == null) return null;
  if (selected != null && account.canActivate(selected)) return selected;
  if (requested != null) {
    if (requested.uid == null) return null;
    if (requested.uid == uid) {
      return account.canActivate(requested.role) ? requested.role : null;
    }
  }
  return account.roles.length == 1 && account.canActivate(account.primaryRole)
      ? account.primaryRole
      : null;
});

class RoleSelection extends Notifier<AccountRole?> {
  @override
  AccountRole? build() {
    // Lựa chọn chỉ sống trong phiên Firebase hiện tại.
    ref.watch(
      identityProvider.select((identity) => identity.asData?.value?.uid),
    );
    ref.listen(accountProvider, (_, next) {
      if (next.isLoading) return;
      final selected = state;
      if (selected != null &&
          next.asData?.value?.canActivate(selected) != true) {
        state = null;
      }
    });
    return null;
  }

  bool select(AccountRole role) {
    final account = ref.read(accountProvider);
    if (ref.read(identityProvider).asData?.value == null ||
        account.isLoading ||
        account.asData?.value?.canActivate(role) != true) {
      return false;
    }
    state = role;
    ref.read(signInRoleProvider.notifier).clear();
    return true;
  }
}
