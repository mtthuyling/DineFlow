import 'package:dio/dio.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../features/auth/domain/account.dart';
import '../l10n/app_localizations.dart';

String errorMessage(AppLocalizations strings, Object error) {
  if (error is LockedAccount) return strings.accountLocked;
  if (error is FirebaseAuthException) {
    return switch (error.code) {
      'invalid-credential' ||
      'wrong-password' ||
      'user-not-found' => strings.invalidCredentials,
      'email-already-in-use' => strings.emailInUse,
      'user-disabled' => strings.accountLocked,
      'user-token-expired' || 'invalid-user-token' => strings.sessionExpired,
      'network-request-failed' => strings.networkError,
      'too-many-requests' => strings.tooManyRequests,
      'operation-not-allowed' => strings.authUnavailable,
      'popup-blocked' => strings.popupBlocked,
      'popup-closed-by-user' ||
      'cancelled-popup-request' => strings.popupClosed,
      'unauthorized-domain' => strings.unauthorizedDomain,
      'weak-password' => strings.invalidPassword,
      _ => strings.actionError,
    };
  }
  if (error is GoogleSignInException) return strings.googleUnavailable;
  if (error is DioException) {
    return switch (error.response?.statusCode) {
      401 => strings.sessionExpired,
      403 => strings.accessDenied,
      409 => strings.tableConflict,
      429 => strings.tooManyRequests,
      null || >= 500 => strings.networkError,
      _ => strings.actionError,
    };
  }
  return strings.actionError;
}
