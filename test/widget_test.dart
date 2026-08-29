import 'package:flutter_test/flutter_test.dart';
import 'package:nxt_receipts/models/receipt.dart';

void main() {
  test('line total is unit times rate', () {
    final item = LineItem(description: '20-25-35-45mm', unit: 500, rate: 10);
    expect(item.total, 5000);
  });

  test('grand total adds up every row', () {
    final receipt = Receipt(items: [
      LineItem(description: 'A', unit: 500, rate: 10),
      LineItem(description: 'B', unit: 2, rate: 250.5),
    ]);
    expect(receipt.grandTotal, 5501);
  });

  test('amounts drop needless decimals', () {
    expect(formatAmount(5000), '5,000');
    expect(formatAmount(1250.5), '1,250.5');
  });

  test('blank rows are not printed', () {
    expect(LineItem().isEmpty, isTrue);
    expect(LineItem(description: 'x').isEmpty, isFalse);
  });

  test('file name is safe and dated', () {
    final receipt = Receipt(
      customerName: 'Zafar Hayat',
      date: DateTime(2026, 6, 30),
    );
    expect(receipt.fileBaseName, 'Zafar_Hayat_30-06-2026');
  });
}
