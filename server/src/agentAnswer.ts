type SalesSummary = {
  gross_sales: number;
  discounts: number;
  tax: number;
  billed_total: number;
  returns: number;
  net_sales: number;
  transactions: number;
  average_bill_value: number | null;
};

type OutletComparison = {
  outlet: string;
  gross_sales: number;
  returns: number;
  net_sales: number;
  cogs: number;
  gross_profit: number;
  gross_margin_percent: number | null;
  wastage: number;
  operating_costs: number;
  net_profit: number;
  net_margin_percent: number | null;
};

export type AgentSnapshot = {
  scope: { outlets: Array<{ name: string; code: string; city: string }> };
  sales_by_period: Record<string, SalesSummary>;
  sales_by_outlet: Record<string, Array<{ outlet: string } & SalesSummary>>;
  daily_trend_last_14_days: Array<{ date: string; net_sales: number; transactions: number }>;
  focused_period: {
    label: string;
    sales: SalesSummary;
    top_products_by_revenue: Array<{ product_name: string; units: number; revenue: number }>;
    top_returned_products: Array<{ product_name: string; units: number; amount: number }>;
    returns_by_reason: Array<{ reason: string; count: number; amount: number }>;
    category_sales: Array<{ category: string; units: number; revenue: number }>;
    payment_mix: Array<{ method: string; transactions: number; billed_total: number }>;
    top_customers: Array<{ customer: string; bills: number; spend: number }>;
    walk_in_bills_without_customer: number;
    wastage: {
      total_cost: number;
      by_reason: Array<{ reason: string; cost: number }>;
      top_products: Array<{ product_name: string; cost: number }>;
    };
    outlet_comparison: OutletComparison[];
    expenses: {
      rent: number;
      staff_cost: number;
      utilities: number;
      other_costs: number;
      total_operating_costs: number;
      note: string;
    };
  };
  recent_bills: Array<{ bill_number: string; outlet: string; when: string; total: number; payment_method: string; customer: string | null }>;
  inventory: {
    total_skus: number;
    low_stock: number;
    critical: number;
    out_of_stock: number;
    total_stock_value: number;
    by_outlet: Array<{ outlet: string; skus: number; low_stock: number; critical: number; out_of_stock: number; stock_value: number }>;
    needs_attention: Array<{ product_name: string; outlet_name: string; current_quantity: number; reorder_point: number; status: string; stock_value: number }>;
  };
  demand: {
    outlook_next_24h: Array<{ outlet: string; predicted_orders_next_24h: number | null; peak_hour: string | null; peak_predicted_orders: number | null }>;
  };
  business_alerts: Array<{ title: string; severity: string; outlet: string; type: string; description: string }>;
  catalog: {
    active_products: number;
    categories: number;
    active_offers: Array<{ name: string; offer_type: string; discount_value: number; target_type: string; ends: string }>;
  };
  team: {
    active_employees: number;
    by_role: { owner: number; manager: number; cashier: number };
    staff_per_outlet: Array<{ outlet: string; assigned_staff: number }>;
    pending_stock_transfers: number;
  };
  anomalies: {
    model_status: string;
    unresolved_count: number;
    events: Array<{ outlet: string; type: string; severity: string; score: number; summary: string; date: string }>;
  };
  diagnostics?: {
    product_profitability: Array<{ product_name: string; category: string; units: number; revenue: number; cogs: number; returns: number; wastage: number; net_revenue: number; gross_profit: number; gross_margin_percent: number | null; contribution_after_wastage: number }>;
    weakest_products: Array<{ product_name: string; units: number; net_revenue: number; gross_profit: number; gross_margin_percent: number | null; wastage: number; contribution_after_wastage: number }>;
    high_revenue_low_margin_products: Array<{ product_name: string; units: number; net_revenue: number; gross_profit: number; gross_margin_percent: number | null; contribution_after_wastage: number }>;
    weakest_outlet_products: Array<{ outlet: string; product_name: string; units: number; net_revenue: number; gross_margin_percent: number | null; contribution_after_wastage: number }>;
    category_profitability: Array<{ category: string; units: number; revenue: number; cogs: number; gross_profit: number; gross_margin_percent: number | null }>;
    hourly_performance: Array<{ hour_ist: number; bills: number; billed_total: number; discounts: number }>;
    peak_hour: { hour_ist: number; bills: number; billed_total: number } | null;
    quietest_trading_hour: { hour_ist: number; bills: number; billed_total: number } | null;
    discounts: { discounted_bills: number; total_bills: number; discount_amount: number; subtotal: number; by_outlet: Array<{ outlet: string; discounted_bills: number; bills: number; discount: number; discount_rate_percent: number | null }> };
    previous_period: { current: Record<string, number>; previous: Record<string, number>; change: Record<string, number> };
    stock_cover: { dead_stock: Array<{ outlet: string; product_name: string; current_quantity: number; stock_value: number }>; dead_stock_value: number; overstock: Array<{ outlet: string; product_name: string; current_quantity: number; stock_value: number; cover_days: number | null }>; overstock_value: number };
    inventory_movements: { by_type: Array<{ movement_type: string; count: number; quantity: number; value: number }>; recent: Array<{ outlet: string; product_name: string; movement_type: string; quantity: number; when: string }> };
    audit_activity: { by_action: Array<{ action: string; count: number }>; recent: Array<{ user: string; action: string; entity_type: string; outlet: string; when: string }> };
    purchases: { receipts_in_period: number; receipt_value: number; suppliers: string[] };
    transfers: { pending: number; approved: number; completed: number; cancelled: number };
    data_quality: { missing_current_month_costs: string[]; active_products_without_stock_row_count: number; products_with_zero_or_negative_cost: string[]; products_selling_below_cost: Array<{ product_name: string; selling_price: number; cost_price: number }>; negative_stock_rows: unknown[]; duplicate_bill_numbers: unknown[]; bills_without_customer_in_period: number; inactive_products_sold_in_period: string[]; outlets_without_assigned_staff: string[] };
  };
};

