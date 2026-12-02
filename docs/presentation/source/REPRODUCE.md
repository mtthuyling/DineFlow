# Tái tạo và kiểm tra

Chạy từ thư mục gốc repository, trên checkout tài liệu riêng. Snapshot nguồn phải ở SHA `3fa863f41c6dbe912b691b52bfb531b2a74c81e5` hoặc cần nghiên cứu lại các thay đổi trước khi cập nhật nội dung.

`DINEFLOW_SOURCE` trỏ tới checkout nguồn chỉ đọc. Các script không tự pull/merge, migrate, seed hoặc cấu hình dịch vụ. Cần dependency React/Vite/TypeScript/Playwright đã có sẵn trong `frontend/node_modules`, Chrome và runtime tài liệu riêng. Không dùng tài khoản production cho harness chụp ảnh.

Ví dụ PowerShell trong môi trường đã cung cấp runtime:

```powershell
$env:DINEFLOW_ROOT = (Get-Location).Path
$env:DINEFLOW_SOURCE = Join-Path $env:DINEFLOW_ROOT '.rebuild-check/latest-main'
$env:DINEFLOW_RUNTIME = 'C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies'
$taskNode = Join-Path $env:DINEFLOW_RUNTIME 'node/bin/node.exe'
$taskPython = Join-Path $env:DINEFLOW_RUNTIME 'python/python.exe'

# Chuẩn bị checkout đúng SHA nếu chưa tồn tại; không chuyển nhánh main.
if (-not (Test-Path -LiteralPath $env:DINEFLOW_SOURCE)) {
  git worktree add --detach $env:DINEFLOW_SOURCE 3fa863f41c6dbe912b691b52bfb531b2a74c81e5
}

& $taskNode docs/presentation/source/research-assets.mjs
& $taskNode docs/presentation/source/capture-product.mjs
& $taskNode docs/presentation/source/build-decks.mjs all
& $taskNode docs/presentation/source/supporting-documents.mjs
& $taskPython docs/presentation/source/build-speaker-notes.py

# Windows có Microsoft Word và PowerPoint.
& docs/presentation/source/native-review.ps1

# Decoder QR cài riêng trong thư mục build đã được ignore.
npm install --prefix .rebuild-check/presentation-qr-check --cache .rebuild-check/npm-presentation-cache --no-save --package-lock=false --ignore-scripts --no-audit --no-fund jsqr@1.4.0
& $taskNode docs/presentation/source/validate-qr.mjs
& $taskPython docs/presentation/source/verify-delivery.py
```

Nếu Chrome ở vị trí khác, đặt `DINEFLOW_CHROME_PATH`. Nếu đường dẫn runtime hoặc Presentations skill khác, đặt `DINEFLOW_RUNTIME` và `DINEFLOW_PRESENTATION_SKILL` tương ứng. Không có Microsoft Office thì builder vẫn tạo PPTX và PDF xem từ ảnh render; kiểm tra native Office và PDF searchable cần thực hiện ở máy có Office trước khi công bố đã nghiệm thu.

Kiểm tra tự động không thay thế việc xem từng slide/trang, kiểm tra source mới, link và các giới hạn nghiệp vụ. Khi đổi nội dung hoặc ảnh, render lại phần thay đổi và quét cả bộ để phát hiện ảnh hưởng ngoài ý muốn. `DineFlow_Validation_Report.md` là hồ sơ bàn giao của lần tạo hiện tại, cần cập nhật sau một lần sửa mới. Canva chưa được kiểm tra import trực tiếp trong lần bàn giao này.
