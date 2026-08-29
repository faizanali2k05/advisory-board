import 'dart:io';

import 'package:flutter/material.dart';

import '../models/receipt.dart';
import '../services/settings_store.dart';

/// Fixed design canvas. Everything below is measured against this width so the
/// rendered receipt is identical on every screen size and at every export
/// resolution.
const double kDocWidth = 1000;

/// Height of the table box on a receipt with only a couple of rows, which is
/// what gives the printed form its tall empty area.
const double kTableMinHeight = 1018;

const double _pageMargin = 22;
const double _headerRowHeight = 118;
const double _itemRowHeight = 120;

const Color _ink = Color(0xFF111111);
const Color _rule = Color(0xFF1A1A1A);

/// Column proportions, taken from the printed form: Item | Unit | Rate | Total.
const List<int> _columnFlex = [387, 170, 171, 168];

/// The receipt itself, drawn at [kDocWidth] logical pixels wide.
///
/// Wrap it in a [RepaintBoundary] to capture it as an image, or in a
/// [FittedBox] to show it on screen.
class ReceiptDocument extends StatelessWidget {
  const ReceiptDocument({
    super.key,
    required this.receipt,
    required this.settings,
  });

  final Receipt receipt;
  final AppSettings settings;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: kDocWidth,
      color: Colors.white,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _logoBlock(),
          _infoBlock(),
          const SizedBox(height: 17),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: _pageMargin),
            child: _table(),
          ),
          _footer(),
        ],
      ),
    );
  }

  // ---------------------------------------------------------------- header

  Widget _logoBlock() {
    return Padding(
      padding: const EdgeInsets.only(top: 8, right: 20, bottom: 6),
      child: Align(
        alignment: Alignment.topRight,
        child: SizedBox(width: 300, child: _logoImage()),
      ),
    );
  }

  Widget _logoImage() {
    if (settings.hasCustomLogo) {
      return Image.file(
        File(settings.logoPath!),
        fit: BoxFit.contain,
        errorBuilder: (_, _, _) => _bundledLogo(),
      );
    }
    return _bundledLogo();
  }

  Widget _bundledLogo() =>
      Image.asset('assets/images/logo.png', fit: BoxFit.contain);

  // ------------------------------------------------ customer / date block

  Widget _infoBlock() {
    return Padding(
      padding: const EdgeInsets.only(left: _pageMargin, right: _pageMargin),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(flex: 47, child: _customerFields()),
          const SizedBox(width: 26),
          Expanded(flex: 53, child: _dateAndHeading()),
        ],
      ),
    );
  }

  Widget _customerFields() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _filledField(
          receipt.customerName,
          fontSize: 60,
          align: TextAlign.left,
          padLeft: 24,
        ),
        const SizedBox(height: 14),
        _filledField(receipt.customerAddress, fontSize: 40),
        const SizedBox(height: 14),
        _filledField(receipt.customerPhone, fontSize: 40),
      ],
    );
  }

  /// A single line of filled-in text that gives up size rather than spilling
  /// out of its box, so a long name or a six-figure total still fits.
  Widget _shrinkToFit(
    String value, {
    required double fontSize,
    Alignment alignment = Alignment.center,
    FontWeight weight = FontWeight.w700,
    Color color = _ink,
  }) {
    return FittedBox(
      fit: BoxFit.scaleDown,
      alignment: alignment,
      child: Text(
        value,
        maxLines: 1,
        softWrap: false,
        style: TextStyle(
          fontSize: fontSize,
          fontWeight: weight,
          color: color,
          height: 1.1,
        ),
      ),
    );
  }

  /// A value sitting on a pre-printed rule, like the blanks on the form.
  Widget _filledField(
    String value, {
    required double fontSize,
    TextAlign align = TextAlign.center,
    double padLeft = 0,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: EdgeInsets.only(left: padLeft, right: 8),
          child: _shrinkToFit(
            value,
            fontSize: fontSize,
            alignment: align == TextAlign.left
                ? Alignment.centerLeft
                : Alignment.center,
          ),
        ),
        const SizedBox(height: 6),
        Container(height: 3, color: _rule),
      ],
    );
  }

  Widget _dateAndHeading() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 22),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              const Text(
                'Date',
                style: TextStyle(
                  fontSize: 42,
                  fontWeight: FontWeight.w400,
                  color: Color(0xFF3A3A3A),
                  height: 1.1,
                ),
              ),
              const SizedBox(width: 18),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _shrinkToFit(receipt.formattedDate, fontSize: 40),
                    const SizedBox(height: 6),
                    Container(height: 3, color: _rule),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 26),
        Text(
          settings.productHeading,
          textAlign: TextAlign.center,
          maxLines: 3,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(
            fontSize: 42,
            fontWeight: FontWeight.w400,
            color: _ink,
            height: 1.28,
          ),
        ),
      ],
    );
  }

  // ----------------------------------------------------------------- table

  Widget _table() {
    final rows = receipt.items.where((item) => !item.isEmpty).toList();

    // The outer box carries the border so that it always reaches
    // [kTableMinHeight], which is what leaves the tall empty area under the
    // last row on a short receipt.
    return Container(
      constraints: const BoxConstraints(minHeight: kTableMinHeight),
      decoration: BoxDecoration(border: Border.all(color: _rule, width: 3)),
      child: Stack(
        children: [
          // Column separators run the full height of the box, including the
          // empty area below the last row.
          Positioned.fill(child: _columnSeparators()),
          Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _tableHeader(),
              Container(height: 3, color: _rule),
              for (final item in rows) _tableRow(item),
            ],
          ),
        ],
      ),
    );
  }

  Widget _columnSeparators() {
    return Row(
      children: [
        for (var i = 0; i < _columnFlex.length; i++)
          Expanded(
            flex: _columnFlex[i],
            child: Container(
              decoration: BoxDecoration(
                border: Border(
                  // The last column's right edge is the table border itself.
                  right: i == _columnFlex.length - 1
                      ? BorderSide.none
                      : const BorderSide(color: _rule, width: 3),
                ),
              ),
            ),
          ),
      ],
    );
  }

  Widget _tableHeader() {
    return SizedBox(
      height: _headerRowHeight,
      child: Row(
        children: [
          _headerCell(0, 'Item', 36),
          _headerCell(1, 'Unit', 50),
          _headerCell(2, 'Rate', 38),
          _headerCell(3, 'Total', 36),
        ],
      ),
    );
  }

  Widget _headerCell(int index, String label, double fontSize) {
    return Expanded(
      flex: _columnFlex[index],
      child: Center(
        child: Text(
          label,
          style: TextStyle(
            fontSize: fontSize,
            fontWeight: FontWeight.w400,
            color: const Color(0xFF262626),
            height: 1.1,
          ),
        ),
      ),
    );
  }

  Widget _tableRow(LineItem item) {
    return SizedBox(
      height: _itemRowHeight,
      child: Row(
        children: [
          _valueCell(0, item.description, 42),
          _valueCell(1, item.unit == 0 ? '' : formatAmount(item.unit), 48),
          _valueCell(
            2,
            item.rate == 0
                ? ''
                : '${settings.currency}${formatAmount(item.rate)}',
            46,
          ),
          _valueCell(3, item.total == 0 ? '' : formatAmount(item.total), 48),
        ],
      ),
    );
  }

  Widget _valueCell(int index, String value, double fontSize) {
    return Expanded(
      flex: _columnFlex[index],
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12),
        child: Align(
          alignment: Alignment.centerLeft,
          child: Text(
            value,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: fontSize,
              fontWeight: FontWeight.w700,
              color: _ink,
              height: 1.1,
            ),
          ),
        ),
      ),
    );
  }

  // ---------------------------------------------------------------- footer

  Widget _footer() {
    return Padding(
      padding: const EdgeInsets.only(
        left: _pageMargin,
        right: _pageMargin,
        top: 10,
        bottom: 34,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Spans the Item + Unit columns.
          Expanded(
            flex: _columnFlex[0] + _columnFlex[1],
            child: Padding(
              // Pulls the block left so it sits under the Item column, the way
              // it does on the printed form.
              padding: const EdgeInsets.only(right: 96),
              child: Column(
                children: [
                  Text(
                    settings.sellerName,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 46,
                      fontWeight: FontWeight.w700,
                      color: _ink,
                      height: 1.2,
                    ),
                  ),
                  Text(
                    settings.sellerPhone,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 46,
                      fontWeight: FontWeight.w700,
                      color: _ink,
                      height: 1.2,
                    ),
                  ),
                ],
              ),
            ),
          ),
          // Sits under the Rate column.
          Expanded(
            flex: _columnFlex[2],
            child: const Center(
              child: Text(
                'TOTAL',
                style: TextStyle(
                  fontSize: 38,
                  fontWeight: FontWeight.w400,
                  color: Color(0xFF262626),
                  letterSpacing: 1,
                  height: 1.1,
                ),
              ),
            ),
          ),
          // Sits under the Total column.
          Expanded(
            flex: _columnFlex[3],
            child: Padding(
              padding: const EdgeInsets.only(left: 12),
              child: _shrinkToFit(
                '${settings.currency}${formatAmount(receipt.grandTotal)}',
                fontSize: 56,
                alignment: Alignment.centerLeft,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