type HistoryEntry = { role: "user" | "assistant"; text: string };

const money = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const inr = (value: number) => `${value < 0 ? "-" : ""}₹${Math.abs(value).toLocaleString("en-IN", { maximumFractionDigits: value % 1 === 0 ? 0 : 2 })}`;
const pct = (part: number, total: number) => total === 0 ? "not meaningful" : `${(part / total * 100).toFixed(1)}%`;
const has = (text: string, pattern: RegExp) => pattern.test(text);

function findOutlet(snapshot: AgentSnapshot, question: string) {
  const q = question.toLowerCase();
  return snapshot.scope.outlets.find(outlet => {
    const name = outlet.name.toLowerCase();
    const city = outlet.city.toLowerCase();
    const code = outlet.code.toLowerCase();
    return q.includes(name) || q.includes(code) || (city.length > 2 && q.includes(city));
  })?.name ?? null;
}

function profitDiagnosis(snapshot: AgentSnapshot, periodLabel: string, outletName: string | null) {
  const rows = outletName
    ? snapshot.focused_period.outlet_comparison.filter(row => row.outlet === outletName)
    : snapshot.focused_period.outlet_comparison;
  const grossSales = money(rows.reduce((sum, row) => sum + row.gross_sales, 0));
  const returns = money(rows.reduce((sum, row) => sum + row.returns, 0));
  const netSales = money(rows.reduce((sum, row) => sum + row.net_sales, 0));
  const cogs = money(rows.reduce((sum, row) => sum + row.cogs, 0));
  const grossProfit = money(rows.reduce((sum, row) => sum + row.gross_profit, 0));
  const wastage = money(rows.reduce((sum, row) => sum + row.wastage, 0));
  const operatingCosts = money(rows.reduce((sum, row) => sum + row.operating_costs, 0));
  const netProfit = money(rows.reduce((sum, row) => sum + row.net_profit, 0));
  const expenses = outletName ? null : snapshot.focused_period.expenses;
  const scope = outletName ?? "all outlets";
  const lines: string[] = [];

  if (netSales <= 0) {
    return `For ${periodLabel}, ${scope} has no positive net sales in the profit calculation, so there is no gross profit available to cover wastage and operating costs. Net profit is ${inr(netProfit)}.`;
  }

  const grossMargin = grossProfit / netSales;
  const netMargin = netProfit / netSales;
  lines.push(`The main problem is cost absorption, not billing volume. For ${periodLabel}, ${scope} made ${inr(netSales)} in product net sales, but only ${inr(netProfit)} in net profit (${(netMargin * 100).toFixed(1)}% net margin). Billed net sales including tax are ${inr(snapshot.focused_period.sales.net_sales)}, which is why revenue looks higher than the profit base.`);
  lines.push(`Waterfall: product sales ${inr(grossSales)} - returns ${inr(returns)} = net sales ${inr(netSales)}. COGS took ${inr(cogs)} (${pct(cogs, netSales)} of net sales), leaving gross profit of ${inr(grossProfit)} (${(grossMargin * 100).toFixed(1)}% gross margin). Then wastage took ${inr(wastage)} and allocated operating costs took ${inr(operatingCosts)} (${pct(operatingCosts, netSales)} of net sales), leaving ${inr(netProfit)}.`);

  if (expenses) {
    const costParts = [
      ["staff cost", expenses.staff_cost],
      ["rent", expenses.rent],
      ["utilities", expenses.utilities],
      ["other costs", expenses.other_costs],
    ].sort((a, b) => Number(b[1]) - Number(a[1]));
    lines.push(`Operating cost split for this period: staff cost ${inr(expenses.staff_cost)}, rent ${inr(expenses.rent)}, utilities ${inr(expenses.utilities)}, other costs ${inr(expenses.other_costs)}. The biggest operating drag is ${costParts[0]?.[0]} at ${inr(Number(costParts[0]?.[1] ?? 0))}. These are monthly costs allocated across the selected period, not necessarily cash paid today.`);
  }

  if (!outletName && rows.length > 1) {
    const worst = [...rows].sort((a, b) => a.net_profit - b.net_profit)[0];
    const best = [...rows].sort((a, b) => b.net_profit - a.net_profit)[0];
    if (worst && best) lines.push(`Outlet effect: ${worst.outlet} is the biggest drag at ${inr(worst.net_profit)} net profit on ${inr(worst.net_sales)} net sales. ${best.outlet} is strongest at ${inr(best.net_profit)} net profit on ${inr(best.net_sales)} net sales.`);
  }

  if (netProfit < 0 && grossMargin > 0) {
    const extraSalesNeeded = Math.ceil(Math.abs(netProfit) / grossMargin);
    lines.push(`At the current ${(grossMargin * 100).toFixed(1)}% gross margin, ${scope === "all outlets" ? "the outlets need" : `${scope} needs`} about ${inr(extraSalesNeeded)} more net sales in a similar period just to break even, unless COGS, wastage or operating costs come down.`);
  } else if (netProfit >= 0 && operatingCosts > grossProfit * 0.7) {
    lines.push("Profit is positive, but operating costs are consuming most of the gross profit. Check staff cost and rent first, then product COGS and discounting.");
  } else if (cogs / netSales > 0.55) {
    lines.push("COGS is the first place to check: product cost prices, supplier prices, portioning, discounts and whether top sellers carry enough margin.");
  } else {
    lines.push("Check the largest cost line first, then returns and wastage. Revenue alone does not create profit when COGS and fixed operating costs absorb the gross margin.");
  }

  const diagnostics = snapshot.diagnostics;
  if (diagnostics) {
    const weak = diagnostics.weakest_products[0];
    const lowMargin = diagnostics.high_revenue_low_margin_products[0];
    if (weak) lines.push(`Product evidence: ${weak.product_name} is the weakest contributor after wastage at ${inr(weak.contribution_after_wastage)} on ${inr(weak.net_revenue)} net revenue${weak.gross_margin_percent == null ? "" : ` (${weak.gross_margin_percent.toFixed(1)}% gross margin)`}.`);
    if (lowMargin && lowMargin.product_name !== weak?.product_name) lines.push(`Lowest-margin seller: ${lowMargin.product_name} at ${lowMargin.gross_margin_percent?.toFixed(1) ?? "unknown"}% gross margin on ${inr(lowMargin.net_revenue)} net revenue.`);
    if (diagnostics.discounts.discount_amount > 0) lines.push(`Discount leakage in this period is ${inr(diagnostics.discounts.discount_amount)} across ${diagnostics.discounts.discounted_bills} of ${diagnostics.discounts.total_bills} bills.`);
    const change = diagnostics.previous_period.change;
    if ((diagnostics.previous_period.previous.net_sales ?? 0) > 0) lines.push(`Versus the previous equivalent period, net sales changed by ${inr(change.net_sales ?? 0)}, COGS by ${inr(change.cogs ?? 0)}, wastage by ${inr(change.wastage ?? 0)}, operating costs by ${inr(change.operating_costs ?? 0)}, and net profit by ${inr(change.net_profit ?? 0)}.`);
  }

  return lines.join("\n");
}

