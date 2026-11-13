# Cấu hình Firebase

DineFlow Mobile dùng Firebase Auth của dự án hiện có và xác thực qua backend. [Checklist](../docs/rebuild/05-firebase-checklist.md) có hướng dẫn xác nhận provider và lấy cấu hình Android. `google-services.json` và `GoogleService-Info.plist` là cấu hình từng bản cài và được Git ignore.

Rules web legacy nằm ở [firestore.rules](../firestore.rules). Firestore legacy chỉ hỗ trợ hồ sơ đang chuyển đổi, còn dữ liệu nghiệp vụ và quyền API nằm ở MySQL. Cấu hình FCM, Storage và App Check sẽ đi cùng tính năng sử dụng chúng.
