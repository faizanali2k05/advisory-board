// Development helper: renders the receipt to a PNG so the layout can be
// eyeballed against the printed form without running the app on a device.
//
//   flutter test test/render_preview.dart
//
// The file is written to build/receipt_preview.png.
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nxt_receipts/models/receipt.dart';
import 'package:nxt_receipts/services/settings_store.dart';
import 'package:nxt_receipts/widgets/receipt_document.dart';

void main() {
  // The test harness draws every glyph as a box unless a real font is loaded,
  // which hides wrapping problems. Borrow the system font when it is there.
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    const faces = [
      'C:/Windows/Fonts/arial.ttf',
      'C:/Windows/Fonts/arialbd.ttf',
    ];
    if (faces.every((path) => File(path).existsSync())) {
      final loader = FontLoader('Roboto');
      for (final path in faces) {
        loader.addFont(
          Future.value(ByteData.view(File(path).readAsBytesSync().buffer)),
        );
      }
      await loader.load();
    }
  });

  testWidgets('render receipt preview', (tester) async {
    final receipt = Receipt(
      customerName: 'Zafar Hayat',
      customerAddress: '793-B DHA Multan',
      customerPhone: '03083230633',
      date: DateTime(2026, 6, 30),
      items: [LineItem(description: '20-25-35-45mm', unit: 500, rate: 10)],
    );

    final boundaryKey = GlobalKey();
    tester.view.physicalSize = const Size(1200, 2200);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      MaterialApp(
        theme: ThemeData(fontFamily: 'Roboto'),
        home: Align(
          alignment: Alignment.topLeft,
          child: RepaintBoundary(
            key: boundaryKey,
            child: ReceiptDocument(receipt: receipt, settings: AppSettings()),
          ),
        ),
      ),
    );

    // Asset images only decode inside runAsync; precache them, then repaint.
    await tester.runAsync(() async {
      for (final element in find.byType(Image).evaluate()) {
        await precacheImage((element.widget as Image).image, element);
      }
    });
    await tester.pump();

    final boundary =
        boundaryKey.currentContext!.findRenderObject()! as RenderRepaintBoundary;
    final image = boundary.toImageSync(pixelRatio: 1);

    // Encoding and file I/O are real async, so they have to run outside the
    // fake clock or the test never finishes.
    await tester.runAsync(() async {
      final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
      final out = File('build/receipt_preview.png');
      await out.parent.create(recursive: true);
      await out.writeAsBytes(bytes!.buffer.asUint8List());
      // ignore: avoid_print
      print('WROTE ${out.path} ${image.width}x${image.height}');
    });
  }, timeout: const Timeout(Duration(seconds: 90)));
}