function fullAudit(snapshot: AgentSnapshot, periodLabel: string) {
  const rows = snapshot.focused_period.outlet_comparison;
  const netSales = money(rows.reduce((sum, row) => sum + row.net_sales, 0));
  const netProfit = money(rows.reduce((sum, row) => sum + row.net_profit, 0));
  const grossProfit = money(rows.reduce((sum, row) => sum + row.gross_profit, 0));
  const operatingCosts = money(rows.reduce((sum, row) => sum + row.operating_costs, 0));
  const worstOutlet = [...rows].sort((a, b) => a.net_profit - b.net_profit)[0];
  const d = snapshot.diagnostics;
  const findings: string[] = [];
  findings.push(`Full RetailIQ audit for ${periodLabel}: net sales ${inr(netSales)}, gross profit ${inr(grossProfit)}, operating costs ${inr(operatingCosts)}, net profit ${inr(netProfit)}.`);
  if (operatingCosts > grossProfit) findings.push(`Fixed-cost absorption is the main problem: operating costs exceed gross profit by ${inr(operatingCosts - grossProfit)}. Staff cost ${inr(snapshot.focused_period.expenses.staff_cost)} and rent ${inr(snapshot.focused_period.expenses.rent)} are the largest lines.`);
  if (worstOutlet) findings.push(`Worst outlet: ${worstOutlet.outlet}, net profit ${inr(worstOutlet.net_profit)} on ${inr(worstOutlet.net_sales)} net sales. Check its staff/rent allocation against sales first.`);
  if (d?.weakest_products[0]) { const p = d.weakest_products[0]; findings.push(`Lowest-contribution product: ${p.product_name}, contribution after wastage ${inr(p.contribution_after_wastage)}, gross margin ${p.gross_margin_percent?.toFixed(1) ?? "unknown"}%. ${p.contribution_after_wastage < 0 ? "It is losing money after wastage." : "It is not losing money; it simply contributes the least."}`); }
  if (d && d.discounts.discount_amount > 0) findings.push(`Discounts leaked ${inr(d.discounts.discount_amount)} across ${d.discounts.discounted_bills} bills.`);
  if (snapshot.focused_period.sales.returns > 0) findings.push(`Returns were ${inr(snapshot.focused_period.sales.returns)}. Top reason: ${snapshot.focused_period.returns_by_reason[0]?.reason ?? "not recorded"}.`);
  if (snapshot.focused_period.wastage.total_cost > 0) findings.push(`Wastage was ${inr(snapshot.focused_period.wastage.total_cost)}. Top reason: ${snapshot.focused_period.wastage.by_reason[0]?.reason ?? "not recorded"}.`);
  if (d && d.stock_cover.dead_stock_value > 0) findings.push(`Dead stock with no sales in 30 days ties up ${inr(d.stock_cover.dead_stock_value)}. Biggest item: ${d.stock_cover.dead_stock[0]?.product_name ?? "none"} at ${d.stock_cover.dead_stock[0]?.outlet ?? ""}.`);
  if (snapshot.inventory.low_stock + snapshot.inventory.critical + snapshot.inventory.out_of_stock > 0) findings.push(`Stock risk: ${snapshot.inventory.low_stock} low, ${snapshot.inventory.critical} critical, ${snapshot.inventory.out_of_stock} out of stock.`);
  if (snapshot.anomalies.unresolved_count > 0 || snapshot.business_alerts.length > 0) findings.push(`Signals to investigate: ${snapshot.anomalies.unresolved_count} unresolved anomalies and ${snapshot.business_alerts.length} business alerts.`);
  if (d) {
    const dq = d.data_quality;
    const issues = [
      dq.missing_current_month_costs.length ? `missing current-month costs for ${dq.missing_current_month_costs.join(", ")}` : "",
      dq.active_products_without_stock_row_count ? `${dq.active_products_without_stock_row_count} active product/outlet stock rows missing` : "",
      dq.products_selling_below_cost.length ? `${dq.products_selling_below_cost.length} products selling below cost` : "",
      dq.negative_stock_rows.length ? `${dq.negative_stock_rows.length} negative stock rows` : "",
      dq.duplicate_bill_numbers.length ? `${dq.duplicate_bill_numbers.length} duplicate bill numbers` : "",
      dq.outlets_without_assigned_staff.length ? `no assigned staff for ${dq.outlets_without_assigned_staff.join(", ")}` : "",
    ].filter(Boolean);
    if (issues.length) findings.push(`Data/setup issues: ${issues.join("; ")}.`);
  }
  findings.push("Priority order: fix the worst outlet cost-to-sales ratio, reprice or reduce cost on weak-margin products, stop discount/return/wastage leakage, clear dead stock, then clean data/setup gaps.");
  return findings.map((line, index) => index === 0 || index === findings.length - 1 ? line : `${index}. ${line}`).join("\n");
}

