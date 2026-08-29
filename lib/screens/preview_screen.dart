import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../models/receipt.dart';
import '../services/receipt_exporter.dart';
import '../services/settings_store.dart';
import '../widgets/receipt_document.dart';

/// Shows the finished receipt and exports it as an image or a PDF.
class PreviewScreen extends StatefulWidget {
  const PreviewScreen({
    super.key,
    required this.receipt,
    required this.store,
  });

  final Receipt receipt;
  final SettingsStore store;

  @override
  State<PreviewScreen> createState() => _PreviewScreenState();
}

class _PreviewScreenState extends State<PreviewScreen> {
  final _boundaryKey = GlobalKey();
  bool _busy = false;

  Future<void> _run(Future<void> Function() action, String doneMessage) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await action();
      if (!mounted || doneMessage.isEmpty) return;
      _toast(doneMessage);
    } catch (error) {
      if (!mounted) return;
      _toast('Could not finish: $error', isError: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _toast(String message, {bool isError = false}) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(message),
          backgroundColor: isError ? Theme.of(context).colorScheme.error : null,
        ),
      );
  }

  Future<Uint8List> _png() => ReceiptExporter.capturePng(_boundaryKey);

  Future<void> _shareImage() => _run(
        () async => ReceiptExporter.shareImage(await _png(), widget.receipt),
        '',
      );

  Future<void> _saveImage() => _run(
        () async => ReceiptExporter.saveImageToGallery(
          await _png(),
          widget.receipt,
        ),
        'Saved to your gallery in "$kAlbumName".',
      );

  Future<void> _sharePdf() => _run(
        () async => ReceiptExporter.sharePdf(
          await ReceiptExporter.buildPdf(await _png()),
          widget.receipt,
        ),
        '',
      );

  Future<void> _savePdf() => _run(() async {
        final pdf = await ReceiptExporter.buildPdf(await _png());
        final file =
            await ReceiptExporter.savePdfToDownloads(pdf, widget.receipt);
        if (mounted) _toast('PDF saved to ${file.path}');
      }, '');

  @override
  Widget build(BuildContext context) {
    final settings = widget.store.settings;

    return Scaffold(
      backgroundColor: const Color(0xFFE9EDF2),
      appBar: AppBar(
        title: const Text('Receipt'),
        actions: [
          PopupMenuButton<String>(
            tooltip: 'PDF',
            icon: const Icon(Icons.picture_as_pdf_outlined),
            onSelected: (value) =>
                value == 'share' ? _sharePdf() : _savePdf(),
            itemBuilder: (_) => const [
              PopupMenuItem(value: 'share', child: Text('Share as PDF')),
              PopupMenuItem(value: 'save', child: Text('Save PDF to Downloads')),
            ],
          ),
        ],
      ),
      body: Stack(
        children: [
          InteractiveViewer(
            minScale: 0.5,
            maxScale: 4,
            child: Center(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: PhysicalModel(
                  color: Colors.white,
                  elevation: 4,
                  child: FittedBox(
                    child: RepaintBoundary(
                      key: _boundaryKey,
                      child: ReceiptDocument(
                        receipt: widget.receipt,
                        settings: settings,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
          if (_busy)
            const ColoredBox(
              color: Color(0x66000000),
              child: Center(child: CircularProgressIndicator()),
            ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
          child: Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _busy ? null : _saveImage,
                  icon: const Icon(Icons.download_outlined),
                  label: const Padding(
                    padding: EdgeInsets.symmetric(vertical: 12),
                    child: Text('Download'),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: FilledButton.icon(
                  onPressed: _busy ? null : _shareImage,
                  icon: const Icon(Icons.share),
                  label: const Padding(
                    padding: EdgeInsets.symmetric(vertical: 12),
                    child: Text('Share'),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
