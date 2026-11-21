import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/authorized_api.dart';
import '../../../core/network.dart';
import 'session.dart';

final registrationApiProvider = Provider<AuthorizedApi>((ref) {
  final api = ref.watch(apiProvider);
  final identity = ref.watch(identityProvider).asData?.value;
  if (api == null || identity == null || !identity.emailVerified) {
    throw StateError('Verified identity required');
  }
  return AuthorizedApi(
    api,
    identity.getIdToken,
    isCurrent: () =>
        ref.mounted &&
        ref.read(identityProvider).asData?.value?.uid == identity.uid,
  );
});

final applicationsProvider = FutureProvider.autoDispose<List<Json>>((
  ref,
) async {
  final response = await ref
      .watch(registrationApiProvider)
      .request('GET', 'auth/registration');
  return (response['data'] as List).cast<Json>();
});
