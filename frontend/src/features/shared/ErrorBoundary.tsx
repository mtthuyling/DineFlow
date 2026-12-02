import { Component, type ReactNode } from 'react';
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="df-app df-verification" role="alert">
        <h1>DineFlow cần tải lại</h1>
        <p>Giao diện gặp sự cố. Tải lại để đồng bộ trạng thái mới nhất từ nhà hàng.</p>
        <button onClick={() => window.location.reload()}>Tải lại ứng dụng</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
