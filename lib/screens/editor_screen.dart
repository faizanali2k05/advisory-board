import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../models/receipt.dart';
import '../services/settings_store.dart';
import 'preview_screen.dart';
import 'settings_screen.dart';

/// The data-entry screen: customer details, date and the item rows.
class EditorScreen extends StatefulWidget {
  const EditorScreen({super.key, required this.store});

  final SettingsStore store;

  @override
  State<EditorScreen> createState() => _EditorScreenState();
}

class _EditorScreenState extends State<EditorScreen> {
  final _formKey = GlobalKey<FormState>();
  final _receipt = Receipt();

  final _nameController = TextEditingController();
  final _addressController = TextEditingController();
  final _phoneController = TextEditingController();
  final List<_ItemControllers> _itemControllers = [];

  @override
  void initState() {
    super.initState();
    _itemControllers.add(_ItemControllers(_receipt.items.first));
  }

  @override
  void dispose() {
    _nameController.dispose();
    _addressController.dispose();
    _phoneController.dispose();
    for (final controllers in _itemControllers) {
      controllers.dispose();
    }
    super.dispose();
  }

  void _addItem() {
    setState(() {
      final item = LineItem();
      _receipt.items.add(item);
      _itemControllers.add(_ItemControllers(item));
    });
  }

  void _removeItem(int index) {
    setState(() {
      _receipt.items.removeAt(index);
      _itemControllers.removeAt(index).dispose();
      if (_receipt.items.isEmpty) _addItem();
    });
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _receipt.date,
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (picked != null) setState(() => _receipt.date = picked);
  }

  void _openPreview() {
    FocusScope.of(context).unfocus();
    if (!_formKey.currentState!.validate()) return;

    if (_receipt.items.every((item) => item.isEmpty)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Add at least one item first.')),
      );
      return;
    }

    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => PreviewScreen(receipt: _receipt, store: widget.store),
      ),
    );
  }

  void _newReceipt() {
    setState(() {
      _nameController.clear();
      _addressController.clear();
      _phoneController.clear();
      _receipt
        ..customerName = ''
        ..customerAddress = ''
        ..customerPhone = ''
        ..date = DateTime.now()
        ..items = [LineItem()];
      for (final controllers in _itemControllers) {
        controllers.dispose();
      }
      _itemControllers
        ..clear()
        ..add(_ItemControllers(_receipt.items.first));
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('New Receipt'),
        actions: [
          IconButton(
            tooltip: 'Clear',
            onPressed: _newReceipt,
            icon: const Icon(Icons.refresh),
          ),
          IconButton(
            tooltip: 'Settings',
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => SettingsScreen(store: widget.store),
              ),
            ),
            icon: const Icon(Icons.settings_outlined),
          ),
        ],
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 120),
          children: [
            _sectionCard(
              title: 'Customer',
              icon: Icons.person_outline,
              children: [
                TextFormField(
                  controller: _nameController,
                  textCapitalization: TextCapitalization.words,
                  decoration: const InputDecoration(
                    labelText: 'Name',
                    hintText: 'Zafar Hayat',
                  ),
                  validator: (value) => (value == null || value.trim().isEmpty)
                      ? 'Customer name is required'
                      : null,
                  onChanged: (value) => _receipt.customerName = value,
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _addressController,
                  textCapitalization: TextCapitalization.words,
                  decoration: const InputDecoration(
                    labelText: 'Address',
                    hintText: '793-B DHA Multan',
                  ),
                  onChanged: (value) => _receipt.customerAddress = value,
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _phoneController,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(
                    labelText: 'Phone',
                    hintText: '03083230633',
                  ),
                  onChanged: (value) => _receipt.customerPhone = value,
                ),
                const SizedBox(height: 12),
                InkWell(
                  onTap: _pickDate,
                  borderRadius: BorderRadius.circular(8),
                  child: InputDecorator(
                    decoration: const InputDecoration(
                      labelText: 'Date',
                      suffixIcon: Icon(Icons.calendar_today_outlined),
                    ),
                    child: Text(_receipt.formattedDate),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            _sectionCard(
              title: 'Items',
              icon: Icons.list_alt_outlined,
              children: [
                for (var i = 0; i < _receipt.items.length; i++)
                  _itemRow(i, theme),
                const SizedBox(height: 4),
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton.icon(
                    onPressed: _addItem,
                    icon: const Icon(Icons.add),
                    label: const Text('Add item'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Card(
              color: theme.colorScheme.primaryContainer,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 18,
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('TOTAL', style: theme.textTheme.titleMedium),
                    Text(
                      '${widget.store.settings.currency}'
                      '${formatAmount(_receipt.grandTotal)}',
                      style: theme.textTheme.headlineSmall
                          ?.copyWith(fontWeight: FontWeight.bold),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
          child: FilledButton.icon(
            onPressed: _openPreview,
            icon: const Icon(Icons.receipt_long),
            label: const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Text('Preview & Share'),
            ),
          ),
        ),
      ),
    );
  }

  Widget _sectionCard({
    required String title,
    required IconData icon,
    required List<Widget> children,
  }) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Icon(icon, size: 20),
                const SizedBox(width: 8),
                Text(
                  title,
                  style: Theme.of(context)
                      .textTheme
                      .titleMedium
                      ?.copyWith(fontWeight: FontWeight.w600),
                ),
              ],
            ),
            const SizedBox(height: 16),
            ...children,
          ],
        ),
      ),
    );
  }

  Widget _itemRow(int index, ThemeData theme) {
    final item = _receipt.items[index];
    final controllers = _itemControllers[index];

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          border: Border.all(color: theme.dividerColor),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Column(
          children: [
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: controllers.description,
                    decoration: InputDecoration(
                      labelText: 'Item ${index + 1}',
                      hintText: '20-25-35-45mm',
                      isDense: true,
                    ),
                    onChanged: (value) =>
                        setState(() => item.description = value),
                  ),
                ),
                IconButton(
                  tooltip: 'Remove item',
                  onPressed: _receipt.items.length == 1 && item.isEmpty
                      ? null
                      : () => _removeItem(index),
                  icon: const Icon(Icons.delete_outline),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: controllers.unit,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    inputFormatters: [_decimalFormatter],
                    decoration: const InputDecoration(
                      labelText: 'Unit',
                      hintText: '500',
                      isDense: true,
                    ),
                    onChanged: (value) => setState(
                      () => item.unit = double.tryParse(value) ?? 0,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: controllers.rate,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    inputFormatters: [_decimalFormatter],
                    decoration: const InputDecoration(
                      labelText: 'Rate',
                      hintText: '10',
                      isDense: true,
                    ),
                    onChanged: (value) => setState(
                      () => item.rate = double.tryParse(value) ?? 0,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: InputDecorator(
                    decoration: const InputDecoration(
                      labelText: 'Total',
                      isDense: true,
                    ),
                    child: Text(
                      formatAmount(item.total),
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

final _decimalFormatter =
    FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d*'));

/// Text controllers for one item row, seeded from the model.
class _ItemControllers {
  _ItemControllers(LineItem item)
      : description = TextEditingController(text: item.description),
        unit = TextEditingController(
          text: item.unit == 0 ? '' : formatAmount(item.unit),
        ),
        rate = TextEditingController(
          text: item.rate == 0 ? '' : formatAmount(item.rate),
        );

  final TextEditingController description;
  final TextEditingController unit;
  final TextEditingController rate;

  void dispose() {
    description.dispose();
    unit.dispose();
    rate.dispose();
  }
}
