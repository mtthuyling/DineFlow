export type LoginRole = 'customer' | 'staff' | 'kitchen' | 'admin';

export function authErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code;
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email hoặc mật khẩu không chính xác.';
    case 'auth/invalid-email':
      return 'Địa chỉ email không hợp lệ.';
    case 'auth/too-many-requests':
      return 'Bạn đã thử quá nhiều lần. Vui lòng đợi một lúc rồi thử lại.';
    case 'auth/network-request-failed':
      return 'Không thể kết nối. Vui lòng kiểm tra mạng và thử lại.';
    case 'auth/user-disabled':
      return 'Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.';
    case 'auth/operation-not-allowed':
      return 'Đăng nhập email chưa được bật. Vui lòng liên hệ quản trị viên.';
    case 'auth/invalid-api-key':
    case 'auth/configuration-not-found':
      return 'Dịch vụ đăng nhập chưa được cấu hình. Vui lòng liên hệ quản trị viên.';
    case 'permission-denied':
    case 'unavailable':
      return 'Không thể đọc quyền tài khoản. Vui lòng thử lại hoặc liên hệ quản trị viên.';
    default:
      return code
        ? 'Không thể đăng nhập lúc này. Vui lòng thử lại.'
        : error instanceof Error
          ? error.message
          : 'Đã xảy ra lỗi. Vui lòng thử lại.';
  }
}
