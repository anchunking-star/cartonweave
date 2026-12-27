# CartonWeave 装箱单核对

把装箱单和采购单放在一起，查少装、多装和放错箱的货号。**核对和导出免费，文件留在本机。**

[用我的表核对](https://cartonweave.anchunking.chatgpt.site/zh?src=github) · [看一份差异报告](https://cartonweave.anchunking.chatgpt.site/zh?src=github#demo) · [下载离线包](https://anchunking-star.github.io/cartonweave/CartonWeave-offline-zh.zip) · [下载 Excel 样表](https://anchunking-star.github.io/cartonweave/CartonWeave-sample-zh.xlsx) · [English](README.md)

**交给仓库复查**时，选“导出全部差异”。这份 Excel 只列数量不同的行，附装箱明细和订单表的行号。需要逐箱汇总或装箱矩阵时，选“完整报告 Excel”。网页上的筛选不影响这两种导出。

离线包里有两份 Excel 样表和中文说明。解压后用 Chrome 或 Edge 打开 `CartonWeave-zh.html`。也可到[下载页](https://anchunking-star.github.io/cartonweave/)或 [GitHub 发行页](https://github.com/anchunking-star/cartonweave/releases/latest)取文件。旧版用户请更新到 1.0.3，包含每箱件数与行总数互查等修正。

**发了 24 件，也收了 24 件，哪一单少了两件？** 看[24 秒英文演示](https://anchunking-star.github.io/cartonweave/cuts/?cut=receiving)，或[下载免费核对表](https://cartonweave.anchunking.chatgpt.site/zh/receiving?src=github)自己试一遍。只填订单号、货号和件数，不用箱号。每张明细最多 100 行。

**同一单发了两次，7 件加 5 件，公式为什么只查到 7 件？** 用[这个 SUMIFS 例子](https://cartonweave.anchunking.chatgpt.site/zh/receiving?src=github#formula)把两笔加起来。

[整箱已报的 44 件尾箱练习](https://cartonweave.anchunking.chatgpt.site/zh/mixed-cartons?src=github) · [只下载 Excel](docs/CartonWeave-mixed-case-zh.xlsx)。把首张表 D9 的 21 改为 1，多算的 20 件应归零。实际交仓请使用当次模板。这份练习和两份随包样表分开提供。

## 装了 192 件，为什么要复查 4 行？

两张采购单各要 96 件，实际也各装了 96 件。第一张单少了 2 件 S 码，多了 2 件 M 码，第二张单刚好相反。按采购单和货号一起核对就能看到这 4 处差异。以下是虚构样例。

![装箱核对示例报告](docs/example-zh.png)

[再看两箱货](https://anchunking-star.github.io/cartonweave/CartonWeave-zh.html#boxes)。每箱 75 件，每种货号 50 件，整票 150 件。按箱号和货号一起核对，就能找出装错的 10 件。

[下载买家顺序的公式样张](docs/CartonWeave-buyer-matrix-zh.xlsx)。此例要求把 C02 排在 C01 之前。在装箱明细里把 5 个蓝色件数依次改成 50、25、0、25、50，第一张表的差异应归零。样张只覆盖示例货号和箱号。将改好的数据导入核对工具前，去掉零件数行。

## 怎样用

1. 打开工具。想先试一下，可以直接选“看 4 处差异”或下载 Excel 样表。
2. 在装箱明细里放入 XLSX、CSV 或 TSV，也可以从 Excel 或 WPS 复制带表头的数据。至少提供箱号、SKU 和数量。核对系统识别的列名，可手动调整。
3. 在订单表放入 SKU 和应发数量。两边都有采购单号时会分单核对。有逐箱计划就再选箱号列。只选装箱表时，工具汇总件数、重量和体积，并检查明细。
4. 连号箱要确认数量指每箱还是整行。选好后点“开始核对”。除导出 Excel，还可打印当前表或复制装箱矩阵中的数量。

## 看懂样表

示例使用虚构数据。8 箱里有 6 个混装箱，同一箱有不同商品时，表里分行写相同的整箱毛重。对展开后的每一行都累加，会得到 112 千克，按箱号只计一次才是 **62 千克**，总体积 0.4176 立方米。

| 采购单 | SKU | 应发 | 实装 | 差额 |
| --- | --- | ---: | ---: | ---: |
| PO-814 | TEE-S | 48 | 46 | −2 |
| PO-814 | TEE-M | 48 | 50 | +2 |
| PO-927 | TEE-S | 22 | 24 | +2 |
| PO-927 | TEE-M | 26 | 24 | −2 |
| PO-927 | 00104 | 48 | 48 | 0 |

## 注意事项

- 一次处理一票货，每个实物箱对应一个箱号。混装时重复箱号，分行写各 SKU。不同批次复用箱号时，请先加前缀。
- `C001~C003` 表示 3 箱。数量按件填写，连号箱装量不一致时逐箱列出。实际箱号中有连字符时，可选原样读取。
- 毛重、净重按整箱千克填写，长宽高按厘米填写。可在同箱首行填写，或每行重复。填入相互冲突的数值时会报错。已换算为整行总重的数据请先转换。
- 编码按文本区分大小写和前导零。请先补齐合并单元格、去掉合计行。已在 Excel 里丢失的前导零或精度无法还原。公式只读已保存的结果，不执行宏。请对可信工作簿重算保存或复制为值。
- 每份输入最多 10 MiB、25,000 行、300 列和 30 万个非空格。展开后两表合计最多 50,000 行和 20,000 箱。矩阵超过 290 箱、18 万个交叉格或 4 万条装箱明细时会省略，可用装箱展开表。
- 结果用于辅助核对。请复核实物和客户模板，工具不会操作店铺、提交单证或改写原表。

## 退仓和换标作业费

[算自己的换标费差额](https://anchunking-star.github.io/cartonweave/warehouse-returns-zh.html#calculator) · [退仓核对示例](https://anchunking-star.github.io/cartonweave/warehouse-returns-zh.html) · [独立 Excel 工作簿](docs/CartonWeave-removals-zh.xlsx)

换标费差额等于账单件数减作业单件数，再乘每件美元单价。适用于同一时段、单一费率。数字只在当前页面计算。要保留网页和 Excel，可在[下载页](https://anchunking-star.github.io/cartonweave/#returns)选“保存单页离线版”。

两张移除单共申请 120 件，已发 108 件，海外仓也收到 108 件。先确认已取消和处理中的数量，再把移除单号与 FNSKU 一起核对。第三张表按第 15 行的复点结果填写 D4 至 D9，第四张表把确认换标数量 D6 改为 84。首页的两项差异行数应分别归零。实际须保留原始凭据并核对时间和计费方式。

Excel 样例只覆盖四组虚构记录，不连接平台。未验证卖家后台导出文件能直接导入。

## 卡牌印前的清单核对

[打开示例](https://anchunking-star.github.io/cartonweave/card-list-check/#zh)。虚构的 24 张卡里，每种卡背数量都对，仍有两个卡号互换了背面，法语版还混入了一份旧英文稿。将定稿和待印清单分别粘贴到浏览器，即可在本机按语言版本和卡号查出差异并导出。工具只检查文字标识、版次和印量。图稿内容、页序与实物还需另验。

## WPS 表格复核

本次用 Windows 版 WPS 表格 12.1.0.30321 做了复测。将[192 件样表](docs/CartonWeave-sample-zh.xlsx)另存为 `.xlsx`，分别在 Chrome 和 Edge 离线核对，再用 WPS 打开导出的报告。修改前有 4 处差异，按[练习页](https://anchunking-star.github.io/cartonweave/#wps)中的步骤修改后为 0。两份报告中 `00104` 都保留前导零，毛重均为 62 千克。另两份 150 件和 44 件的公式练习也能重算。其他版本及自定义文件未涵盖。

## 反馈与模板适配

如果每次交货都要按同一份客户表调列名、改顺序，可以先用虚构数据试排。[查看定制范围和参考价](https://cartonweave.anchunking.chatgpt.site/zh?src=github&job=columns#quote)。只需选表格格式和规模等选项，无需上传原表或填写联系方式。

[反馈问题](https://github.com/anchunking-star/cartonweave/issues/new/choose)时请用模拟数据。GitHub 内容公开，请勿上传真实订单、姓名、联系方式、账号凭据或匿名询价的查询码。

程序、文档与测试使用 OpenAI Codex 辅助开发。离线版构建和测试说明见 [English](README.md#build-and-tests)。
