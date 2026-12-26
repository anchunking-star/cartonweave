# CartonWeave

[Download the offline kit](https://github.com/anchunking-star/cartonweave/releases/latest/download/CartonWeave-offline-en.zip) · [Alternate download](https://anchunking-star.github.io/cartonweave/CartonWeave-offline-en.zip) · [Practice guide](https://anchunking-star.github.io/cartonweave/#en)

Extract the ZIP and open `CartonWeave-en.html` in Chrome or Edge. It includes both practice workbooks. In a GitHub source archive the files are inside `docs/`.

**Update older copies to 1.0.2 or later.** This version checks recognized per-carton and line-total quantities against each other. It includes earlier fixes for separate measurement units, loading the same sheet twice and discrepancies between the carton count and IDs.

**Catch a wrong shipment even when every SKU total matches.** Compare a packing list with a purchase order or a carton plan in your browser. Files stay on your computer.

[Try the 192-unit example](https://cartonweave.anchunking.chatgpt.site/en?src=github#demo) · [Open the checker](https://cartonweave.anchunking.chatgpt.site/en?src=github) · [Download the offline edition](https://github.com/anchunking-star/cartonweave/releases/latest) · [中文介绍](README.zh-CN.md)

**No carton numbers on the receiving report?** [Compare dispatch and receipt quantities in Excel](https://cartonweave.anchunking.chatgpt.site/en/receiving?src=github) using just order ID, SKU and units. In the example, 24 units shipped and 24 arrived. One order is two short and the other has two extra. Try the example or download the blank workbook for up to 100 rows per sheet.

![Example report showing two overages and two shortages](docs/example-en.png)

## What the example reveals

Two orders contain 192 T-shirts and accessories. The warehouse packed 192. Even a pivot by SKU passes. For PO-814, two size S shirts are missing and two M shirts are extra. PO-927 has the opposite discrepancy. The checker shows each difference and the source rows. The demo uses fictional data.

| Order | SKU | Ordered | Packed | Variance |
| --- | --- | ---: | ---: | ---: |
| PO-814 | TEE-S | 48 | 46 | −2 |
| PO-814 | TEE-M | 48 | 50 | +2 |
| PO-927 | TEE-S | 22 | 24 | +2 |
| PO-927 | TEE-M | 26 | 24 | −2 |
| PO-927 | 00104 | 48 | 48 | 0 |

The 8 cartons include 6 mixed cartons. Counting the gross weight on every line gives 112 kg, while counting it once per box gives **62 kg**. The volume is 0.4176 m³.

[Try a second example](https://anchunking-star.github.io/cartonweave/CartonWeave-en.html#boxes) in which 10 units are in the wrong carton even though the unit count for every carton and SKU is correct. Version 1.0.2 also cross-checks recognized per-carton and line-total quantity columns.

[Download the buyer matrix exercise](docs/CartonWeave-buyer-matrix-en.xlsx). It puts C02 before C01 to match the fictional buyer’s column order. Change the five blue quantities on Packing to 50, 25, 0, 25 and 50. The formula summary should reach zero differences. The workbook covers this fixed example only. Remove zero-unit rows before importing the corrected data into the checker.

[Try the mixed-carton exercise](https://cartonweave.anchunking.chatgpt.site/en/mixed-cartons?src=github) · [Download the workbook](docs/CartonWeave-mixed-case-en.xlsx). Leave out a 20-unit full case already recorded, then find four cells that disagree despite matching totals. This additional workbook is separate from the two exercises in the kit.

## Check a shipment

1. Open a [sample workbook](docs/CartonWeave-sample-en.xlsx) or use your own. The packing sheet needs carton, SKU and quantity. Add PO, carton gross and net weight in kg, and length, width and height in cm if available.
2. Select an XLSX, CSV or TSV, or paste a range from your spreadsheet with headers. Review field assignments. A workbook with sheets named Packing and Order can be loaded once.
3. Add the order sheet. Its minimum fields are SKU and ordered units. Match PO on both sides to prevent cross-order cancellation. Map carton IDs on the order side to check specific boxes. Without an order you get a packing summary.
4. Check discrepancies, inspect the carton matrix and export a static Excel snapshot. The worksheet names and header labels follow the selected language.

### Input rules

- One shipment at a time. One physical carton has one ID. Repeat that ID on separate SKU rows. Prefix IDs if different shipments number their cartons independently.
- `C001~C003` represents three cartons. Choose **Per carton** or **Split total**. Uneven splits need separate lines. Use literal mode for codes that look like ranges.
- Quantities are positive whole units. The tool does not convert dozens, cases or weights into pieces. Measurements describe each whole carton. A conflicting measurement prevents a clean report.
- IDs retain leading zeros and case. Format IDs as text before entering them in Excel. Remove subtotal rows and fill any merged labels. Totals cannot restore rounded IDs or detect unlisted cartons.
- Formula results come from the last saved calculation. Use recalculated values from a trusted file. The reader does not execute spreadsheet code, connect to marketplaces or modify the original.
- Limit per input: 10 MiB, 25,000 rows, 300 columns and 300,000 nonempty cells. Expanded data is capped at 50,000 lines combined and 20,000 cartons. The matrix is omitted over 290 boxes, 180,000 matrix positions or 40,000 packing lines. The expanded list is still available.
- Review the goods and the required buyer format before using any report. This is an independent checking tool. It makes no submission to a carrier, customs office or seller account.

## Warehouse returns and relabeling

[Try the exercise](https://anchunking-star.github.io/cartonweave/warehouse-returns-en.html) · [Get the separate workbook](docs/CartonWeave-removals-en.xlsx)

The exercise page includes its own copy of the workbook. Select “Save offline page” in the [guide](https://anchunking-star.github.io/cartonweave/#returns-en) to keep both in one HTML file.

Two removal orders total 120 units. Only 108 shipped, and the warehouse received 108. Check cancellations and pending quantities first, then group by removal and FNSKU. On Intake, enter the six verified counts from row 15 into D4:D9. On Service bill, change cell D6 to the confirmed 84 labels. Both gap counts on Review should fall to zero. Keep original records and verify terms and dates in real work.

This is a fixed exercise with fictional records. It has no seller account connection or direct import of seller reports.

## Print production example

[Card list check](https://anchunking-star.github.io/cartonweave/card-list-check/) applies the same idea to tabletop production. A fictional 24-card print list has exactly the right number of each back. Two front-to-back assignments are reversed and one French entry points to an older English file. Compare two tab-separated lists locally or download the differences. The check reads labels, revisions and copy counts only. Review the actual artwork and print proofs separately.

## WPS Spreadsheets

We tested the sample in WPS Spreadsheets 12.1.0.30321 on Windows. After saving the 192-unit workbook as `.xlsx`, we checked it offline in Chrome and Edge and opened the exported reports in WPS. The original report had four discrepancies. After the [sample corrections](https://anchunking-star.github.io/cartonweave/#wps-en) it had none. Both retained `00104` and showed 62 kg gross. The 150-unit and 44-unit exercise workbooks also recalculated in WPS. These checks cover the examples on this build only.

## Offline use and privacy

Download one HTML file from [Releases](https://github.com/anchunking-star/cartonweave/releases/latest). Open it in a recent Chrome or Edge browser. Examples and spreadsheet support are included. No installation, account, network access or CDN is required. After download, you can disconnect before opening it. The browser does not persist your shipment in local storage.

The [hosted version](https://cartonweave.anchunking.chatgpt.site/en?src=github) also offers optional estimates for adapting an Excel layout. The free checker has no paid unlocks. Only preset selections go into a request. No original workbook or contact details are requested.

For feedback, [open an issue](https://github.com/anchunking-star/cartonweave/issues/new/choose) using a small fictional example. Issues are public. Do not post real shipments, customer names, credentials or private request codes.

## Build and tests

The source here builds the standalone edition. Node 20+ can rebuild both language files with `node build.mjs`. No runtime packages are needed. Use Node 22.15+ for the tests. Optional Python 3.9+ commands `python bundle.py` and `python bundle.py --check` build and verify the two offline kits.

```sh
node --test tests/matching.test.cjs tests/writer.test.cjs
node --test tests/reader.test.cjs
node --test tests/card-list.test.mjs
node src/returns-page.mjs
```

Reader tests require Playwright available to Node and a local Chrome browser. Set `CW_BROWSER=msedge` for Edge. Set `CWWRITER_STRESS=1` to include the one-million-cell export test.

The application, documentation and tests were developed with OpenAI Codex. The example is synthetic. Test results do not measure customer adoption.
