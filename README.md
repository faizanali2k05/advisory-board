# NXT Receipts

Android app (Flutter) for writing up an NXT Coatings receipt and sending it
straight to WhatsApp, or saving it to the phone.

## What it does

1. **Enter details** — customer name, address, phone, date, and one or more
   item rows (`Item`, `Unit`, `Rate`). The line total and the grand total are
   worked out for you.
2. **Preview** — the receipt is drawn exactly like the printed form: logo top
   right, customer blanks on the left, `Date` on the right, the product heading
   underneath, the four-column table, and the seller name plus `TOTAL` at the
   bottom. Pinch to zoom.
3. **Share** — opens the Android share sheet with the receipt attached as a PNG,
   so WhatsApp, Messenger, email, Bluetooth and anything else are one tap away.
4. **Download** — saves the PNG into the phone's gallery, in an album called
   *NXT Receipts*.
5. **PDF** — the menu in the top right shares the receipt as a PDF or writes it
   to the Downloads folder.

## Settings

The gear icon holds everything that repeats on every receipt:

- the **logo** (pick any image from the phone, or keep the bundled one),
- the **product heading** under the date,
- the **seller name and phone** printed at the bottom left,
- the **currency prefix** (`Rs.` by default).

These are saved on the device, so they only have to be typed once.

## Running it

```bash
flutter pub get
flutter run                 # with a phone plugged in or an emulator running
```

## Building the APK

```bash
flutter build apk --release
```

The APK lands in `build/app/outputs/flutter-apk/app-release.apk` (~53 MB
because it carries every CPU architecture). For a smaller file, build

```bash
flutter build apk --release --split-per-abi
```

and install the `app-arm64-v8a-release.apk`, which fits nearly every phone sold
today. Copy it to the phone and install.

For the Play Store use `flutter build appbundle` instead, and set up a real
signing key first — the release build currently uses the debug key (see
`android/app/build.gradle.kts`).

## Replacing the logo and the app icon

`assets/images/logo.png` is a recreation of the NXT Coatings mark. To use the
official artwork:

1. Drop the real file in as `assets/images/logo.png` (transparent PNG works
   best), and put a square version at `assets/icon/icon.png` plus
   `assets/icon/icon_foreground.png` (the foreground wants ~20% padding).
2. Regenerate the launcher icon:

   ```bash
   dart run flutter_launcher_icons
   ```

The in-app logo can also be swapped at any time from Settings, without
rebuilding.

## Checking the receipt layout

```bash
flutter test test/render_preview.dart
```

renders the receipt to `build/receipt_preview.png` so the layout can be compared
against the printed form without a device.

## Layout

```
lib/
  models/receipt.dart              receipt + line items, totals, file naming
  services/settings_store.dart     saved business details and logo
  services/receipt_exporter.dart   PNG capture, gallery, share sheet, PDF
  widgets/receipt_document.dart    the receipt itself, drawn on a 1000pt canvas
  screens/editor_screen.dart       data entry
  screens/preview_screen.dart      preview + share / download
  screens/settings_screen.dart     business details
```
