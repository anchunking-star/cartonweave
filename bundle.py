"""Create or verify the public offline packs from the reviewed files in docs."""
import hashlib
from io import BytesIO
from pathlib import Path
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

DOCS = Path(__file__).resolve().parent / 'docs'
VERSION = '1.0.3'
GUIDE = {
    'zh': """CartonWeave 1.0.3   |   混装箱核对
=================================

先解压全部文件，再用新版 Chrome 或 Edge 打开 CartonWeave-zh.html。
可以先断开网络。无需安装、注册、启用宏或上传文件。表格留在本机。
若公司的电脑限制打开本地网页，请遵守公司规定。

练习一   采购单与货号
--------------------
将 CartonWeave-sample-zh.xlsx 拖入工具。确认装箱明细的列名，
再选“使用同文件的订单表”。确认订单列名，按每箱件数核对。
预期 8 箱、192 件、6 个混装箱、4 处差异。毛重按箱计一次是 62 千克。
选“导出全部差异”得到一张含原表行号的清单，交给仓库复查。
要保留核对摘要和装箱矩阵，请下载完整报告。网页筛选不影响这两种导出。
修改装箱明细，保留订单原样。C004 两种尺码各 12 件，C005~C006
每箱 TEE-S 为 11 件、TEE-M 为 13 件。另存一份再核对，应无差异。

练习二   数量对了，箱号也对吗
--------------------------
用 Excel 打开 CartonWeave-buyer-matrix-zh.xlsx。查看第一张表。
每箱 75 件，每款 50 件，仍有 10 件装错箱。买家要求 C02 排在 C01 前面。
在第二张表将 C2 到 C6 依次改成 50、25、0、25、50，重算后差异应为零。
该公式样表仅覆盖此例。导入原版时使用第二张和第三张表，双方匹配箱号。
导入修改版前，请另存为副本，并在导入用明细中移除数量为零的行。

使用自己的数据
--------------
每票独立核对，真实箱号不重复用于其他箱子。件数用正整数，重量用千克，
长宽高用厘米。货号和箱号预先设为文本，以保留前导零。检查工作表、
字段、合计和公式缓存，勿将汇总行重复导入。每箱件数和整行合计要分清。
数据匹配不能证明实物无误。发货前人工复核原始单据、实际货品和规定模板。

版本与反馈  https://github.com/anchunking-star/cartonweave
使用虚构数字描述问题。不要公开真实表格、交易、客户或联系方式。
""",
    'en': """CartonWeave 1.0.3   |   Mixed-carton packing list checker
=========================================================

Extract all files. Open CartonWeave-en.html in a recent Chrome or Edge.
You can disconnect first. No installation, account, macros or upload.
Follow your workplace's policy on local web files.

1   Check orders and SKUs
-------------------------
Load CartonWeave-sample-en.xlsx. Review Packing, then select "Use order
tab from this workbook". Confirm both sets of columns. Use Per carton.
Expect 8 cartons, 6 mixed, 192 units, 4 differences and 62 kg gross.
Choose "Export all differences" for the four rows and source references.
Get the full report to keep the totals and carton matrix as well.
Filters on the page do not change either download.
Edit Packing only. In C004 enter 12 for each size. For C005~C006 enter
11 TEE-S and 13 TEE-M per carton. Save a new copy. Check it again.
You should see zero differences.

2   Right totals, wrong boxes
-----------------------------
Open CartonWeave-buyer-matrix-en.xlsx in Excel. Check the first sheet.
Each box holds 75 units and each SKU totals 50, but 10 units are in
the wrong box. The fictional buyer wants C02 before C01.
On the second sheet, change C2 through C6 to 50, 25, 0, 25 and 50.
Recalculate to see zero differences. The formulas cover this example only.
To check the original workbook in the app, use the second and third
sheets and map carton on both sides. To import corrected rows, make a
separate copy and omit zero-unit lines from the input data.

Check your own records
----------------------
Use one shipment at a time. Give each physical carton a unique ID.
Use positive whole pieces, kg and cm. Format identifiers as text to
preserve leading zeros. Verify sheets, labels, totals, saved calculations
and whether each row counts units per carton or across all listed cartons.
Remove subtotal rows. A match cannot verify physical stock. Before
shipping, review source documents, actual goods and buyer requirements.

Updates and feedback  https://github.com/anchunking-star/cartonweave
Use fictional examples. Never post real orders, contacts or customer data.
"""
}


def pack(lang, check=False):
    html = f'CartonWeave-{lang}.html'
    files = {f'README-{lang}.txt': GUIDE[lang].replace('\n', '\r\n').encode('utf-8-sig')}
    for name in [html, f'CartonWeave-sample-{lang}.xlsx', f'CartonWeave-buyer-matrix-{lang}.xlsx']:
        files[name] = (DOCS / name).read_bytes()
    if b"connect-src 'none'" not in files[html] or VERSION.encode() not in files[html]:
        raise ValueError('Expected the current offline edition')
    dest = DOCS / f'CartonWeave-offline-{lang}.zip'
    if not check:
        out = BytesIO()
        with ZipFile(out, 'w') as z:
            for name, data in files.items():
                entry = ZipInfo(name, (2026, 12, 27, 0, 0, 0))
                entry.create_system = 0
                entry.external_attr = 32
                z.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
        dest.write_bytes(out.getvalue())
    with ZipFile(dest) as z:
        if z.testzip() or z.namelist() != list(files) or any(z.read(k) != v for k, v in files.items()):
            raise ValueError('Bundle contents differ from the reviewed files')
    print(dest.name, dest.stat().st_size, hashlib.sha256(dest.read_bytes()).hexdigest())


if __name__ == '__main__':
    if sys.argv[1:] not in ([], ['--check']):
        raise SystemExit('Usage: python bundle.py [--check]')
    for language in GUIDE:
        pack(language, '--check' in sys.argv)
