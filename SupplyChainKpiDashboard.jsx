import React, { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const REGION_DATA = {
  "All Regions": {
    kpis: {
      orders: 48240,
      revenue: 12875000,
      fulfillmentRate: 94.6,
      avgDelay: 1.8,
    },
    shipments: [1800, 2150, 2420, 2310, 2700, 3100, 3360, 3580, 3310, 3790, 4100, 4380],
    products: [
      { name: "Industrial Pumps", units: 12500 },
      { name: "HVAC Units", units: 10480 },
      { name: "Smart Meters", units: 9120 },
      { name: "Steel Valves", units: 7800 },
      { name: "Cable Drums", units: 6540 },
    ],
    status: [
      { name: "Delivered", value: 72 },
      { name: "In Transit", value: 19 },
      { name: "Delayed", value: 9 },
    ],
  },
  GCC: {
    kpis: {
      orders: 26320,
      revenue: 7480000,
      fulfillmentRate: 96.1,
      avgDelay: 1.2,
    },
    shipments: [960, 1120, 1290, 1260, 1480, 1720, 1860, 1930, 1810, 2100, 2280, 2440],
    products: [
      { name: "HVAC Units", units: 6420 },
      { name: "Industrial Pumps", units: 5980 },
      { name: "Smart Meters", units: 5110 },
      { name: "Steel Valves", units: 4290 },
      { name: "Cable Drums", units: 3760 },
    ],
    status: [
      { name: "Delivered", value: 78 },
      { name: "In Transit", value: 16 },
      { name: "Delayed", value: 6 },
    ],
  },
  Levant: {
    kpis: {
      orders: 12880,
      revenue: 3185000,
      fulfillmentRate: 92.4,
      avgDelay: 2.3,
    },
    shipments: [520, 620, 690, 650, 760, 870, 930, 1010, 940, 1080, 1160, 1230],
    products: [
      { name: "Industrial Pumps", units: 3460 },
      { name: "Smart Meters", units: 2920 },
      { name: "Steel Valves", units: 2350 },
      { name: "Cable Drums", units: 1940 },
      { name: "HVAC Units", units: 1810 },
    ],
    status: [
      { name: "Delivered", value: 67 },
      { name: "In Transit", value: 21 },
      { name: "Delayed", value: 12 },
    ],
  },
  "North Africa": {
    kpis: {
      orders: 9040,
      revenue: 2210000,
      fulfillmentRate: 90.8,
      avgDelay: 2.9,
    },
    shipments: [320, 410, 440, 400, 460, 510, 570, 640, 560, 610, 660, 710],
    products: [
      { name: "Industrial Pumps", units: 3060 },
      { name: "HVAC Units", units: 2250 },
      { name: "Smart Meters", units: 1090 },
      { name: "Steel Valves", units: 1160 },
      { name: "Cable Drums", units: 840 },
    ],
    status: [
      { name: "Delivered", value: 61 },
      { name: "In Transit", value: 24 },
      { name: "Delayed", value: 15 },
    ],
  },
};

const MONTHS = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"];
const STATUS_COLORS = {
  Delivered: "#22c55e",
  "In Transit": "#38bdf8",
  Delayed: "#f97316",
};
const PRODUCT_COLORS = ["#38bdf8", "#22c55e", "#a78bfa", "#f97316", "#facc15"];

const STATUS_NAMES = ["Delivered", "In Transit", "Delayed"];

const normalizeHeader = (value) => value.trim().toLowerCase().replace(/[\s_-]+/g, "");

const toNumber = (value, fallback = 0) => {
  const parsed = Number(String(value ?? "").replace(/[$,%]/g, "").trim());
  return Number.isFinite(parsed) ? parsed : fallback;
};

const parseCsv = (text) => {
  const rows = [];
  let field = "";
  let row = [];
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"' && next === '"') {
      field += '"';
      index += 1;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") {
        index += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  const [headers = [], ...dataRows] = rows.filter((item) => item.some((cell) => cell.trim()));
  const normalizedHeaders = headers.map(normalizeHeader);

  return dataRows.map((cells) =>
    normalizedHeaders.reduce((record, header, index) => {
      record[header] = cells[index]?.trim() ?? "";
      return record;
    }, {}),
  );
};

const getField = (row, names, fallback = "") => {
  for (const name of names) {
    const key = normalizeHeader(name);
    if (row[key] !== undefined && row[key] !== "") {
      return row[key];
    }
  }
  return fallback;
};

const isDashboardData = (value) =>
  value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.values(value).every(
    (region) =>
      region?.kpis &&
      Array.isArray(region.shipments) &&
      Array.isArray(region.products) &&
      Array.isArray(region.status),
  );

const aggregateRows = (rows) => {
  const buckets = {};

  const ensureRegion = (region) => {
    if (!buckets[region]) {
      buckets[region] = {
        orders: 0,
        revenue: 0,
        fulfillmentTotal: 0,
        fulfillmentCount: 0,
        delayTotal: 0,
        delayCount: 0,
        shipments: MONTHS.reduce((acc, month) => ({ ...acc, [month]: 0 }), {}),
        products: {},
        status: STATUS_NAMES.reduce((acc, status) => ({ ...acc, [status]: 0 }), {}),
      };
    }
    return buckets[region];
  };

  rows.forEach((rawRow) => {
    const row = Object.fromEntries(Object.entries(rawRow).map(([key, value]) => [normalizeHeader(key), value]));
    const region = String(getField(row, ["region"], "Imported")).trim() || "Imported";
    const month = String(getField(row, ["month", "shipmentMonth"], "")).slice(0, 3);
    const product = String(getField(row, ["product", "productName", "item"], "Other")).trim() || "Other";
    const units = toNumber(getField(row, ["unitsShipped", "units", "shipments", "quantity"], 0));
    const status = STATUS_NAMES.find((name) => name.toLowerCase() === String(getField(row, ["status", "orderStatus"], "")).trim().toLowerCase());
    const orders = toNumber(getField(row, ["orders", "orderCount"], 1));
    const revenue = toNumber(getField(row, ["revenue", "revenueUsd", "sales"], 0));
    const fulfillmentRate = getField(row, ["fulfillmentRate", "fulfillmentRatePct"], "");
    const avgDelay = getField(row, ["avgDelay", "delayDays", "delay"], "");

    [ensureRegion(region), ensureRegion("All Regions")].forEach((bucket) => {
      bucket.orders += orders;
      bucket.revenue += revenue;
      bucket.products[product] = (bucket.products[product] || 0) + units;

      if (MONTHS.includes(month)) {
        bucket.shipments[month] += units;
      }

      if (status) {
        bucket.status[status] += Math.max(orders, 1);
      }

      if (fulfillmentRate !== "") {
        bucket.fulfillmentTotal += toNumber(fulfillmentRate);
        bucket.fulfillmentCount += 1;
      }

      if (avgDelay !== "") {
        bucket.delayTotal += toNumber(avgDelay);
        bucket.delayCount += 1;
      }
    });
  });

  return Object.fromEntries(
    Object.entries(buckets).map(([region, bucket]) => {
      const statusTotal = Object.values(bucket.status).reduce((sum, value) => sum + value, 0) || 1;

      return [
        region,
        {
          kpis: {
            orders: bucket.orders,
            revenue: bucket.revenue,
            fulfillmentRate: bucket.fulfillmentCount ? bucket.fulfillmentTotal / bucket.fulfillmentCount : 0,
            avgDelay: bucket.delayCount ? bucket.delayTotal / bucket.delayCount : 0,
          },
          shipments: MONTHS.map((month) => bucket.shipments[month]),
          products: Object.entries(bucket.products)
            .map(([name, units]) => ({ name, units }))
            .sort((a, b) => b.units - a.units)
            .slice(0, 5),
          status: STATUS_NAMES.map((name) => ({
            name,
            value: Math.round((bucket.status[name] / statusTotal) * 100),
          })),
        },
      ];
    }),
  );
};

const parseImportFile = (file, text) => {
  const isJson = file.name.toLowerCase().endsWith(".json");
  const parsed = isJson ? JSON.parse(text) : parseCsv(text);
  const importedData = isDashboardData(parsed) ? parsed : Array.isArray(parsed) ? aggregateRows(parsed) : null;

  if (importedData && Object.keys(importedData).length) {
    return importedData;
  }

  throw new Error("Import file has no usable rows.");
};

const formatCompact = (value) =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);

