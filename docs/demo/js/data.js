/* The invented household. Everything here is made up.
 *
 * There is no data file to load: the transactions are generated in the browser
 * from the lists below and a fixed random seed, so every visitor sees the same
 * family. Nothing in this folder connects to a budget app, a planning app or
 * any other service.
 */
(function (root) {
  'use strict';

  const AS_OF = '2026-11-30';
  const START_YEAR = 2021;
  const NEW_BUDGET_FROM = '2024-01'; // the family started a fresh budget here
  const OLD_BUDGET = 'Family Budget (old)';
  const NEW_BUDGET = 'Family Budget';

  /* Each line: what it's called in the current budget and in the old one,
   * its yearly cost today, how it is paid, and who is paid.
   * pay: 'monthly' (one bill), 'often' (n purchases a month), 'months'
   * (only in the listed months), 'lumpy' (some months, uneven amounts). */
  const LINES = [
    { now: ['Home', 'Mortgage'], old: ['Monthly Bills', 'House Payment'], yearly: 12636, pay: 'monthly', day: 1, flat: true, payees: ['Example Home Loans'] },
    { now: ['Home', 'Property Tax'], old: ['House', 'Property Taxes'], yearly: 2900, pay: 'months', months: [2, 7], day: 10, payees: ['Example County Treasurer'] },
    { now: ['Home', 'Homeowners Insurance'], old: ['House', 'Home Insurance'], yearly: 1680, pay: 'monthly', day: 5, payees: ['Sample Mutual Insurance'] },
    { now: ['Home', 'Home Repairs'], old: ['House', 'Fix-It Fund'], yearly: 1100, pay: 'lumpy', chance: 0.55, payees: ['Example Hardware', 'Sample Plumbing', 'Example Garden Center'] },
    { now: ['Bills', 'Electric'], old: ['Monthly Bills', 'Power Bill'], yearly: 1500, pay: 'monthly', day: 12, season: 'summer', payees: ['Example Electric Co-op'] },
    { now: ['Bills', 'Natural Gas'], old: ['Monthly Bills', 'Gas Bill'], yearly: 780, pay: 'monthly', day: 14, season: 'winter', payees: ['Sample Gas Service'] },
    { now: ['Bills', 'Water & Sewer'], old: ['Monthly Bills', 'Water Bill'], yearly: 744, pay: 'monthly', day: 18, wobble: 0.08, payees: ['Example City Water'] },
    { now: ['Bills', 'Internet'], old: ['Monthly Bills', 'Internet'], yearly: 780, pay: 'monthly', day: 20, payees: ['Sample Broadband'] },
    { now: ['Bills', 'Cell Phones'], old: ['Monthly Bills', 'Phones'], yearly: 1320, pay: 'monthly', day: 22, payees: ['Example Mobile'] },
    { now: ['Everyday', 'Groceries'], old: ['Food', 'Supermarket'], yearly: 10560, pay: 'often', n: 7, payees: ['Example Grocer', 'Sample Discount Market', 'Example Warehouse Club'] },
    { now: ['Everyday', 'Eating Out'], old: ['Food', 'Restaurants'], yearly: 2520, pay: 'often', n: 6, payees: ['Sample Pizza', 'Example Tacos', 'Corner Diner (sample)', 'Example Coffee'] },
    { now: ['Everyday', 'School Lunches'], old: ['Food', 'Kids Lunch Money'], yearly: 660, pay: 'months', months: [1, 2, 3, 4, 5, 9, 10, 11, 12], day: 3, payees: ['Example Schools Lunch Account'] },
    { now: ['Everyday', 'Clothes'], old: ['Family', 'Clothing'], yearly: 1080, pay: 'often', n: 1, wobble: 0.5, payees: ['Example Outlet', 'Sample Thrift Shop'] },
    { now: ['Everyday', 'Haircuts'], old: ['Family', 'Hair'], yearly: 540, pay: 'monthly', day: 16, wobble: 0.3, payees: ['Sample Barber & Salon'] },
    { now: ['Everyday', 'Fun Money'], old: ['Other', 'Spending Money'], yearly: 840, pay: 'often', n: 2, wobble: 0.4, payees: ['Example Cinema', 'Sample Books & Games', 'Example Bowling'] },
    { now: ['Cars', 'Gas'], old: ['Auto', 'Fuel'], yearly: 2760, pay: 'often', n: 5, payees: ['Example Fuel', 'Sample Gas Stop'] },
    { now: ['Cars', 'Car Insurance'], old: ['Auto', 'Insurance'], yearly: 1776, pay: 'monthly', day: 8, payees: ['Sample Mutual Insurance'] },
    { now: ['Cars', 'Car Repairs'], old: ['Auto', 'Maintenance'], yearly: 900, pay: 'lumpy', chance: 0.4, payees: ['Example Auto Repair', 'Sample Tire Shop'] },
    { now: ['Cars', 'Registration'], old: ['Auto', 'Tags'], yearly: 190, pay: 'months', months: [6], day: 9, payees: ['Example State Motor Vehicles'] },
    { now: ['Cars', 'Car Payment'], old: ['Auto', 'Car Loan'], yearly: 3180, pay: 'monthly', day: 15, flat: true, payees: ['Example Credit Union'] },
    { now: ['Kids', 'After-School Care'], old: ['Family', 'After-School Program'], yearly: 1800, pay: 'months', months: [1, 2, 3, 4, 5, 9, 10, 11, 12], day: 4, payees: ['Sample After-School Club'] },
    { now: ['Kids', 'Activities'], old: ['Family', 'Sports & Clubs'], yearly: 1020, pay: 'lumpy', chance: 0.7, payees: ['Example Youth Soccer', 'Sample Swim Lessons'] },
    { now: ['Kids', 'School Supplies'], old: ['Family', 'School Stuff'], yearly: 260, pay: 'months', months: [1, 8], day: 12, payees: ['Example Office Supply'] },
    { now: ['Health', 'Doctor & Dentist'], old: ['Medical', 'Copays'], yearly: 840, pay: 'lumpy', chance: 0.7, payees: ['Example Family Practice', 'Sample Dental'] },
    { now: ['Health', 'Prescriptions'], old: ['Medical', 'Pharmacy'], yearly: 264, pay: 'monthly', day: 19, wobble: 0.3, payees: ['Example Pharmacy'] },
    { now: ['Fun', 'Streaming'], old: ['Other', 'Subscriptions'], yearly: 456, pay: 'monthly', day: 6, payees: ['Sample Streaming'] },
    { now: ['Fun', 'Vacation'], old: ['Other', 'Trips'], yearly: 1500, pay: 'months', months: [6, 7, 7, 7], day: 17, wobble: 0.35, payees: ['Example Lake Cabins', 'Example Fuel', 'Sample Diner'] },
    { now: ['Fun', 'Gifts'], old: ['Other', 'Birthdays & Holidays'], yearly: 900, pay: 'months', months: [2, 5, 6, 9, 11, 12, 12, 12, 12], day: 11, wobble: 0.3, payees: ['Example Toys', 'Sample Department Store'] },
    { now: ['Fun', 'Pets'], old: ['Family', 'Pet'], yearly: 744, pay: 'often', n: 1, wobble: 0.35, payees: ['Example Pet Supply', 'Sample Vet Clinic'] },
    { now: ['Giving', 'Donations'], old: ['Other', 'Charity'], yearly: 600, pay: 'monthly', day: 7, payees: ['Example Food Bank'] },
    { now: ['Loans', 'Student Loan'], old: ['Debt', 'Student Loan'], yearly: 1740, pay: 'monthly', day: 21, flat: true, payees: ['Example Loan Servicing'] },
    { now: ['Savings', 'Rainy Day Fund'], old: ['Savings', 'Just in Case'], yearly: 1800, pay: 'monthly', day: 28, flat: true, payees: ['Transfer: Savings'] },
    { now: ['Savings', 'Roth IRA'], old: null, yearly: 600, pay: 'monthly', day: 28, flat: true, payees: ['Transfer: Roth IRA'] },
    { now: ['Craft Booth', 'Booth Supplies'], old: null, yearly: 780, pay: 'lumpy', chance: 0.6, payees: ['Sample Craft Wholesale', 'Example Market Booth Fee'] },
  ];

  /* Large, unusual items. The reconciliation takes them out of the recurring
   * figures, and the history section shows averages with and without them. */
  const ONE_TIME = [
    { date: '2022-05-18', now: ['Home', 'Home Repairs'], amount: 2900, payee: 'Sample Roofing', memo: 'Storm damage repair', kind: 'capital' },
    { date: '2024-09-12', now: ['Cars', 'Car Repairs'], amount: 1700, payee: 'Example Auto Repair', memo: 'Transmission work', kind: 'one-time' },
    { date: '2026-01-22', now: ['Home', 'Home Repairs'], amount: 3850, payee: 'Sample Heating & Air', memo: 'Furnace replacement', kind: 'capital' },
    { date: '2026-04-16', now: ['Health', 'Doctor & Dentist'], amount: 1050, payee: 'Example Urgent Care', memo: 'Broken wrist, share after insurance', kind: 'one-time' },
  ];

  const PAYROLL = [
    { raw: 'Medical Premium', context: 'deduction', yearly: 3720 },
    { raw: 'Dental Premium', context: 'deduction', yearly: 420 },
    { raw: 'Vision Premium', context: 'deduction', yearly: 120 },
    { raw: '401(k) Contribution', context: 'deduction', yearly: 2600 },
    { raw: 'Federal Income Tax', context: 'tax', yearly: 1200 },
    { raw: 'Social Security', context: 'tax', yearly: 4845 },
    { raw: 'Medicare', context: 'tax', yearly: 1133 },
    { raw: 'State Income Tax', context: 'tax', yearly: 2000 },
  ];
  const GROSS_PAY = [
    { who: 'Jordan', job: 'Warehouse shift supervisor', yearly: 52000 },
    { who: 'Casey', job: 'School classroom aide', yearly: 30400 },
  ];
  const grossPay = GROSS_PAY.reduce((sum, p) => sum + p.yearly, 0);
  const netPay = grossPay - PAYROLL.reduce((sum, p) => sum + p.yearly, 0);

  /* What the family's retirement plan assumes it spends each year. Some lines
   * cover a whole group, and some costs hang off the house as a percentage. */
  const PLAN = [
    { raw: 'Food', context: 'expense-event', yearly: 11400 },
    { raw: 'Utilities', context: 'expense-event', yearly: 5400 },
    { raw: 'Fuel', context: 'expense-event', yearly: 2700 },
    { raw: 'Car insurance', context: 'expense-event', yearly: 1500 },
    { raw: 'Car repairs', context: 'expense-event', yearly: 1200 },
    { raw: 'Vehicle registration', context: 'expense-event', yearly: 200 },
    { raw: 'After-school care', context: 'expense-event', yearly: 1800 },
    { raw: 'Kids activities', context: 'expense-event', yearly: 900 },
    { raw: 'School supplies', context: 'expense-event', yearly: 250 },
    { raw: 'Health insurance premiums', context: 'expense-event', yearly: 4260 },
    { raw: 'Medical out of pocket', context: 'expense-event', yearly: 1500 },
    { raw: 'Prescriptions', context: 'expense-event', yearly: 250 },
    { raw: 'Clothing', context: 'expense-event', yearly: 1000 },
    { raw: 'Personal care', context: 'expense-event', yearly: 500 },
    { raw: 'Entertainment', context: 'expense-event', yearly: 900 },
    { raw: 'Subscriptions', context: 'expense-event', yearly: 420 },
    { raw: 'Gifts', context: 'expense-event', yearly: 900 },
    { raw: 'Charitable giving', context: 'expense-event', yearly: 600 },
    { raw: 'Family vacation', context: 'expense-event', yearly: 2400 },
    { raw: 'Property tax', context: 'asset-derived', yearly: 2900 },
    { raw: 'Home insurance', context: 'asset-derived', yearly: 1650 },
    { raw: 'Home maintenance', context: 'asset-derived', yearly: 2680 },
  ];

  // ---- the finished category map ------------------------------------------
  const M = (source, context, raw, group, category) => ({
    raw_name: raw, source, source_context: context,
    normalized_group: group, normalized_category: category, notes: '',
  });
  const TARGET = {
    'Home/Mortgage': ['Debt Payments', 'Mortgage'],
    'Home/Property Tax': ['Housing', 'Property Tax'],
    'Home/Homeowners Insurance': ['Housing', 'Home Insurance'],
    'Home/Home Repairs': ['Housing', 'Home Maintenance'],
    'Bills/Electric': ['Utilities', 'Electricity'],
    'Bills/Natural Gas': ['Utilities', 'Natural Gas'],
    'Bills/Water & Sewer': ['Utilities', 'Water'],
    'Bills/Internet': ['Utilities', 'Internet'],
    'Bills/Cell Phones': ['Utilities', 'Mobile Phones'],
    'Everyday/Groceries': ['Food', 'Groceries'],
    'Everyday/Eating Out': ['Food', 'Dining Out'],
    'Everyday/School Lunches': ['Food', 'School Lunches'],
    'Everyday/Clothes': ['Personal', 'Clothing'],
    'Everyday/Haircuts': ['Personal', 'Personal Care'],
    'Everyday/Fun Money': ['Personal', 'Entertainment'],
    'Cars/Gas': ['Transportation', 'Fuel'],
    'Cars/Car Insurance': ['Transportation', 'Auto Insurance'],
    'Cars/Car Repairs': ['Transportation', 'Auto Maintenance'],
    'Cars/Registration': ['Transportation', 'Registration'],
    'Cars/Car Payment': ['Debt Payments', 'Auto Loan'],
    'Kids/After-School Care': ['Children', 'Child Care'],
    'Kids/Activities': ['Children', 'Activities'],
    'Kids/School Supplies': ['Children', 'School Supplies'],
    'Health/Doctor & Dentist': ['Medical', 'Out-of-Pocket Care'],
    'Health/Prescriptions': ['Medical', 'Prescriptions'],
    'Fun/Streaming': ['Personal', 'Subscriptions'],
    'Fun/Vacation': ['Vacation', 'Family Travel'],
    'Fun/Gifts': ['Gifts & Giving', 'Gifts'],
    'Fun/Pets': ['Pets', 'Pet Care'],
    'Giving/Donations': ['Gifts & Giving', 'Charitable Giving'],
    'Loans/Student Loan': ['Debt Payments', 'Student Loan'],
    'Savings/Rainy Day Fund': ['Savings', 'Rainy Day'],
    'Savings/Roth IRA': ['Savings', 'Retirement'],
    'Craft Booth/Booth Supplies': ['Side Business', 'Craft Booth'],
  };
  const FULL_MAP = [];
  for (const line of LINES) {
    const target = TARGET[line.now.join('/')];
    FULL_MAP.push(M('ynab_current', line.now[0], line.now[1], ...target));
    if (line.old) FULL_MAP.push(M('ynab_history', line.old[0], line.old[1], ...target));
  }
  FULL_MAP.push(
    M('ynab_current', 'Craft Booth', 'Booth Sales', 'Side Business', 'Craft Booth'),
    M('ynab_current', 'Inflow', 'Ready to Assign', 'Inflow', 'Income'),
    M('ynab_history', 'Income', 'Paychecks', 'Inflow', 'Income'),
    M('projectionlab', 'expense-event', 'Food', 'Food', null),
    M('projectionlab', 'expense-event', 'Utilities', 'Utilities', null),
    M('projectionlab', 'expense-event', 'Fuel', 'Transportation', 'Fuel'),
    M('projectionlab', 'expense-event', 'Car insurance', 'Transportation', 'Auto Insurance'),
    M('projectionlab', 'expense-event', 'Car repairs', 'Transportation', 'Auto Maintenance'),
    M('projectionlab', 'expense-event', 'Vehicle registration', 'Transportation', 'Registration'),
    M('projectionlab', 'expense-event', 'After-school care', 'Children', 'Child Care'),
    M('projectionlab', 'expense-event', 'Kids activities', 'Children', 'Activities'),
    M('projectionlab', 'expense-event', 'School supplies', 'Children', 'School Supplies'),
    M('projectionlab', 'expense-event', 'Health insurance premiums', 'Medical', 'Insurance Premiums'),
    M('projectionlab', 'expense-event', 'Medical out of pocket', 'Medical', 'Out-of-Pocket Care'),
    M('projectionlab', 'expense-event', 'Prescriptions', 'Medical', 'Prescriptions'),
    M('projectionlab', 'expense-event', 'Clothing', 'Personal', 'Clothing'),
    M('projectionlab', 'expense-event', 'Personal care', 'Personal', 'Personal Care'),
    M('projectionlab', 'expense-event', 'Entertainment', 'Personal', 'Entertainment'),
    M('projectionlab', 'expense-event', 'Subscriptions', 'Personal', 'Subscriptions'),
    M('projectionlab', 'expense-event', 'Gifts', 'Gifts & Giving', 'Gifts'),
    M('projectionlab', 'expense-event', 'Charitable giving', 'Gifts & Giving', 'Charitable Giving'),
    M('projectionlab', 'expense-event', 'Family vacation', 'Vacation', 'Family Travel'),
    M('projectionlab', 'asset-derived', 'Property tax', 'Housing', 'Property Tax'),
    M('projectionlab', 'asset-derived', 'Home insurance', 'Housing', 'Home Insurance'),
    M('projectionlab', 'asset-derived', 'Home maintenance', 'Housing', 'Home Maintenance'),
    M('payroll', 'deduction', 'Medical Premium', 'Medical', 'Insurance Premiums'),
    M('payroll', 'deduction', 'Dental Premium', 'Medical', 'Insurance Premiums'),
    M('payroll', 'deduction', 'Vision Premium', 'Medical', 'Insurance Premiums'),
    M('payroll', 'deduction', '401(k) Contribution', 'Savings', 'Retirement'),
    M('payroll', 'tax', 'Federal Income Tax', 'Taxes', 'Income Tax'),
    M('payroll', 'tax', 'State Income Tax', 'Taxes', 'Income Tax'),
    M('payroll', 'tax', 'Social Security', 'Taxes', 'Payroll Tax'),
    M('payroll', 'tax', 'Medicare', 'Taxes', 'Payroll Tax'),
  );

  /* Left unmapped on purpose, so visitors have something to do. */
  const UNMAPPED = new Set([
    'ynab_current/Fun/Pets', 'ynab_current/Fun/Streaming', 'ynab_current/Everyday/School Lunches',
    'ynab_history/House/Fix-It Fund', 'ynab_history/Medical/Pharmacy',
    'projectionlab/expense-event/Car repairs', 'payroll/deduction/Vision Premium',
  ]);
  const idOf = (e) => [e.source, e.source_context, e.raw_name].join('/');
  const STARTER_MAP = FULL_MAP.filter((e) => !UNMAPPED.has(idOf(e)));
  const DISCOVERED = FULL_MAP.map(({ raw_name, source, source_context }) => ({ raw_name, source, source_context }));

  // ---- transactions -------------------------------------------------------
  function seeded(seed) { // mulberry32
    let a = seed;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const cents = (n) => Math.round(n * 100) / 100;
  const two = (n) => String(n).padStart(2, '0');

  function buildTransactions() {
    const random = seeded(20210101);
    const pick = (list) => list[Math.floor(random() * list.length)];
    const vary = (amount, wobble) => amount * (1 + (random() * 2 - 1) * wobble);
    const rows = [];
    const [endYear, endMonth] = AS_OF.split('-').map(Number);

    const add = (ym, day, line, payee, amount, extra) => {
      const isNew = ym >= NEW_BUDGET_FROM;
      const [group, category] = isNew ? line.now : line.old;
      const value = cents(Math.abs(amount));
      rows.push({
        date: `${ym}-${two(day)}`, payee, account: (extra && extra.account) || 'Everyday Checking',
        raw_group: group, raw_category: category,
        outflow: amount > 0 ? value : 0, inflow: amount < 0 ? value : 0,
        memo: (extra && extra.memo) || '', one_time: (extra && extra.kind) || null,
        source: isNew ? 'ynab_current' : 'ynab_history', source_budget: isNew ? NEW_BUDGET : OLD_BUDGET,
      });
    };

    for (let year = START_YEAR; year <= endYear; year += 1) {
      const prices = Math.pow(1.03, year - endYear); // costs and pay grew about 3% a year
      for (let month = 1; month <= 12; month += 1) {
        if (year === endYear && month > endMonth) break;
        const ym = `${year}-${two(month)}`;
        const isNew = ym >= NEW_BUDGET_FROM;
        for (const line of LINES) {
          if (!isNew && !line.old) continue;
          const yearly = line.flat ? line.yearly : line.yearly * prices;
          const card = line.pay === 'often' ? { account: 'Cash Back Card' } : null;
          if (line.pay === 'monthly') {
            const wave = Math.cos(((month - 1) / 12) * 2 * Math.PI);
            const season = line.season === 'winter' ? 1 + 0.75 * wave : line.season === 'summer' ? 1 - 0.3 * wave : 1;
            add(ym, line.day, line, line.payees[0], vary((yearly / 12) * season, line.wobble || (line.season ? 0.06 : 0)));
          } else if (line.pay === 'often') {
            for (let i = 0; i < line.n; i += 1) {
              add(ym, 1 + Math.floor(random() * 28), line, pick(line.payees), vary(yearly / 12 / line.n, line.wobble || 0.35), card);
            }
          } else if (line.pay === 'months') {
            line.months.forEach((m, i) => {
              if (m === month) add(ym, Math.min(28, line.day + (i % 4) * 2), line, line.payees[i % line.payees.length], vary(yearly / line.months.length, line.wobble || 0));
            });
          } else if (random() < line.chance) { // lumpy
            add(ym, 3 + Math.floor(random() * 24), line, pick(line.payees), vary(yearly / 12 / line.chance, 0.6), { account: 'Cash Back Card' });
          }
        }
        for (const item of ONE_TIME) {
          if (item.date.slice(0, 7) !== ym) continue;
          add(ym, Number(item.date.slice(8)), LINES.find((l) => l.now.join() === item.now.join()), item.payee, item.amount, item);
        }
        const income = { now: ['Inflow', 'Ready to Assign'], old: ['Income', 'Paychecks'] };
        for (const day of [15, 28]) {
          for (const person of GROSS_PAY) {
            add(ym, day, income, person.who === 'Jordan' ? 'Example Distribution (paycheck)' : 'Example School District (paycheck)',
              -(netPay * prices * (person.yearly / grossPay)) / 24);
          }
        }
        if (month === 3) add(ym, 14, income, 'Federal tax refund', -860 * prices);
        if (isNew && random() < 0.75) {
          add(ym, 24, { now: ['Craft Booth', 'Booth Sales'] }, 'Weekend market sales', -vary(150 * prices, 0.4));
        }
      }
    }
    return rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }

  // ---- everything the snapshot shows besides spending ----------------------
  const HOUSEHOLD = {
    name: 'The Harper Family',
    people: [{ name: 'Jordan', age: 41 }, { name: 'Casey', age: 39 }],
    kids: 'two children, ages 10 and 7',
    grossPay, netPay, earners: GROSS_PAY,
    cash: [
      { label: 'Everyday Checking', value: 2350 },
      { label: 'Rainy Day Savings', value: 5200 },
    ],
    credit: [{ label: 'Cash Back Card', value: -780 }],
    investments: [
      { label: 'Workplace 401(k), Jordan', kind: 'Pre-tax', value: 48600, holdings: [['Target-date 2050 fund', 100, 0.12, 88, 12]] },
      { label: 'Old 401(k), Jordan', kind: 'Pre-tax', value: 14200, holdings: [['Balanced fund', 70, 0.65, 60, 40], ['Large company stock fund', 30, 0.48, 100, 0]] },
      { label: 'Roth IRA, Casey', kind: 'Tax-free', value: 9400, holdings: [['Total U.S. stock index fund', 80, 0.03, 100, 0], ['Total bond index fund', 20, 0.04, 0, 100]] },
      { label: 'Kids\u2019 education savings', kind: 'Education', value: 1800, holdings: [['Age-based moderate portfolio', 100, 0.18, 65, 35]] },
    ],
    property: [
      { label: 'Home (estimate)', value: 268000 },
      { label: 'Two used cars (estimate)', value: 15500 },
    ],
    debts: [
      { label: 'Mortgage', value: 177800, rate: 4.1, monthly: 1053, ends: '2047' },
      { label: 'Student loan', value: 11300, rate: 5.0, monthly: 145, ends: '2034' },
      { label: 'Car loan', value: 8900, rate: 6.2, monthly: 265, ends: '2029' },
    ],
    savings: { contributionPct: 5, matchPct: 4, rainyDayTarget: 12000, rainyDayMonthly: 150 },
    scenarios: [
      { name: 'Retire at 64', retires: 2049, age: 64, years: 23, bridge: '1 year · $14,000', claim: 'at 67' },
      { name: 'Retire at 67', retires: 2052, age: 67, years: 20, bridge: 'none', claim: 'at 67', selected: true },
      { name: 'Work to 70', retires: 2055, age: 70, years: 17, bridge: 'none', claim: 'at 70' },
    ],
    milestones: [
      ['2029', 'Car loan paid off'], ['2030', 'Rainy day fund reaches its target'],
      ['2034', 'Student loan paid off and older child finishes high school'],
      ['2037', 'Younger child finishes high school'],
      ['2047', 'Mortgage paid off'], ['2052', 'Jordan retires at 67'],
    ],
    assumptions: [
      ['Filing status', 'Married filing jointly', 'Investment return', '6.0%'],
      ['Retirement age', '67', 'Inflation', '3.0%'],
      ['Life expectancy', '87', 'Pay growth', '3.0%'],
    ],
    tax: [['Adjusted gross income', 74600], ['Taxable income after the standard deduction', 43100], ['Federal income tax after child credits', 295], ['Refund received', 860]],
    socialSecurity: [
      { who: 'Jordan', at62: 1435, at67: 2050, at70: 2542 },
      { who: 'Casey', at62: 966, at67: 1380, at70: 1711 },
    ],
    insurance: [
      { who: 'Jordan', cover: 'Workplace life insurance, one year of pay', amount: 52000 },
      { who: 'Jordan', cover: '20-year term policy', amount: 250000 },
      { who: 'Casey', cover: 'No policy yet', amount: 0 },
    ],
    estate: [['Wills', 'Not started'], ['Guardians for the children', 'Discussed, not written down'], ['Account beneficiaries', 'Checked this year'], ['Health care directives', 'Not started']],
    questions: [
      ['Rainy day fund or extra debt payments', 'Should the next spare $100 a month go to savings or to the car loan?'],
      ['The employer match', 'Is 5% enough to get the full match, and when should we raise it?'],
      ['The old 401(k)', 'Its funds cost more than the others. Is it worth rolling over?'],
      ['Life insurance', 'What would the family need if something happened to Casey?'],
      ['College', 'How much should we save for school before we are on track for retirement?'],
    ],
    sources: [
      ['Cash, cards and spending', 'Budget app (YNAB)', 'Every full refresh'],
      ['Investments, property, loans and scenarios', 'Planning app (ProjectionLab)', 'Every full refresh'],
      ['Holdings and fees', 'Account statements', 'Each quarter'],
      ['Premiums, contributions and taxes withheld', 'Payroll statements', 'Each month'],
      ['Income and tax paid', 'Last filed tax return', 'Each year'],
      ['Retirement benefit estimates', 'Government benefit statements', 'Each year'],
      ['Insurance and estate status', 'Household records', 'When something changes'],
    ],
  };

  root.DemoData = {
    AS_OF, PAYROLL, PLAN, FULL_MAP, STARTER_MAP, DISCOVERED, HOUSEHOLD, buildTransactions,
  };
}(typeof window === 'undefined' ? globalThis : window));
