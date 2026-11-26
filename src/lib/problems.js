// Проблемы: что разобрать и устранить.
// types — подтипы обращений из журнала ОККС; ms — пункты отчёта ТП (ключ, %); msSt — АЗС из комментариев ТП;
// nfc — какие метки и причины ловят проблему; tool — чем мерить, если не отзывами гостей
export const PROBLEMS = [
  { k: 'rude', sev: 'high', types: ['rude', 'language'], ms: [['caHello', 68.75], ['opHello', 71.57], ['politeness', 77.13]], msSt: ['T-052', 'B-470', 'Z-015', 'F-130'], nfc: [['kassa', 'rude'], ['fuel', 'rude']] },
  { k: 'operator', sev: 'high', types: ['staff', 'downtime'], ms: [['opIndex', 52.47], ['op20s', 89.00], ['opPump', 64.36], ['opBye', 51.61]], msSt: ['T-310', 'T-056', 'B-439', 'Z-004', 'E-312'], nfc: [['fuel', 'nooperator'], ['fuel', 'nopump'], ['kassa', 'wait']] },
  { k: 'wc', sev: 'high', types: ['wcClosed', 'wcPaid', 'wcDirty', 'wcSupplies', 'wcOther'], ms: [['wcIndex', 83.24], ['wcWalls', 73.86], ['wcSmell', 77.12], ['wcWhy', 45.71], ['wcRefund', 28.57]], msSt: ['F-116', 'M-447', 'M-106', 'B-439', 'Z-313'], nfc: [['wc', 'closed'], ['wc', 'paidwhy'], ['wc', 'dirty'], ['wc', 'paper']] },
  { k: 'accuracy', sev: 'high', types: ['accuracy', 'pistols', 'tech'], ms: [['pumpsClean', 92.50]], msSt: [], nfc: [['fuel', 'underfill']] },
  { k: 'payment', sev: 'mid', types: ['payment', 'miscount', 'receipt', 'connection'], ms: [['caPay', 92.14]], msSt: [], nfc: [['kassa', 'check']] },
  { k: 'prices', sev: 'mid', types: ['prices', 'expired'], ms: [['pricesIn', 93.13], ['pricesOut', 94.38], ['grill', 82.22]], msSt: ['Z-313', 'A-136', 'E-312', 'T-050', 'C-030'], nfc: [['kassa', 'check'], ['kassa', 'nogoods']] },
  { k: 'sales', sev: 'mid', types: ['promo'], ms: [['opWasher', 11.65], ['opGlass', 9.80], ['opFull', 20.79], ['caCross', 21.48], ['caPromo', 21.25], ['caVlife', 18.03]], msSt: [], nfc: [['fuel', 'helpful']], tool: 'pos' },
  { k: 'badge', sev: 'low', types: [], ms: [['opBadge', 50.00], ['caBadge', 66.88]], msSt: ['S-451', 'C-038', 'Z-003', 'H-208'], nfc: [], tool: 'check' },
  { k: 'fuel', sev: 'mid', types: ['fuel', 'limits'], ms: [], msSt: [], nfc: [], tool: 'lab' }
];
