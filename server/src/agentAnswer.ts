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

  return lines.join("\n");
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