export function buildAgentAnswer(snapshot: AgentSnapshot, message: string, history: HistoryEntry[], periodLabel: string) {
  const rawQuestion = message.trim();
  let question = rawQuestion.toLowerCase();
  const previousUser = [...history].reverse().find(entry => entry.role === "user")?.text.toLowerCase() ?? "";
  if (/^(why|why\?|what about it|explain|tell me more|and then|how so)\??$/.test(question) && previousUser) {
    question = `${previousUser} ${question}`;
  }
  const outletName = findOutlet(snapshot, question);
  const focused = snapshot.focused_period;
  const sales = focused.sales;
  const comparison = outletName ? focused.outlet_comparison.filter(row => row.outlet === outletName) : focused.outlet_comparison;
  const scope = outletName ?? "all outlets";

  if (has(question, /^(hi|hello|hey|namaste)\b/) || has(question, /what can you do|help me|how can you help/)) {
    return "Ask me about sales, profit, COGS, rent, staff cost, utilities, returns, wastage, stock, top products, outlet comparison, customers, payments, anomalies or demand forecast. For example: “Why is profit low today?” or “Which outlet is performing worst this week?”";
  }

  const d = snapshot.diagnostics;
  if (has(question, /full audit|audit.*business|find all problems|all problems|pinpoint|diagnose|diagnosis|what is wrong|whats wrong|improve profit|increase profit|action plan|what should i do|recommend|suggest.*improve|act like/)) {
    return fullAudit(snapshot, periodLabel);
  }
  if (d && has(question, /product margin|worst product|weakest product|product profit|least profitable|low margin product|which product|product.*(loss|drag|hurt|down|weak|contribution|profit)/)) {
    const rows = d.weakest_products.slice(0, 5);
    if (!rows.length) return `No product profitability data for ${periodLabel}.`;
    const losing = rows.filter(row => row.contribution_after_wastage < 0);
    const lowMargin = d.high_revenue_low_margin_products[0];
    const intro = losing.length
      ? `${losing[0]?.product_name} is dragging profit down most: contribution after wastage ${inr(losing[0]?.contribution_after_wastage ?? 0)} on ${inr(losing[0]?.net_revenue ?? 0)} net revenue.`
      : `No product is losing money after wastage in ${periodLabel}. The main profit drag is operating costs, not a loss-making product. Lowest contribution is ${rows[0]?.product_name} at ${inr(rows[0]?.contribution_after_wastage ?? 0)}${lowMargin ? `; lowest gross margin is ${lowMargin.product_name} at ${lowMargin.gross_margin_percent?.toFixed(1) ?? "unknown"}%` : ""}.`;
    return `${intro}\nLowest-contribution products:\n${rows.map((row, index) => `${index + 1}. ${row.product_name}: contribution ${inr(row.contribution_after_wastage)}, net revenue ${inr(row.net_revenue)}, gross margin ${row.gross_margin_percent?.toFixed(1) ?? "unknown"}%, wastage ${inr(row.wastage)}`).join("\n")}`;
  }
  if (d && has(question, /category margin|category profit|worst category|best category/)) {
    return d.category_profitability.length ? `Category profitability for ${periodLabel}:\n${d.category_profitability.map((row, index) => `${index + 1}. ${row.category}: revenue ${inr(row.revenue)}, COGS ${inr(row.cogs)}, gross profit ${inr(row.gross_profit)}, margin ${row.gross_margin_percent?.toFixed(1) ?? "unknown"}%`).join("\n")}` : `No category profitability data for ${periodLabel}.`;
  }
  if (d && has(question, /dead stock|overstock|stock cover|slow moving|not selling|inventory.*blocked|money.*stock/)) {
    const dead = d.stock_cover.dead_stock.slice(0, 5); const over = d.stock_cover.overstock.slice(0, 5);
    return `Dead stock with no sales in 30 days ties up ${inr(d.stock_cover.dead_stock_value)}.${dead.length ? `\nBiggest dead stock:\n${dead.map(row => `- ${row.product_name} at ${row.outlet}: ${row.current_quantity} units, ${inr(row.stock_value)}`).join("\n")}` : ""}${over.length ? `\nOverstock over 60 days cover ties up ${inr(d.stock_cover.overstock_value)}:\n${over.map(row => `- ${row.product_name} at ${row.outlet}: ${row.current_quantity} units, about ${Math.round(row.cover_days ?? 0)} days cover, ${inr(row.stock_value)}`).join("\n")}` : ""}`;
  }
  if (d && has(question, /discount|leakage|offer.*loss|price cut/)) {
    const rate = d.discounts.subtotal > 0 ? d.discounts.discount_amount / d.discounts.subtotal * 100 : 0;
    return `Discounts for ${periodLabel}: ${inr(d.discounts.discount_amount)} across ${d.discounts.discounted_bills} of ${d.discounts.total_bills} bills (${rate.toFixed(1)}% of subtotal). By outlet: ${d.discounts.by_outlet.map(row => `${row.outlet} ${inr(row.discount)} (${row.discount_rate_percent?.toFixed(1) ?? "0.0"}%)`).join(", ")}.`;
  }
  if (d && has(question, /peak hour|quiet hour|dead hour|hourly|best time|slow time|rush hour/)) {
    if (!d.hourly_performance.length) return `No hourly sales data for ${periodLabel}.`;
    return `Hourly performance for ${periodLabel}: peak ${d.peak_hour?.hour_ist}:00 with ${inr(d.peak_hour?.billed_total ?? 0)} across ${d.peak_hour?.bills ?? 0} bills. Quietest trading hour ${d.quietest_trading_hour?.hour_ist}:00 with ${inr(d.quietest_trading_hour?.billed_total ?? 0)} across ${d.quietest_trading_hour?.bills ?? 0} bills.\n${d.hourly_performance.map(row => `${row.hour_ist}:00 ${inr(row.billed_total)} (${row.bills} bills)`).join(", ")}`;
  }
  if (d && has(question, /previous period|compared to previous|why.*changed|change.*profit|profit.*change|better or worse/)) {
    const c = d.previous_period;
    if ((c.previous.net_sales ?? 0) <= 0) return "There is no previous equivalent period with sales to compare against yet.";
    return `Versus the previous equivalent period: net sales ${inr(c.change.net_sales ?? 0)}, COGS ${inr(c.change.cogs ?? 0)}, gross profit ${inr(c.change.gross_profit ?? 0)}, returns ${inr(c.change.returns ?? 0)}, wastage ${inr(c.change.wastage ?? 0)}, operating costs ${inr(c.change.operating_costs ?? 0)}, net profit ${inr(c.change.net_profit ?? 0)}. Current net profit is ${inr(c.current.net_profit ?? 0)} versus ${inr(c.previous.net_profit ?? 0)} previously.`;
  }
  if (d && has(question, /data quality|missing data|wrong data|setup issue|configuration|duplicate bill|negative stock|below cost/)) {
    const dq = d.data_quality;
    const issues = [
      dq.missing_current_month_costs.length ? `Missing current-month costs: ${dq.missing_current_month_costs.join(", ")}` : "",
      dq.active_products_without_stock_row_count ? `${dq.active_products_without_stock_row_count} active product/outlet stock rows missing` : "",
      dq.products_with_zero_or_negative_cost.length ? `Zero/negative cost products: ${dq.products_with_zero_or_negative_cost.join(", ")}` : "",
      dq.products_selling_below_cost.length ? `Selling below cost: ${dq.products_selling_below_cost.map(row => `${row.product_name} sells ${inr(row.selling_price)} vs cost ${inr(row.cost_price)}`).join(", ")}` : "",
      dq.negative_stock_rows.length ? `${dq.negative_stock_rows.length} negative stock rows` : "",
      dq.duplicate_bill_numbers.length ? `${dq.duplicate_bill_numbers.length} duplicate bill numbers` : "",
      dq.inactive_products_sold_in_period.length ? `Inactive products sold: ${dq.inactive_products_sold_in_period.join(", ")}` : "",
      dq.outlets_without_assigned_staff.length ? `Outlets without assigned staff: ${dq.outlets_without_assigned_staff.join(", ")}` : "",
    ].filter(Boolean);
    return issues.length ? `Data/setup issues found:\n${issues.map(issue => `- ${issue}`).join("\n")}` : "No major data-quality issues found in costs, stock rows, product costs, bill numbers or staff assignment.";
  }
  if (d && has(question, /audit log|who changed|recent changes|activity log/)) {
    return d.audit_activity.recent.length ? `Recent audit activity:\n${d.audit_activity.recent.slice(0, 8).map(row => `- ${row.when}: ${row.user} ${row.action.replaceAll("_", " ")} (${row.entity_type}) at ${row.outlet}`).join("\n")}\nActions in ${periodLabel}: ${d.audit_activity.by_action.map(row => `${row.action.replaceAll("_", " ")} ${row.count}`).join(", ") || "none"}.` : "No audit activity is recorded yet.";
  }
  if (d && has(question, /inventory movement|stock movement|adjustment|purchase|supplier|receipt|transfer/)) {
    return `Inventory movements for ${periodLabel}: ${d.inventory_movements.by_type.map(row => `${row.movement_type.replaceAll("_", " ")} ${row.count} entries, quantity ${row.quantity}, value ${inr(row.value)}`).join("; ") || "none recorded"}. Purchases: ${d.purchases.receipts_in_period} receipts worth ${inr(d.purchases.receipt_value)}${d.purchases.suppliers.length ? ` from ${d.purchases.suppliers.join(", ")}` : ""}. Transfers: ${d.transfers.pending} pending, ${d.transfers.approved} approved, ${d.transfers.completed} completed, ${d.transfers.cancelled} cancelled.`;
  }

  const wantsWhyProfit = has(question, /(why|reason|problem|cause).*(profit|loss|margin|revenue|sales)|(high revenue|more revenue|sales.*high).*(low profit|less profit|loss)|profit.*(low|less|negative|not increasing)|revenue.*profit/);
  if (wantsWhyProfit) return profitDiagnosis(snapshot, periodLabel, outletName);

  if (has(question, /cogs|cost of goods|product cost/)) {
    const cogs = money(comparison.reduce((sum, row) => sum + row.cogs, 0));
    const netSales = money(comparison.reduce((sum, row) => sum + row.net_sales, 0));
    const grossProfit = money(comparison.reduce((sum, row) => sum + row.gross_profit, 0));
    return `For ${periodLabel}, COGS for ${scope} is ${inr(cogs)}. That is ${pct(cogs, netSales)} of net sales (${inr(netSales)}), leaving gross profit of ${inr(grossProfit)} before wastage and operating costs.`;
  }

  if (has(question, /rent|staff cost|utilities|other costs|operating cost|expenses|biggest cost|largest cost/)) {
    if (outletName) {
      const row = comparison[0];
      return row
        ? `For ${periodLabel}, allocated operating costs at ${outletName} are ${inr(row.operating_costs)}. Net sales are ${inr(row.net_sales)}, gross profit is ${inr(row.gross_profit)}, wastage is ${inr(row.wastage)}, and net profit is ${inr(row.net_profit)}.`
        : `I could not find operating costs for ${outletName} in ${periodLabel}.`;
    }
    const e = focused.expenses;
    const parts = [["staff cost", e.staff_cost], ["rent", e.rent], ["utilities", e.utilities], ["other costs", e.other_costs]].sort((a, b) => Number(b[1]) - Number(a[1]));
    return `For ${periodLabel}, allocated operating costs are ${inr(e.total_operating_costs)}: staff cost ${inr(e.staff_cost)}, rent ${inr(e.rent)}, utilities ${inr(e.utilities)}, other costs ${inr(e.other_costs)}. The biggest cost is ${parts[0]?.[0]} at ${inr(Number(parts[0]?.[1] ?? 0))}. Monthly costs are allocated across the selected period.`;
  }

  if (has(question, /profit|loss|margin|break.?even/)) {
    const netSales = money(comparison.reduce((sum, row) => sum + row.net_sales, 0));
    const grossProfit = money(comparison.reduce((sum, row) => sum + row.gross_profit, 0));
    const netProfit = money(comparison.reduce((sum, row) => sum + row.net_profit, 0));
    return `For ${periodLabel}, ${scope} net profit is ${inr(netProfit)} on ${inr(netSales)} net sales (${pct(netProfit, netSales)} net margin). Gross profit before wastage and operating costs is ${inr(grossProfit)}. Ask “why is profit low?” and I will break down COGS, wastage and operating costs.`;
  }

  if (has(question, /compare.*outlet|outlet.*compare|best outlet|worst outlet|which outlet|outlet performance|branch performance/)) {
    const metric = has(question, /sales|revenue/) ? "net_sales" : has(question, /margin/) ? "net_margin_percent" : "net_profit";
    const rows = [...focused.outlet_comparison].sort((a, b) => Number(b[metric] ?? -Infinity) - Number(a[metric] ?? -Infinity));
    if (!rows.length) return `No outlet comparison is available for ${periodLabel}.`;
    return `Outlet ranking for ${periodLabel} by ${metric === "net_sales" ? "net sales" : metric === "net_margin_percent" ? "net margin" : "net profit"}:\n${rows.map((row, index) => `${index + 1}. ${row.outlet}: net sales ${inr(row.net_sales)}, gross profit ${inr(row.gross_profit)}, net profit ${inr(row.net_profit)} (${row.net_margin_percent == null ? "margin not meaningful" : `${row.net_margin_percent.toFixed(1)}% margin`})`).join("\n")}`;
  }

  if (has(question, /top product|best seller|best-selling|most sold|highest selling|product.*revenue|what sold/)) {
    const products = focused.top_products_by_revenue.slice(0, 5);
    return products.length
      ? `Top products by revenue for ${periodLabel}:\n${products.map((product, index) => `${index + 1}. ${product.product_name}: ${inr(product.revenue)} from ${product.units} units`).join("\n")}`
      : `No product sales are recorded for ${periodLabel}.`;
  }

  if (has(question, /category|categories/)) {
    const categories = focused.category_sales.slice(0, 6);
    return categories.length
      ? `Category sales for ${periodLabel}:\n${categories.map((row, index) => `${index + 1}. ${row.category}: ${inr(row.revenue)} from ${row.units} units`).join("\n")}`
      : `No category sales are recorded for ${periodLabel}.`;
  }

  if (has(question, /payment|cash|upi|card|payment mix/)) {
    const rows = focused.payment_mix;
    return rows.length
      ? `Payment mix for ${periodLabel}: ${rows.map(row => `${row.method.toUpperCase()} ${inr(row.billed_total)} across ${row.transactions} bills`).join(", ")}.`
      : `No completed payments are recorded for ${periodLabel}.`;
  }

  if (has(question, /customer|walk.?in|repeat buyer/)) {
    const customers = focused.top_customers.slice(0, 5);
    const top = customers.length ? `Top customers: ${customers.map(row => `${row.customer} spent ${inr(row.spend)} across ${row.bills} bills`).join(", ")}.` : "No named-customer spend is recorded in this period.";
    return `${top} Walk-in bills without a customer: ${focused.walk_in_bills_without_customer}.`;
  }

  if (has(question, /return|refund/)) {
    const reasons = focused.returns_by_reason.slice(0, 5);
    const products = focused.top_returned_products.slice(0, 3);
    if (!reasons.length && sales.returns <= 0) return `No returns are recorded for ${periodLabel}.`;
    return `Returns for ${periodLabel} total ${inr(sales.returns)}.${reasons.length ? ` By reason: ${reasons.map(row => `${row.reason} ${inr(row.amount)} (${row.count})`).join(", ")}.` : ""}${products.length ? ` Most returned products: ${products.map(row => `${row.product_name} ${inr(row.amount)} (${row.units} units)`).join(", ")}.` : ""}`;
  }

  if (has(question, /wastage|waste|expired|spoiled|damaged stock/)) {
    const reasons = focused.wastage.by_reason.slice(0, 5);
    const products = focused.wastage.top_products.slice(0, 3);
    if (focused.wastage.total_cost <= 0) return `No wastage cost is recorded for ${periodLabel}.`;
    return `Wastage for ${periodLabel} is ${inr(focused.wastage.total_cost)}.${reasons.length ? ` By reason: ${reasons.map(row => `${row.reason} ${inr(row.cost)}`).join(", ")}.` : ""}${products.length ? ` Highest wastage products: ${products.map(row => `${row.product_name} ${inr(row.cost)}`).join(", ")}.` : ""}`;
  }

  if (has(question, /stock|inventory|reorder|out of stock|low stock|critical stock/)) {
    const attention = snapshot.inventory.needs_attention.filter(item => !outletName || item.outlet_name === outletName).slice(0, 8);
    if (attention.length) {
      return `Stock needing attention${outletName ? ` at ${outletName}` : ""}:\n${attention.map(item => `- ${item.product_name} at ${item.outlet_name}: ${item.current_quantity} left, reorder point ${item.reorder_point}, status ${item.status.replaceAll("_", " ")}`).join("\n")}\nTotal stock value is ${inr(snapshot.inventory.total_stock_value)} across ${snapshot.inventory.total_skus} SKUs.`;
    }
    return `Stock looks healthy${outletName ? ` at ${outletName}` : ""}: ${snapshot.inventory.low_stock} low, ${snapshot.inventory.critical} critical and ${snapshot.inventory.out_of_stock} out of stock across ${snapshot.inventory.total_skus} SKUs. Total stock value is ${inr(snapshot.inventory.total_stock_value)}.`;
  }

  if (has(question, /anomal|alert|unusual|fraud|attention required|what.*wrong/)) {
    const events = snapshot.anomalies.events.slice(0, 5);
    const alerts = snapshot.business_alerts.slice(0, 5);
    if (!events.length && !alerts.length) return "There are no unresolved anomalies or business alerts right now.";
    return [
      events.length ? `Unresolved anomalies: ${snapshot.anomalies.unresolved_count}. ${events.map(event => `${event.summary} at ${event.outlet} (${event.severity.replaceAll("_", " ")})`).join("; ")}.` : "No unresolved anomaly events.",
      alerts.length ? `Business alerts: ${alerts.map(alert => `${alert.title} at ${alert.outlet}`).join("; ")}.` : "",
      "An anomaly is a signal to investigate, not proof of fraud or loss.",
    ].filter(Boolean).join("\n");
  }

  if (has(question, /demand|forecast|tomorrow|next 24|peak hour|expected orders/)) {
    const rows = snapshot.demand.outlook_next_24h.filter(row => row.predicted_orders_next_24h !== null && (!outletName || row.outlet === outletName));
    if (!rows.length) return "Demand forecast is waiting for enough transaction history, so I will not invent expected orders.";
    return `Demand outlook for the next 24 hours:\n${rows.map(row => `- ${row.outlet}: about ${Math.round(row.predicted_orders_next_24h ?? 0)} orders${row.peak_hour ? `, peak around ${row.peak_hour}` : ""}${row.peak_predicted_orders != null ? ` at about ${row.peak_predicted_orders.toFixed(1)} orders/hour` : ""}`).join("\n")}`;
  }

  if (has(question, /recent bill|latest bill|last bill|recent order|latest order/)) {
    const bills = snapshot.recent_bills.filter(bill => !outletName || bill.outlet === outletName).slice(0, 5);
    return bills.length
      ? `Recent bills:\n${bills.map(bill => `- ${bill.bill_number}, ${bill.outlet}, ${bill.when}, ${inr(bill.total)} by ${bill.payment_method}${bill.customer ? `, customer ${bill.customer}` : ""}`).join("\n")}`
      : "No recent bills are available.";
  }

  if (has(question, /employee|team|staff count|how many staff|pending transfer/)) {
    return `Active employees: ${snapshot.team.active_employees} (${snapshot.team.by_role.owner} owner, ${snapshot.team.by_role.manager} manager, ${snapshot.team.by_role.cashier} cashier). Assigned staff by outlet: ${snapshot.team.staff_per_outlet.map(row => `${row.outlet} ${row.assigned_staff}`).join(", ")}. Pending stock transfers: ${snapshot.team.pending_stock_transfers}.`;
  }

  if (has(question, /offer|discount offer|active offers/)) {
    const offers = snapshot.catalog.active_offers;
    return offers.length
      ? `Active offers: ${offers.map(offer => `${offer.name} (${offer.discount_value}${offer.offer_type === "percentage" ? "%" : " rupees"} off, ends ${offer.ends})`).join(", ")}.`
      : "No offers are active today.";
  }

  if (has(question, /how many outlets|list outlets|outlets.*name|active products|catalog/)) {
    return `RetailIQ has ${snapshot.scope.outlets.length} active outlets: ${snapshot.scope.outlets.map(outlet => `${outlet.name} (${outlet.city})`).join(", ")}. Active products: ${snapshot.catalog.active_products} across ${snapshot.catalog.categories} categories.`;
  }

  if (has(question, /trend|compare.*yesterday|yesterday.*today|growth|increase|decrease|last 7|last week|this month|last 30/)) {
    const today = snapshot.sales_by_period.today;
    const yesterday = snapshot.sales_by_period.yesterday;
    const week = snapshot.sales_by_period.last_7_days;
    const month = snapshot.sales_by_period.this_month;
    const change = yesterday && yesterday.net_sales !== 0 && today ? ((today.net_sales - yesterday.net_sales) / Math.abs(yesterday.net_sales) * 100) : null;
    return `Sales trend: today ${inr(today?.net_sales ?? 0)} from ${today?.transactions ?? 0} bills; yesterday ${inr(yesterday?.net_sales ?? 0)} from ${yesterday?.transactions ?? 0} bills${change == null ? "" : ` (${change >= 0 ? "up" : "down"} ${Math.abs(change).toFixed(1)}%)`}; last 7 days ${inr(week?.net_sales ?? 0)} from ${week?.transactions ?? 0} bills; this month ${inr(month?.net_sales ?? 0)} from ${month?.transactions ?? 0} bills.`;
  }

  if (has(question, /sales|revenue|orders|bills|average bill|billing|turnover/)) {
    if (outletName) {
      const periodKey = periodLabel.toLowerCase().startsWith("yesterday") ? "yesterday" : periodLabel.toLowerCase().startsWith("last 7") ? "last_7_days" : periodLabel.toLowerCase().startsWith("this month") ? "this_month" : periodLabel.toLowerCase().startsWith("last 30") ? "last_30_days" : "today";
      const row = snapshot.sales_by_outlet[periodKey]?.find(item => item.outlet === outletName);
      if (row) return `For ${periodLabel}, ${outletName} net sales are ${inr(row.net_sales)} from ${row.transactions} bills. Billed total is ${inr(row.billed_total)}, returns are ${inr(row.returns)}, and average bill value is ${row.average_bill_value == null ? "not available" : inr(row.average_bill_value)}.`;
    }
    return `For ${periodLabel}, net sales are ${inr(sales.net_sales)} from ${sales.transactions} bills. Billed total is ${inr(sales.billed_total)}, returns are ${inr(sales.returns)}, discounts are ${inr(sales.discounts)}, tax is ${inr(sales.tax)}, and average bill value is ${sales.average_bill_value == null ? "not available" : inr(sales.average_bill_value)}.`;
  }

  return `I need a clearer question to answer from RetailIQ data. Ask about sales, profit, COGS, costs, returns, wastage, stock, products, customers, payments, outlet comparison, anomalies or demand for today, yesterday, last 7 days or this month.`;
}
