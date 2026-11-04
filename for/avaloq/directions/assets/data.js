// Sample data shared by all three direction mockups.
// "Today" is Thursday 22 October 2026. Amounts are CHF unless a row says otherwise,
// and the account totals reconcile with the pending rows below.

window.BANK_DATA = {
  today: '2026-10-22',
  customer: { firstName: 'Lena', fullName: 'Lena Meier', initials: 'LM' },

  // The first `accountCount` accounts are shown; the demo menu switches between 3 and 6.
  accountCount: 3,
  accounts: [
    { id: 'private', name: 'Private account', kind: 'current', icon: 'account_balance_wallet', number: 'CH93 0076 2011 6238 5295 7',
      booked: 4412.90, available: 4342.65, currency: 'CHF' },
    { id: 'savings', name: 'Savings', kind: 'savings', icon: 'savings', number: 'CH56 0483 5012 3456 7800 9',
      balance: 18650.00, currency: 'CHF', note: 'Goal “Lisbon” 62% reached' },
    { id: 'card', name: 'Visa Classic •••• 7730', kind: 'credit', icon: 'credit_card',
      spent: 642.35, limit: 5000.00, currency: 'CHF', due: '5 Nov' },
    { id: 'joint', name: 'Household (joint)', kind: 'current', icon: 'group', number: 'CH41 0076 2011 8812 0034 1',
      booked: 3905.10, available: 3905.10, currency: 'CHF', note: 'Shared with Jonas Brunner' },
    { id: 'eur', name: 'Euro account', kind: 'current', icon: 'euro', number: 'CH12 0076 2011 6238 5296 1',
      booked: 1240.80, available: 1240.80, currency: 'EUR' },
    { id: 'p3a', name: 'Pillar 3a retirement', kind: 'savings', icon: 'beach_access', number: 'CH77 0483 5099 1234 5600 2',
      balance: 28400.00, currency: 'CHF', note: 'Paid in this year: CHF 5’400.00' },
  ],

  // Every feature a customer can pin. "usage" drives the default pins for a new customer
  // (Bitkom 2023: transfers 94%, standing orders 84%, card management 47%).
  features: [
    { id: 'send',      label: 'Send money',          icon: 'send',               hint: 'IBAN or TWINT' },
    { id: 'qrbill',    label: 'Pay a QR\u2011bill',        icon: 'qr_code_scanner',    hint: 'Scan or upload' },
    { id: 'standing',  label: 'Standing orders',      icon: 'event_repeat',       hint: '3 active' },
    { id: 'card',      label: 'Card settings',        icon: 'credit_card',        hint: 'Freeze, limits, PIN' },
    { id: 'move',      label: 'Move between accounts',icon: 'swap_horiz',         hint: 'Private ↔ Savings' },
    { id: 'statements',label: 'Statements',           icon: 'description',        hint: 'PDF and CSV' },
    { id: 'ebill',     label: 'eBill',                icon: 'receipt_long',       hint: '1 waiting' },
    { id: 'fx',        label: 'Exchange currency',    icon: 'currency_exchange',  hint: 'EUR, USD, GBP' },
    { id: 'goals',     label: 'Savings goals',        icon: 'savings',            hint: '2 goals' },
    { id: 'help',      label: 'Contact and help',     icon: 'support_agent',      hint: 'Chat or call' },
  ],

  // Defaults for a new customer (Bitkom 2023: transfers, standing orders, card management;
  // checking the balance is already covered by the dashboard).
  defaultPins: ['send', 'standing', 'card'],
  // The sample customer's own choice: she swapped Standing orders for Pay a QR-bill.
  pinned: ['qrbill', 'send', 'card'],
  // Most recent first. Pinned ids are filtered out before the list is cut to four.
  recent: [
    { id: 'send',       at: 'Today, 08:12' },
    { id: 'move',       at: 'Yesterday' },
    { id: 'statements', at: 'Mon 19 Oct' },
    { id: 'qrbill',     at: 'Mon 19 Oct' },
    { id: 'fx',         at: 'Fri 16 Oct' },
    { id: 'standing',   at: 'Thu 15 Oct' },
  ],

  // Reverse-chronological. status: pending | booked | declined.
  transactions: [
    { id: 't1', account: 'private', date: '2026-10-22', time: '12:41', merchant: 'Migros Zürich HB', raw: 'MIGROS M ZUERICH HB 8001',
      category: 'Groceries', icon: 'shopping_basket', amount: -38.65, status: 'pending', method: 'Debit Mastercard •••• 4821' },
    { id: 't2', account: 'private', date: '2026-10-22', time: '08:12', merchant: 'Marta Keller', raw: 'TWINT P2P +41 79 *** ** 18',
      category: 'Sent', icon: 'person', amount: -45.00, status: 'booked', method: 'TWINT', note: 'Dinner at Hiltl' },
    { id: 't3', account: 'private', date: '2026-10-22', time: '07:55', merchant: 'SBB CFF FFS', raw: 'SBB EASYRIDE 3000 BERN',
      category: 'Transport', icon: 'train', amount: -12.40, status: 'pending', method: 'Debit Mastercard •••• 4821' },
    { id: 't4', account: 'private', date: '2026-10-21', time: '18:20', merchant: 'Shell Hardbrücke', raw: 'SHELL 1247 ZUERICH',
      category: 'Fuel', icon: 'local_gas_station', amount: -72.40, status: 'booked', method: 'Debit Mastercard •••• 4821',
      edge: 'Held CHF 150.00 at the pump, CHF 72.40 charged. The difference was released on 21 Oct.' },
    { id: 't5', account: 'private', date: '2026-10-21', time: '10:03', merchant: 'Galaxus', raw: 'DIGITEC GALAXUS AG REFUND',
      category: 'Refund', icon: 'undo', amount: 129.00, status: 'booked', method: 'Debit Mastercard •••• 4821',
      edge: 'Refund for your purchase on 14 Oct (CHF 129.00). It is not netted against the original charge.' },
    { id: 't6', account: 'private', date: '2026-10-21', time: '09:30', merchant: 'Zalando', raw: 'ZALANDO SE BERLIN',
      category: 'Shopping', icon: 'checkroom', amount: -89.90, status: 'declined', method: 'Debit Mastercard •••• 4821',
      edge: 'Declined: the 3-D Secure check was not confirmed in time. You were not charged.' },
    { id: 't7', account: 'private', date: '2026-10-20', time: '19:45', merchant: 'Café Henrici', raw: 'CAFE HENRICI ZUERICH',
      category: 'Eating out', icon: 'local_cafe', amount: -19.20, status: 'pending', method: 'Debit Mastercard •••• 4821' },
    { id: 't8', account: 'private', date: '2026-10-19', time: '06:00', merchant: 'Wohnbaugenossenschaft Zürich', raw: 'DAUERAUFTRAG MIETE',
      category: 'Rent', icon: 'home', amount: -1850.00, status: 'booked', method: 'Standing order' },
    { id: 't9', account: 'private', date: '2026-10-19', time: '15:12', merchant: 'Pingo Doce Lisboa', raw: 'PINGO DOCE LISBOA PT',
      category: 'Groceries', icon: 'shopping_basket', amount: -17.42, status: 'booked', method: 'Debit Mastercard •••• 4821',
      foreign: { amount: -18.40, currency: 'EUR', rate: 0.9468, fee: 0.00 } },
    { id: 't10', account: 'private', date: '2026-10-16', time: '12:00', merchant: 'Swisscom', raw: 'EBILL SWISSCOM (SCHWEIZ) AG',
      category: 'Phone and internet', icon: 'wifi', amount: -64.90, status: 'booked', method: 'eBill' },
    { id: 't11', account: 'private', date: '2026-10-16', time: '09:14', merchant: 'Jonas Brunner', raw: 'TWINT P2P +41 76 *** ** 02',
      category: 'Received', icon: 'person', amount: 20.00, status: 'booked', method: 'TWINT', note: 'Concert tickets' },
    { id: 's1', account: 'savings', date: '2026-10-19', time: '06:00', merchant: 'From Private account', raw: 'DAUERAUFTRAG SPAREN',
      category: 'Transfer in', icon: 'swap_horiz', amount: 200.00, status: 'booked', method: 'Standing order' },
    { id: 'c1', account: 'card', date: '2026-10-20', time: '21:14', merchant: 'Kino Arthouse Le Paris', raw: 'ARTHOUSE KINOS ZUERICH',
      category: 'Leisure', icon: 'theaters', amount: -38.00, status: 'pending', method: 'Visa •••• 7730' },
    { id: 'j1', account: 'joint', date: '2026-10-21', time: '17:52', merchant: 'Migros Höngg', raw: 'MIGROS M ZUERICH HOENGG',
      category: 'Groceries', icon: 'shopping_basket', amount: -86.40, status: 'booked', method: 'Debit Mastercard •••• 1190' },
    { id: 'j2', account: 'joint', date: '2026-10-19', time: '08:00', merchant: 'ewz', raw: 'EBILL EWZ ELEKTRIZITAETSWERK',
      category: 'Energy', icon: 'bolt', amount: -112.35, status: 'booked', method: 'eBill' },
  ],
};
// Reconciliation: pending debit-card payments 38.65 + 12.40 + 19.20 = 70.25 = booked 4412.90 − available 4342.65.