function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    let frameId;
    const startTime = performance.now();

    const tick = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(target * eased);

      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target, duration]);

  return value;
}

function KpiCard({ label, value, formatter, tone, trend, helper }) {
  const animatedValue = useCountUp(value);

  return (
    <div className="group rounded-lg border border-slate-800/80 bg-slate-900/80 p-5 shadow-xl shadow-black/10 transition duration-300 hover:-translate-y-0.5 hover:border-slate-700 hover:bg-slate-900">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-400">{label}</p>
          <p className="mt-3 text-3xl font-semibold tracking-normal text-white">
            {formatter(animatedValue)}
          </p>
        </div>
        <span className={`h-2.5 w-2.5 rounded-full shadow-lg ${tone}`} />
      </div>
      <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
        <span className="font-medium text-emerald-300">{trend}</span>
        <span className="text-slate-500">{helper}</span>
      </div>
    </div>
  );
}

function ChartPanel({ title, subtitle, children, className = "" }) {
  return (
    <section className={`rounded-lg border border-slate-800/80 bg-slate-900/80 p-5 shadow-xl shadow-black/10 ${className}`}>
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <h2 className="text-base font-semibold tracking-normal text-slate-100">{title}</h2>
        {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
      </div>
      <div className="mt-5 h-[22rem]">{children}</div>
    </section>
  );
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 text-sm shadow-2xl">
      {label && <p className="font-medium text-slate-200">{label}</p>}
      {payload.map((item) => (
        <p key={item.dataKey || item.name} className="mt-1 text-slate-300">
          <span style={{ color: item.color }}>{item.name}: </span>
          {formatCompact(item.value)}
        </p>
      ))}
    </div>
  );
}

