import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/features/tables/presentation/print_table_qr_web.dart';
import 'package:web/web.dart' as web;

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
    'print sheet renders its own QR, table name and white quiet zone in Chrome',
    () async {
      final frame = web.HTMLIFrameElement();
      web.document.body!.appendChild(frame);
      addTearDown(() => frame.remove());
      final doc = frame.contentDocument!;
      const table = 'Bàn 03 <sân vườn>';
      await renderTableQr(
        doc,
        table,
        Uri.parse(
          'https://example.test/#/table?branch=q1&session=print-fixture',
        ),
      );
      expect(doc.title, 'DineFlow · $table');
      expect(doc.querySelector('h1')!.textContent, table);
      final qr = doc.querySelector('img')! as web.HTMLImageElement;
      expect(qr.naturalWidth, 900);
      expect(qr.naturalHeight, 900);
      expect(qr.style.padding, '8mm');
      expect(qr.src, startsWith('data:image/png;base64,'));
    },
  );
}
