import 'dart:convert';
import 'dart:js_interop';
import 'dart:ui' as ui;

import 'package:qr_flutter/qr_flutter.dart';
import 'package:web/web.dart' as web;

const canPrintTableQr = true;

Future<void> printTableQr(String table, Uri url) async {
  final sheet = web.window.open('about:blank', '_blank');
  if (sheet == null) throw StateError('Print window blocked');
  try {
    await renderTableQr(sheet.document, table, url);
    sheet.focus();
    sheet.print();
  } catch (_) {
    sheet.close();
    rethrow;
  }
}

Future<void> renderTableQr(web.Document doc, String table, Uri url) async {
  doc.title = 'DineFlow · $table';
  final body = doc.body!;
  body.style.cssText = 'text-align:center;font:18px system-ui;color:#122520;background:white;padding:12mm';
  body.appendChild(doc.createElement('h1')..textContent = table);
  final painter = QrPainter(
    data: url.toString(),
    version: QrVersions.auto,
    errorCorrectionLevel: QrErrorCorrectLevel.M,
    eyeStyle: const QrEyeStyle(
      color: ui.Color(0xff000000),
      eyeShape: QrEyeShape.square,
    ),
    dataModuleStyle: const QrDataModuleStyle(
      color: ui.Color(0xff000000),
      dataModuleShape: QrDataModuleShape.square,
    ),
  );
  final result = await painter.toImageData(900, format: ui.ImageByteFormat.png);
  if (result == null) throw StateError('QR rendering failed');
  final bytes = result.buffer.asUint8List(
    result.offsetInBytes,
    result.lengthInBytes,
  );
  final photo = doc.createElement('img') as web.HTMLImageElement;
  photo.alt = 'QR · $table';
  photo.style.cssText = 'width:72mm;height:72mm;padding:8mm;background:white';
  photo.src = 'data:image/png;base64,${base64Encode(bytes)}';
  body.appendChild(photo);
  body.appendChild(
    doc.createElement('p')..textContent = 'Quét mã QR để gọi món tại bàn',
  );
  await photo.decode().toDart;
}
