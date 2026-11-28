import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  Calendar,
  Filter,
  Package,
  TrendingDown,
  DollarSign,
  Layers,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { partService } from "../../services/partService";
import { Button, Badge, Alert, Loader } from "../../components/ui";

export const ConsumptionReport = () => {
  const getDefaultDates = () => {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - 30);
    return {
      from: from.toISOString().split("T")[0],
      to: to.toISOString().split("T")[0],
    };
  };

  const initialDates = getDefaultDates();
  const [from, setFrom] = useState(initialDates.from);
  const [to, setTo] = useState(initialDates.to);
  const [reportData, setReportData] = useState({ items: [], totals: {} });
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await partService.getConsumptionReport({ from, to });
      const data = res?.data || res || { items: [], totals: {} };
      setReportData(data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to load consumption report. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleDownloadCsv = async () => {
    try {
      setDownloading(true);
      const blobData = await partService.getConsumptionReport({
        from,
        to,
        format: "csv",
      });
      const url = window.URL.createObjectURL(new Blob([blobData]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `parts-consumption-${from}-to-${to}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError("Failed to export CSV. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  const setQuickRange = (days) => {
    const end = new Date();
    const start = new Date();
    if (days === "month") {
      start.setDate(1);
    } else {
      start.setDate(start.getDate() - days);
    }
    setFrom(start.toISOString().split("T")[0]);
    setTo(end.toISOString().split("T")[0]);
  };

  const filteredItems = (reportData.items || []).filter((item) => {
    const matchesSearch =
      !search ||
      item.partName.toLowerCase().includes(search.toLowerCase()) ||
      item.partCode.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = !categoryFilter || item.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const categories = Array.from(
    new Set((reportData.items || []).map((i) => i.category).filter(Boolean)),
  );

  return (
    <div className="p-4 sm:p-4 lg:p-5 space-y-4 mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/inventory"
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            title="Back to Inventory"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <Layers className="w-6 h-6 text-indigo-600" />
              Parts Consumption Report
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Track total parts dispatched and consumed across field service
              jobs
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={fetchReport}
            disabled={loading}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            variant="primary"
            onClick={handleDownloadCsv}
            disabled={
              downloading || loading || (reportData.items || []).length === 0
            }
            className="flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            {downloading ? "Exporting..." : "Export CSV"}
          </Button>
        </div>
      </div>
      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Date Range:
              </span>
            </div>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="text-sm px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
            <span className="text-slate-500 dark:text-slate-400 text-sm">to</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="text-sm px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 p-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setQuickRange(7)}
              className="px-2.5 py-1 rounded hover:bg-white hover:shadow-xs text-slate-600 dark:text-slate-300 font-medium transition-all"
            >
              Last 7d
            </button>
            <button
              type="button"
              onClick={() => setQuickRange(30)}
              className="px-2.5 py-1 rounded hover:bg-white hover:shadow-xs text-slate-600 dark:text-slate-300 font-medium transition-all"
            >
              Last 30d
            </button>
            <button
              type="button"
              onClick={() => setQuickRange("month")}
              className="px-2.5 py-1 rounded hover:bg-white hover:shadow-xs text-slate-600 dark:text-slate-300 font-medium transition-all"
            >
              This Month
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex-1 min-w-[200px]">
            <input
              type="text"
              placeholder="Filter by part code or name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-sm px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>
          {categories.length > 0 && (
            <div className="min-w-[160px]">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full text-sm px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none bg-white dark:bg-slate-900"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 flex items-center justify-center shrink-0">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Distinct Parts
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {reportData.totals?.totalItems || 0}
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center shrink-0">
            <TrendingDown className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Units Consumed
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {reportData.totals?.totalQuantityOut != null
                ? Number(reportData.totals.totalQuantityOut).toLocaleString()
                : 0}
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Revenue
            </p>
            <p className="text-2xl font-bold text-emerald-600 mt-0.5">
              ₹
              {(reportData.totals?.totalSellingValue || 0).toLocaleString(
                undefined,
                { minimumFractionDigits: 2, maximumFractionDigits: 2 },
              )}
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Part Cost
            </p>
            <p className="text-2xl font-bold text-purple-600 mt-0.5">
              ₹
              {(reportData.totals?.totalCostValue || 0).toLocaleString(
                undefined,
                { minimumFractionDigits: 2, maximumFractionDigits: 2 },
              )}
            </p>
          </div>
        </div>
      </div>
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-12 flex justify-center items-center">
            <Loader text="Generating consumption breakdown..." />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-10 text-center">
            <Package className="w-12 h-12 text-slate-700 dark:text-slate-200 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
              No parts consumed
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
              No parts have been recorded as used in field jobs within the
              selected date range.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Part</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4 text-right">Units Consumed</th>
                  <th className="py-3.5 px-4 text-right">Job Count</th>
                  <th className="py-3.5 px-4 text-right">Selling Price</th>
                  <th className="py-3.5 px-4 text-right">Total Revenue</th>
                  <th className="py-3.5 px-4 text-right">Total Cost</th>
                  <th className="py-3.5 px-4 text-right">In Stock</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredItems.map((item) => (
                  <tr
                    key={item.partId}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-white">
                        {item.partName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {item.partCode}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant="secondary" className="text-xs">
                        {item.category}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-slate-900 dark:text-white">
                      {item.totalQuantityOut}{" "}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        {item.unit}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-600 dark:text-slate-300">
                      {item.usageCount}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-700 dark:text-slate-200">
                      ₹{(item.sellingPrice || 0).toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium text-emerald-600">
                      ₹
                      {(item.totalSellingValue || 0).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-600 dark:text-slate-300">
                      ₹
                      {(item.totalCostValue || 0).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <span
                        className={`font-mono text-xs font-semibold px-2 py-0.5 rounded-full ${
                          item.currentStock <= 5
                            ? "bg-red-50 text-red-600"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {item.currentStock} {item.unit}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <Link
                        to={`/inventory/${item.partId}`}
                        className="text-xs text-indigo-600 hover:text-indigo-800 font-medium hover:underline"
                      >
                        Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ConsumptionReport;
