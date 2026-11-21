enum AccountRole {
  staff,
  kitchen,
  admin;

  String get route => '/workspace/$name';

  bool get requiresBranch => this != admin;
}

class Account {
  Account({
    required this.primaryRole,
    Iterable<AccountRole> roles = const [],
    required Iterable<String> branchIds,
    this.roleBranches = const {},
  }) : roles = List.unmodifiable({?primaryRole, ...roles}),
       branchIds = List.unmodifiable(branchIds);

  factory Account.fromJson(Map<String, dynamic> json) {
    if (json['status'] == 'locked') throw const LockedAccount();
    AccountRole? parse(Object? name) => switch (name) {
      null || 'customer' => null,
      'cashier' || 'manager' => AccountRole.staff,
      _ => AccountRole.values.byName(name as String),
    };
    final primary = parse(json['role']);
    final rawRoles = json['roles'] as List?;
    final account = Account(
      primaryRole: primary,
      roles: (rawRoles ?? []).map(parse).whereType<AccountRole>(),
      branchIds: (json['branch_ids'] as List).cast<String>(),
      roleBranches: (json['role_branch_ids'] as Map? ?? {}).map(
        (k, v) => MapEntry(k as String, (v as List).cast<String>()),
      ),
    );
    if (json['status'] != 'active' ||
        account.branchIds.any((id) => id.trim().isEmpty) ||
        (account.roles.isNotEmpty && !account.roles.any(account.canActivate))) {
      throw const FormatException('Invalid account scope');
    }
    return account;
  }

  final AccountRole? primaryRole;
  final List<AccountRole> roles;
  final List<String> branchIds;

  final Map<String, List<String>> roleBranches;
  List<String> branchesFor(AccountRole role) =>
      roleBranches[role.name] ?? branchIds;

  bool canActivate(AccountRole? role) =>
      role != null &&
      roles.contains(role) &&
      (!role.requiresBranch || branchesFor(role).isNotEmpty);
}

class LockedAccount implements Exception {
  const LockedAccount();
}
