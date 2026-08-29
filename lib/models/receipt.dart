import 'package:intl/intl.dart';

/// A single row of the receipt table: Item | Unit | Rate | Total.
class LineItem {
  LineItem({this.description = '', this.unit = 0, this.rate = 0});

  String description;
  double unit;
  double rate;

  double get total => unit * rate;

  bool get isEmpty => description.trim().isEmpty && unit == 0 && rate == 0;

  Map<String, dynamic> toJson() => {
        'description': description,
        'unit': unit,
        'rate': rate,
      };

  factory LineItem.fromJson(Map<String, dynamic> json) => LineItem(
        description: json['description'] as String? ?? '',
        unit: (json['unit'] as num?)?.toDouble() ?? 0,
        rate: (json['rate'] as num?)?.toDouble() ?? 0,
      );
}

/// Everything the user fills in for one receipt.
class Receipt {
  Receipt({
    this.customerName = '',
    this.customerAddress = '',
    this.customerPhone = '',
    DateTime? date,
    List<LineItem>? items,
  })  : date = date ?? DateTime.now(),
        items = items ?? [LineItem()];

  String customerName;
  String customerAddress;
  String customerPhone;
  DateTime date;
  List<LineItem> items;

  double get grandTotal =>
      items.fold<double>(0, (sum, item) => sum + item.total);

  String get formattedDate => DateFormat('dd-MM-yyyy').format(date);

  /// Safe, descriptive base name for the exported PNG / PDF file.
  String get fileBaseName {
    final name = customerName.trim().isEmpty ? 'Receipt' : customerName.trim();
    final slug = name.replaceAll(RegExp(r'[^A-Za-z0-9]+'), '_');
    return '${slug}_${DateFormat('dd-MM-yyyy').format(date)}';
  }
}

/// Formats numbers the way the printed receipt does: no decimals when the
/// value is whole, at most two otherwise, with thousands separators.
String formatAmount(double value) {
  final isWhole = value == value.roundToDouble();
  final pattern = isWhole ? '#,##0' : '#,##0.##';
  return NumberFormat(pattern).format(value);
}