export default function SupplyChainKpiDashboard() {
  const [region, setRegion] = useState("All Regions");
  const [dashboardData, setDashboardData] = useState(REGION_DATA);
  const [importMeta, setImportMeta] = useState({ fileName: "", error: "" });
  const [showDataLabels, setShowDataLabels] = useState(false);
  const regionOptions = useMemo(() => {
    const regions = Object.keys(dashboardData);
    return regions.includes("All Regions")
      ? ["All Regions", ...regions.filter((item) => item !== "All Regions").sort()]
      : regions.sort();
  }, [dashboardData]);
  const data = dashboardData[region] || dashboardData[regionOptions[0]];

  useEffect(() => {
    if (!dashboardData[region] && regionOptions.length) {
      setRegion(regionOptions[0]);
    }
  }, [dashboardData, region, regionOptions]);

  const handleImport = async (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    try {
      const text = await file.text();
      const importedData = parseImportFile(file, text);
      setDashboardData(importedData);
      setRegion(importedData["All Regions"] ? "All Regions" : Object.keys(importedData)[0]);
      setImportMeta({ fileName: file.name, error: "" });
    } catch (error) {
      setImportMeta({
        fileName: "",
        error: error instanceof Error ? error.message : "Could not import file.",
      });
    } finally {
      event.target.value = "";
    }
  };

  const resetMockData = () => {
    setDashboardData(REGION_DATA);
    setRegion("All Regions");
    setImportMeta({ fileName: "", error: "" });
  };

  const shipmentData = useMemo(
    () =>
      data.shipments.map((shipments, index) => ({
        month: MONTHS[index],
        shipments,
      })),
    [data.shipments],
  );

  return (
    <main className="min-h-screen bg-[#070b14] px-4 py-6 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="rounded-lg border border-slate-800/80 bg-slate-950/70 p-5 shadow-2xl shadow-black/20 md:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-cyan-300">Supply Chain Control Tower</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-normal text-white md:text-4xl">
              Supply Chain KPI Dashboard
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
              Monitor fulfillment health, shipment volume, product movement, and status risk across regions.
            </p>
            {(importMeta.fileName || importMeta.error) && (
              <p className={`mt-3 text-sm ${importMeta.error ? "text-orange-300" : "text-emerald-300"}`}>
                {importMeta.error || `Imported: ${importMeta.fileName}`}
              </p>
            )}
          </div>

          <div className="flex w-full flex-col gap-3 lg:w-auto lg:items-end">
            <div className="flex w-full flex-col gap-3 sm:flex-row md:justify-end">
              <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-4 py-2.5 text-sm font-semibold text-cyan-100 shadow-lg shadow-cyan-950/20 transition hover:bg-cyan-400/20">
                Import CSV / JSON
                <input type="file" accept=".csv,.json,application/json,text/csv" onChange={handleImport} className="sr-only" />
              </label>
              <button
                type="button"
                onClick={() => setShowDataLabels((current) => !current)}
                className={`rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
                  showDataLabels
                    ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-100"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500 hover:bg-slate-800"
                }`}
              >
                Data Labels {showDataLabels ? "On" : "Off"}
              </button>
              <button
                type="button"
                onClick={resetMockData}
                className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
              >
                Reset Mock Data
              </button>
            </div>

            <label className="flex w-full max-w-xs flex-col gap-2 text-sm font-medium text-slate-300">
              Region
              <select
                value={region}
                onChange={(event) => setRegion(event.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-slate-100 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/25"
              >
                {regionOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </div>
          </div>
        </header>

        <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label="Total Orders" value={data.kpis.orders} formatter={(value) => Math.round(value).toLocaleString("en-US")} tone="bg-cyan-300 shadow-cyan-300/30" trend="+8.4%" helper="vs last period" />
          <KpiCard label="Revenue (USD)" value={data.kpis.revenue} formatter={formatCurrency} tone="bg-emerald-400 shadow-emerald-400/30" trend="+12.1%" helper="gross booked" />
          <KpiCard label="Fulfillment Rate (%)" value={data.kpis.fulfillmentRate} formatter={(value) => `${value.toFixed(1)}%`} tone="bg-violet-400 shadow-violet-400/30" trend="+2.6 pts" helper="service level" />
          <KpiCard label="Avg Delay (Days)" value={data.kpis.avgDelay} formatter={(value) => value.toFixed(1)} tone="bg-orange-400 shadow-orange-400/30" trend="-0.4 days" helper="lower is better" />
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-3">
          <ChartPanel title="Monthly Shipment Volume" subtitle="Last 12 months" className="xl:col-span-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={shipmentData} margin={{ top: showDataLabels ? 28 : 10, right: 18, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="shipmentGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={formatCompact} />
                <Tooltip content={<CustomTooltip />} cursor={{ stroke: "#334155", strokeWidth: 1 }} />
                <Area
                  type="monotone"
                  dataKey="shipments"
                  name="Shipments"
                  stroke="#22d3ee"
                  strokeWidth={3}
                  fill="url(#shipmentGradient)"
                  animationDuration={700}
                  animationEasing="ease-out"
                >
                  {showDataLabels && (
                    <LabelList
                      dataKey="shipments"
                      position="top"
                      formatter={formatCompact}
                      fill="#cbd5e1"
                      fontSize={11}
                    />
                  )}
                </Area>
              </AreaChart>
            </ResponsiveContainer>
          </ChartPanel>

          <ChartPanel title="Order Status Split" subtitle="Current orders">
            <div className="flex h-full flex-col">
              <div className="min-h-0 flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart margin={{ top: 8, right: 24, bottom: 8, left: 24 }}>
                    <Tooltip content={<CustomTooltip />} />
                    <Pie
                      data={data.status}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="48%"
                      innerRadius={showDataLabels ? "42%" : "58%"}
                      outerRadius={showDataLabels ? "62%" : "78%"}
                      paddingAngle={3}
                      animationDuration={650}
                      animationEasing="ease-out"
                      label={showDataLabels ? ({ name, value }) => `${name}: ${value}%` : false}
                      labelLine={showDataLabels}
                    >
                      {data.status.map((entry) => (
                        <Cell key={entry.name} fill={STATUS_COLORS[entry.name]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid shrink-0 grid-cols-3 gap-2 pt-3 text-center text-xs text-slate-400">
                {data.status.map((item) => (
                  <div key={item.name}>
                    <div className="mx-auto mb-1 h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[item.name] }} />
                    <span>{item.name}</span>
                    <p className="mt-1 font-semibold text-slate-100">{item.value}%</p>
                  </div>
                ))}
              </div>
            </div>
          </ChartPanel>
        </section>

        <section className="mt-6">
          <ChartPanel title="Top 5 Products by Units Shipped" subtitle="Ranked by volume">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.products} layout="vertical" margin={{ top: 4, right: 18, left: 30, bottom: 4 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={formatCompact} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={120}
                  tick={{ fill: "#cbd5e1", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(15, 23, 42, 0.75)" }} />
                <Bar
                  dataKey="units"
                  name="Units"
                  radius={[0, 6, 6, 0]}
                  animationDuration={650}
                  animationEasing="ease-out"
                >
                  {data.products.map((entry, index) => (
                    <Cell key={entry.name} fill={PRODUCT_COLORS[index % PRODUCT_COLORS.length]} />
                  ))}
                  {showDataLabels && (
                    <LabelList
                      dataKey="units"
                      position="right"
                      formatter={formatCompact}
                      fill="#cbd5e1"
                      fontSize={12}
                    />
                  )}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartPanel>
        </section>
      </div>
    </main>
  );
}
