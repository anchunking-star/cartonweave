// Synthetic shipment. No customer identifiers or real orders.
const CWDemo = (() => {
  const packed = [
    ["PO-814", "C001~C003", "TEE-S", 12, 8.4, 7.8, 50, 40, 30],
    ["PO-814", "C001~C003", "TEE-M", 12, 8.4, 7.8, 50, 40, 30],
    ["PO-814", "C004", "TEE-S", 10, 8.4, 7.8, 50, 40, 30],
    ["PO-814", "C004", "TEE-M", 14, 8.4, 7.8, 50, 40, 30],
    ["PO-927", "C005~C006", "TEE-S", 12, 8.2, 7.6, 50, 40, 30],
    ["PO-927", "C005~C006", "TEE-M", 12, 8.2, 7.6, 50, 40, 30],
    ["PO-927", "C007~C008", "00104", 24, 6, 5.5, 40, 30, 24],
  ];
  const order = [
    ["PO-814", "TEE-S", 48],
    ["PO-814", "TEE-M", 48],
    ["PO-927", "TEE-S", 22],
    ["PO-927", "TEE-M", 26],
    ["PO-927", "00104", 48],
  ];
  function sample(lang = 'en', balanced = false) {
    const zh = lang === 'zh';
    const packHead = zh
      ? ['采购单号','箱号','SKU','每箱件数','单箱毛重(kg)','单箱净重(kg)','长(cm)','宽(cm)','高(cm)']
      : ['PO','Carton','SKU','Units per carton','Gross kg','Net kg','Length cm','Width cm','Height cm'];
    const expected = zh ? ['采购单号','SKU','应发数量'] : ['PO','SKU','Ordered units'];
    const items = packed.map(row => row.slice());
    if (balanced) {
      items[2][3] = items[3][3] = 12;
      items[4][3] = 11;
      items[5][3] = 13;
    }
    return { pack: [packHead, ...items], order: [expected, ...order.map(row => row.slice())] };
  }
  function boxSample(lang='en',balanced=false){
    const header=lang==='zh'?['箱号','商品SKU','数量']:['Carton','SKU','Quantity'];
    const plan=[['C01','CAP-01',50],['C01','BAG-02',25],['C02','BAG-02',25],['C02','TAG-03',50]];
    const wrong=[['C01','CAP-01',45],['C01','BAG-02',30],['C02','CAP-01',5],['C02','BAG-02',20],['C02','TAG-03',50]];
    const planned=lang==='zh'?['箱号','商品SKU','应发数量']:['Carton','SKU','Ordered units'];
    return {pack:[header,...(balanced?plan:wrong).map(r=>r.slice())],order:[planned,...plan]};
  }
  return { sample, boxSample };
})();
