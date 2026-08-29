import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';

import '../services/settings_store.dart';

/// Business details that appear on every receipt, plus the logo.
class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, required this.store});

  final SettingsStore store;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  late final AppSettings _draft = widget.store.settings.copy();
  late final TextEditingController _heading =
      TextEditingController(text: _draft.productHeading);
  late final TextEditingController _sellerName =
      TextEditingController(text: _draft.sellerName);
  late final TextEditingController _sellerPhone =
      TextEditingController(text: _draft.sellerPhone);
  late final TextEditingController _currency =
      TextEditingController(text: _draft.currency);

  @override
  void dispose() {
    _heading.dispose();
    _sellerName.dispose();
    _sellerPhone.dispose();
    _currency.dispose();
    super.dispose();
  }

  Future<void> _pickLogo() async {
    final picked = await ImagePicker().pickImage(
      source: ImageSource.gallery,
      imageQuality: 100,
    );
    if (picked == null) return;

    // Copy into app storage so the logo survives even if the original moves.
    final dir = await getApplicationDocumentsDirectory();
    final target = File(
      '${dir.path}${Platform.pathSeparator}logo${_extension(picked.path)}',
    );
    await target.writeAsBytes(await picked.readAsBytes(), flush: true);
    setState(() => _draft.logoPath = target.path);
  }

  String _extension(String path) {
    final dot = path.lastIndexOf('.');
    return dot == -1 ? '.png' : path.substring(dot);
  }

  Future<void> _save() async {
    _draft
      ..productHeading = _heading.text.trim()
      ..sellerName = _sellerName.text.trim()
      ..sellerPhone = _sellerPhone.text.trim()
      ..currency = _currency.text.trim();
    await widget.store.save(_draft);
    if (mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Settings'),
        actions: [
          TextButton(onPressed: _save, child: const Text('Save')),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text('Logo', style: TextStyle(fontWeight: FontWeight.w600)),
                  const SizedBox(height: 12),
                  Container(
                    height: 110,
                    padding: const EdgeInsets.all(8),
                    color: Colors.white,
                    child: _draft.hasCustomLogo
                        ? Image.file(File(_draft.logoPath!),
                            fit: BoxFit.contain)
                        : Image.asset('assets/images/logo.png',
                            fit: BoxFit.contain),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: _pickLogo,
                          icon: const Icon(Icons.image_outlined),
                          label: const Text('Choose logo'),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: TextButton(
                          onPressed: _draft.logoPath == null
                              ? null
                              : () => setState(() => _draft.logoPath = null),
                          child: const Text('Use default'),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    controller: _heading,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'Product heading',
                      helperText: 'Shown under the date. Enter for a new line.',
                    ),
                  ),
                  const SizedBox(height: 16),
                  TextField(
                    controller: _sellerName,
                    decoration: const InputDecoration(
                      labelText: 'Your name (bottom left)',
                    ),
                  ),
                  const SizedBox(height: 16),
                  TextField(
                    controller: _sellerPhone,
                    keyboardType: TextInputType.phone,
                    decoration: const InputDecoration(
                      labelText: 'Your phone (bottom left)',
                    ),
                  ),
                  const SizedBox(height: 16),
                  TextField(
                    controller: _currency,
                    decoration: const InputDecoration(
                      labelText: 'Currency prefix',
                      helperText: 'Printed before the rate and the total.',
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
