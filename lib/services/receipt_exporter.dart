import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';
import 'package:gal/gal.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:share_plus/share_plus.dart';

import '../models/receipt.dart';

/// Album the saved receipts land in, so they are easy to find in the gallery.
const String kAlbumName = 'NXT Receipts';

/// Turns the on-screen receipt into a PNG / PDF and hands it to the gallery or
/// the Android share sheet (WhatsApp, email, Bluetooth, ...).
class ReceiptExporter {
  /// Rasterises the widget behind [boundaryKey] at print resolution.
  static Future<Uint8List> capturePng(
    GlobalKey boundaryKey, {
    double pixelRatio = 3,
  }) async {
    final boundary =
        boundaryKey.currentContext?.findRenderObject() as RenderRepaintBoundary?;
    if (boundary == null) {
      throw StateError('Receipt is not ready to export yet.');
    }

    // The off-screen boundary can still be painting on the first frame.
    var attempts = 0;
    while (boundary.debugNeedsPaint && attempts < 10) {
      await Future<void>.delayed(const Duration(milliseconds: 20));
      attempts++;
    }

    final image = await boundary.toImage(pixelRatio: pixelRatio);
    final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
    image.dispose();
    if (byteData == null) {
      throw StateError('Could not render the receipt image.');
    }
    return byteData.buffer.asUint8List();
  }

  /// Saves the receipt to the device gallery (Pictures/NXT Receipts).
  static Future<void> saveImageToGallery(
    Uint8List pngBytes,
    Receipt receipt,
  ) async {
    if (!await Gal.hasAccess(toAlbum: true)) {
      await Gal.requestAccess(toAlbum: true);
    }
    await Gal.putImageBytes(
      pngBytes,
      album: kAlbumName,
      name: receipt.fileBaseName,
    );
  }

  /// Opens the Android share sheet with the receipt as a PNG attachment.
  static Future<void> shareImage(
    Uint8List pngBytes,
    Receipt receipt, {
    String? message,
  }) async {
    final file = await _writeTempFile(pngBytes, '${receipt.fileBaseName}.png');
    await SharePlus.instance.share(
      ShareParams(
        files: [XFile(file.path, mimeType: 'image/png')],
        text: message ?? _defaultMessage(receipt),
        subject: 'Receipt ${receipt.fileBaseName}',
      ),
    );
  }

  /// Wraps the rendered receipt in a single-page PDF, so the shared file keeps
  /// the exact same layout when it is printed.
  static Future<Uint8List> buildPdf(Uint8List pngBytes) async {
    final decoded = await _decodeSize(pngBytes);
    final doc = pw.Document();
    final image = pw.MemoryImage(pngBytes);
    final pageFormat = PdfPageFormat(
      PdfPageFormat.a4.width,
      PdfPageFormat.a4.width * decoded.height / decoded.width,
      marginAll: 0,
    );

    doc.addPage(
      pw.Page(
        pageFormat: pageFormat,
        build: (context) => pw.Image(image, fit: pw.BoxFit.fill),
      ),
    );
    return doc.save();
  }

  /// Writes the PDF to the public Downloads folder where that is still
  /// permitted, otherwise to the app's own external storage.
  static Future<File> savePdfToDownloads(
    Uint8List pdfBytes,
    Receipt receipt,
  ) async {
    final name = '${receipt.fileBaseName}.pdf';
    for (final dir in await _downloadCandidates()) {
      try {
        final file = File('${dir.path}${Platform.pathSeparator}$name');
        await file.writeAsBytes(pdfBytes, flush: true);
        return file;
      } on FileSystemException {
        // Scoped storage blocked this location; try the next one.
        continue;
      }
    }
    throw const FileSystemException('No writable folder for the PDF.');
  }

  static Future<void> sharePdf(Uint8List pdfBytes, Receipt receipt) async {
    final file = await _writeTempFile(pdfBytes, '${receipt.fileBaseName}.pdf');
    await SharePlus.instance.share(
      ShareParams(
        files: [XFile(file.path, mimeType: 'application/pdf')],
        text: _defaultMessage(receipt),
        subject: 'Receipt ${receipt.fileBaseName}',
      ),
    );
  }

  // ---------------------------------------------------------------- helpers

  static String _defaultMessage(Receipt receipt) {
    final name = receipt.customerName.trim();
    final who = name.isEmpty ? '' : '$name, ';
    return '${who}here is your receipt dated ${receipt.formattedDate}. '
        'Total: ${formatAmount(receipt.grandTotal)}.';
  }

  static Future<File> _writeTempFile(Uint8List bytes, String name) async {
    final dir = await getTemporaryDirectory();
    final file = File('${dir.path}${Platform.pathSeparator}$name');
    await file.writeAsBytes(bytes, flush: true);
    return file;
  }

  /// Folders to try for a PDF download, best first.
  static Future<List<Directory>> _downloadCandidates() async {
    final candidates = <Directory>[];
    if (Platform.isAndroid) {
      final publicDownloads = Directory('/storage/emulated/0/Download');
      if (await publicDownloads.exists()) candidates.add(publicDownloads);
      final external = await getExternalStorageDirectories(
        type: StorageDirectory.downloads,
      );
      if (external != null) candidates.addAll(external);
    }
    candidates.add(await getApplicationDocumentsDirectory());
    return candidates;
  }

  static Future<ui.Image> _decodeSize(Uint8List pngBytes) async {
    final codec = await ui.instantiateImageCodec(pngBytes);
    final frame = await codec.getNextFrame();
    return frame.image;
  }
}
