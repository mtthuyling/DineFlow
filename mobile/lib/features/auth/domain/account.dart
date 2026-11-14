enum AccountRole {
  customer,
  staff,
  cashier,
  kitchen,
  manager,
  admin;

  String get route => '/workspace/$name';
}

class Account {
  const Account({required this.role, required this.branchIds});

  factory Account.fromJson(Map<String, dynamic> json) {
    if (json['status'] == 'locked') throw const LockedAccount();
    final role = AccountRole.values.byName(json['role'] as String);
    final branchIds = List<String>.unmodifiable(json['branch_ids'] as List);
    // Vai trò vận hành theo chi nhánh chỉ mở khi API trả về phạm vi hợp lệ.
    if (json['status'] != 'active' ||
        branchIds.any((id) => id.trim().isEmpty) ||
        (role != AccountRole.customer &&
            role != AccountRole.admin &&
            branchIds.isEmpty)) {
      throw const FormatException('Invalid account scope');
    }
    return Account(role: role, branchIds: branchIds);
  }

  final AccountRole role;
  final List<String> branchIds;

  bool canOpen(AccountRole workspace) =>
      role == workspace ||
      (role == AccountRole.admin &&
          (workspace == AccountRole.staff || workspace == AccountRole.kitchen));
}

class LockedAccount implements Exception {
  const LockedAccount();
}
