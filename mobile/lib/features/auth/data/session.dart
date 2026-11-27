import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../../../core/network.dart';
import '../domain/account.dart';

final firebaseReadyProvider = Provider<bool>((ref) => false);
final authProvider = Provider<FirebaseAuth?>(
  (ref) => ref.watch(firebaseReadyProvider) ? FirebaseAuth.instance : null,
);

final identityProvider = StreamProvider<User?>((ref) {
  final auth = ref.watch(authProvider);
  return (auth?.userChanges() ?? Stream<User?>.value(null)).distinct(
    (previous, next) =>
        previous?.uid == next?.uid &&
        previous?.emailVerified == next?.emailVerified,
  );
});

enum VerificationDelivery { sent, failed }

typedef RegistrationStatus = ({
  bool busy,
  String? uid,
  VerificationDelivery? delivery,
});

final registrationProvider = NotifierProvider<Registration, RegistrationStatus>(
  Registration.new,
);

class Registration extends Notifier<RegistrationStatus> {
  @override
  RegistrationStatus build() => (busy: false, uid: null, delivery: null);

  Future<void> submit(
    FirebaseAuth auth, {
    required String name,
    required String email,
    required String password,
  }) async {
    if (state.busy) return;
    state = (busy: true, uid: null, delivery: null);
    User? created;
    VerificationDelivery? delivery;
    try {
      final credential = await auth.createUserWithEmailAndPassword(
        email: email,
        password: password,
      );
      final user = created = credential.user!;
      try {
        await user.updateDisplayName(name);
      } on FirebaseAuthException {
        // A profile update can fail after Firebase has created the account.
      }
      try {
        await user.sendEmailVerification();
        delivery = VerificationDelivery.sent;
      } on FirebaseAuthException {
        delivery = VerificationDelivery.failed;
      }
    } finally {
      if (ref.mounted) {
        final uid = created?.uid;
        if (uid != null &&
            ref.read(identityProvider).asData?.value?.uid != uid) {
          ref.invalidate(identityProvider);
        }
        state = (busy: false, uid: uid, delivery: delivery);
      }
    }
  }
}

final accountProvider = FutureProvider.autoDispose<Account?>((ref) async {
  final identity = ref.watch(identityProvider).asData?.value;
  final api = ref.watch(apiProvider);
  if (identity == null || !identity.emailVerified || api == null) return null;

  final cancelToken = CancelToken();
  ref.onDispose(cancelToken.cancel);

  Future<Response<Map<String, dynamic>>> fetch({bool refresh = false}) async {
    // SDK Firebase quản lý phiên. Chỉ giữ ID token trong header của request.
    final token = await identity.getIdToken(refresh);
    if (token == null || token.isEmpty) {
      throw const FormatException('Missing ID token');
    }
    return api.get<Map<String, dynamic>>(
      // Lấy các vai trò trước khi có lựa chọn, kể cả khi quyền vừa được cập nhật.
      'auth/me',
      options: Options(
        followRedirects: false,
        headers: {'Authorization': 'Bearer $token'},
      ),
      cancelToken: cancelToken,
    );
  }

  Future<Response<Map<String, dynamic>>> fetchWithRetry() async {
    try {
      return await fetch();
    } on DioException catch (error) {
      if (error.response?.statusCode != 401) rethrow;
      return fetch(refresh: true);
    }
  }

  final response = await fetchWithRetry();
  final data = response.data?['data'];
  if (data is! Map<String, dynamic>) {
    throw const FormatException('Missing account');
  }
  final account = Account.fromJson(data);
  final baseline = jsonEncode(data);
  var checking = false;
  // Keep the mounted workspace stable while checking unchanged permissions.
  // Only reload the account when grants change or the server rejects the session.
  final timer = Timer.periodic(const Duration(seconds: 15), (_) async {
    if (checking || !ref.mounted) return;
    checking = true;
    try {
      final fresh = await fetchWithRetry();
      if (ref.mounted && jsonEncode(fresh.data?['data']) != baseline) {
        ref.invalidateSelf();
      }
    } catch (error) {
      final rejected =
          error is DioException &&
          const [401, 403].contains(error.response?.statusCode);
      final expired =
          error is FirebaseAuthException &&
          const {
            'user-token-expired',
            'invalid-user-token',
            'user-disabled',
            'user-not-found',
          }.contains(error.code);
      if (ref.mounted && (rejected || expired || error is FormatException)) {
        ref.invalidateSelf();
      }
      // Transient network errors leave the current UI in place; each API action still authorizes on the server.
    } finally {
      checking = false;
    }
  });
  ref.onDispose(timer.cancel);
  return account;
});

final googleInitializationProvider = FutureProvider<void>(
  (ref) => GoogleSignIn.instance.initialize(),
);

Future<void> signOut(FirebaseAuth auth) async {
  final google = auth.currentUser?.providerData.any(
    (provider) => provider.providerId == 'google.com',
  );
  await auth.signOut();
  if (!kIsWeb && google == true) {
    try {
      await GoogleSignIn.instance.signOut();
    } on GoogleSignInException {
      // Phiên Firebase đã kết thúc kể cả khi Google không xóa được trạng thái chọn tài khoản.
    }
  }
}

Future<UserCredential> signInWithGoogle(
  FirebaseAuth auth,
  Future<void> Function() initializeNative,
) async {
  // Chrome cần mở popup ngay trong thao tác bấm. Android dùng credential native.
  if (kIsWeb) {
    return auth.signInWithPopup(GoogleAuthProvider());
  }
  await initializeNative();
  final account = await GoogleSignIn.instance.authenticate();
  final token = account.authentication.idToken;
  if (token == null || token.isEmpty) {
    throw const FormatException('Missing Google ID token');
  }
  return auth.signInWithCredential(
    GoogleAuthProvider.credential(idToken: token),
  );
}
