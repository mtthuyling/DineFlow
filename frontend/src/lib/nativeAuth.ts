import { Capacitor } from '@capacitor/core';
import {
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  linkWithCredential,
  linkWithPopup,
  type Auth,
  type User,
} from 'firebase/auth';

async function googleCredential() {
  const webClientId = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID;
  if (!webClientId) throw new Error('Chưa cấu hình Google Web Client ID cho đăng nhập native.');
  const { SocialLogin } = await import('@capgo/capacitor-social-login');
  await SocialLogin.initialize({
    google: {
      webClientId,
      iOSClientId: import.meta.env.VITE_GOOGLE_IOS_CLIENT_ID,
      mode: 'online',
      skipAuthOnlyAuthorizationAfterSignIn: true,
    },
  });
  const response = await SocialLogin.login({ provider: 'google', options: {} });
  if (!('idToken' in response.result) || !response.result.idToken)
    throw new Error('Google không trả ID token.');
  return GoogleAuthProvider.credential(response.result.idToken);
}
export async function googleSignIn(auth: Auth) {
  if (!Capacitor.isNativePlatform()) return signInWithPopup(auth, new GoogleAuthProvider());
  return signInWithCredential(auth, await googleCredential());
}
export async function googleLink(user: User) {
  if (!Capacitor.isNativePlatform()) return linkWithPopup(user, new GoogleAuthProvider());
  return linkWithCredential(user, await googleCredential());
}
