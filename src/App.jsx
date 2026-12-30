
import { useEffect, useMemo, useState } from "react";
import { validateIdentifier } from "./validator";

const STORAGE_KEY = "filesure_validation_history";

function loadHistory() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function StatCard({ title, value, subtitle, icon, color = "navy" }) {
  const styles = {
    navy: "bg-blue-50 text-blue-900",
    green: "bg-emerald-50 text-emerald-700",
    red: "bg-red-50 text-red-700",
    amber: "bg-amber-50 text-amber-700",
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition">
      <div className="flex justify-between items-center">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${styles[color]}`}>
          {icon}
        </div>
      </div>
      <p className="text-3xl font-bold text-[#102746] mt-4">{value}</p>
      <p className="text-xs text-slate-400 mt-2">{subtitle}</p>
    </div>
  );
}

function App() {
  const [page, setPage] = useState("checker");
  const [input, setInput] = useState("");
  const [results, setResults] = useState(null);
  const [history, setHistory] = useState(loadHistory);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const identifiersCount = input
    .split(/\r?\n/)
    .filter((item) => item.trim() !== "").length;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch (error) {
      console.error("Unable to save validation history:", error);
    }
  }, [history]);

  const validCount = results
    ? results.filter((item) => item.valid).length
    : 0;

  const invalidCount = results
    ? results.filter((item) => !item.valid).length
    : 0;

  const duplicateCount = results
    ? results.filter((item) => item.isDuplicate).length
    : 0;

  const totalIdentifiers = history.reduce(
    (sum, batch) => sum + batch.total, 0
  );

  const totalValid = history.reduce(
    (sum, batch) => sum + batch.valid, 0
  );

  const totalInvalid = history.reduce(
    (sum, batch) => sum + batch.invalid, 0
  );

  const filteredResults = useMemo(() => {
    if (!results) return [];

    return results.filter((item) => {
      const matchesSearch = item.identifier
        .toLowerCase()
        .includes(search.toLowerCase());

      const matchesFilter =
        filter === "all" ||
        (filter === "valid" && item.valid) ||
        (filter === "invalid" && !item.valid) ||
        (filter === "duplicate" && item.isDuplicate);

      return matchesSearch && matchesFilter;
    });
  }, [results, search, filter]);

  // CSV EXPORT FUNCTION
  const handleExportCSV = () => {
    if (!filteredResults.length) {
      alert("There are no records to export.");
      return;
    }

    const headers = [
      "Identifier",
      "Type",
      "Validation Status",
      "Company Type",
      "Listing Status",
      "State",
      "Incorporation Year",
      "Duplicate",
      "Message",
    ];

    const rows = filteredResults.map((item) => [
      item.identifier,
      item.type,
      item.valid ? "Valid" : "Invalid",
      item.companyType || "",
      item.listingStatus || "",
      item.state || "",
      item.incorporationYear || "",
      item.isDuplicate ? "Yes" : "No",
      item.message || "",
    ]);

    // Escape commas, quotes and line breaks safely.
    const escapeCSV = (value) => {
      let text = String(value ?? "");

      // Prevent spreadsheet formula injection.
      if (/^[\s]*[=+\-@]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    };

    const csvContent = [
      headers.map(escapeCSV).join(","),
      ...rows.map((row) => row.map(escapeCSV).join(",")),
    ].join("\r\n");

    // BOM helps Excel recognize UTF-8.
    const blob = new Blob(
      ["\uFEFF" + csvContent],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `FileSure_Results_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  const handleValidate = () => {
    const identifiers = input
      .split(/\r?\n/)
      .map((item) => item.trim().toUpperCase())
      .filter(Boolean);

    if (!identifiers.length) {
      alert("Please enter at least one CIN or LLPIN.");
      return;
    }

    const seen = new Set();

    const output = identifiers.map((item) => {
      const normalized = item.replace(/[\s-]/g, "");
      const isDuplicate = seen.has(normalized);

      seen.add(normalized);

      return {
        ...validateIdentifier(item),
        isDuplicate,
      };
    });

    const valid = output.filter((item) => item.valid).length;
    const invalid = output.length - valid;

    const batch = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: new Date().toISOString(),
      total: output.length,
      valid,
      invalid,
      duplicates: output.filter((item) => item.isDuplicate).length,
      results: output,
    };

    setResults(output);
    setSearch("");
    setFilter("all");
    setHistory((previous) => [batch, ...previous]);
  };

  const handleClear = () => {
    setInput("");
    setResults(null);
    setSearch("");
    setFilter("all");
  };

  const handleSample = () => {
    setInput(
      "U72900MH2020PTC123456\nL22210MH1995PLC084781\nAAA-1234\nINVALID123\nU72900XX2020PTC123456"
    );
    setResults(null);
    setSearch("");
    setFilter("all");
  };

  const openBatch = (batch) => {
    setResults(batch.results);
    setInput(
      batch.results.map((item) => item.identifier).join("\n")
    );
    setSearch("");
    setFilter("all");
    setPage("checker");
  };

  const deleteBatch = (id) => {
    if (!window.confirm("Are you sure you want to delete this batch?")) {
      return;
    }

    setHistory((previous) =>
      previous.filter((batch) => batch.id !== id)
    );
  };

  const formatDate = (date) =>
    new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });

  const navItems = [
    { id: "overview", icon: "▦", label: "Overview" },
    { id: "checker", icon: "✓", label: "CIN Checker" },
    { id: "history", icon: "▤", label: "Validation History" },
  ];

  const pageTitles = {
    overview: "Overview",
    checker: "CIN & LLPIN Checker",
    history: "Validation History",
  };

  const filters = [
    { id: "all", label: "All", count: results?.length || 0 },
    { id: "valid", label: "Valid", count: validCount },
    { id: "invalid", label: "Invalid", count: invalidCount },
    { id: "duplicate", label: "Duplicates", count: duplicateCount },
  ];

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-slate-800">

      {/* SIDEBAR */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-[250px] bg-[#102746] text-white flex-col z-30">
        <div className="h-[88px] px-7 flex items-center gap-3 border-b border-white/10">
          <div className="w-11 h-11 rounded-xl bg-white text-[#102746] flex items-center justify-center text-2xl font-black">
            F
          </div>
          <div>
            <h1 className="text-xl font-bold">FileSure</h1>
            <p className="text-[11px] text-blue-200">
              Enterprise Verification
            </p>
          </div>
        </div>

        <div className="px-5 pt-9">
          <p className="text-[10px] font-bold tracking-[2px] text-blue-300 mb-4">
            WORKSPACE
          </p>

          <div className="space-y-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setPage(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-medium transition ${
                  page === item.id
                    ? "bg-white text-[#102746] shadow-lg"
                    : "text-blue-100 hover:bg-white/10"
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-auto p-5">
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs font-semibold">
              FileSure Verification
            </p>
            <p className="text-[11px] text-blue-200 mt-2 leading-relaxed">
              Validate company identifiers with a structured workspace.
            </p>
          </div>
          <p className="text-[10px] text-blue-300 mt-5 text-center">
            FILESURE © 2026
          </p>
        </div>
      </aside>

      {/* MAIN */}
      <div className="lg:ml-[250px] min-h-screen">

        <header className="min-h-[76px] bg-white border-b border-slate-200 flex flex-wrap items-center justify-between px-5 md:px-9 py-3 gap-3">
          <div>
            <p className="text-xs text-slate-400 mb-1">
              Workspace / {pageTitles[page]}
            </p>
            <h2 className="text-lg font-bold text-[#102746]">
              {pageTitles[page]}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 px-3 py-2 rounded-lg">
              ● System Ready
            </span>
            <div className="w-10 h-10 rounded-full bg-[#E9EFF8] text-[#102746] flex items-center justify-center font-bold">
              F
            </div>
          </div>

          <div className="flex lg:hidden w-full gap-2 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setPage(item.id)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  page === item.id
                    ? "bg-[#102746] text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        <main className="max-w-[1500px] mx-auto px-5 md:px-9 py-9 md:py-12">

          {/* OVERVIEW */}
          {page === "overview" && (
            <section>
              <p className="text-xs font-bold tracking-widest text-blue-700 uppercase mb-3">
                Dashboard
              </p>
              <h1 className="text-3xl md:text-4xl font-bold text-[#102746]">
                Welcome to FileSure
              </h1>
              <p className="text-slate-500 mt-3">
                Your company identification verification workspace.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mt-9">
                <StatCard title="Total Validations" value={history.length} subtitle="Completed batches" icon="▤" color="navy" />
                <StatCard title="Identifiers Checked" value={totalIdentifiers} subtitle="Across all batches" icon="#" color="navy" />
                <StatCard title="Valid Formats" value={totalValid} subtitle="Structurally valid" icon="✓" color="green" />
                <StatCard title="Invalid Formats" value={totalInvalid} subtitle="Require attention" icon="!" color="red" />
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mt-8">
                <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm">
                  <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                    <div>
                      <h3 className="font-bold text-[#102746] text-lg">Recent Activity</h3>
                      <p className="text-sm text-slate-500 mt-1">Your latest validation batches</p>
                    </div>
                    <button onClick={() => setPage("history")} className="text-sm text-blue-700 font-semibold">
                      View all →
                    </button>
                  </div>

                  {history.length === 0 ? (
                    <div className="p-12 text-center">
                      <p className="font-semibold text-slate-700">No validation activity yet</p>
                      <p className="text-sm text-slate-400 mt-2">Run your first validation to see activity here.</p>
                      <button onClick={() => setPage("checker")} className="mt-5 bg-[#102746] text-white px-5 py-3 rounded-lg text-sm font-semibold">
                        Start validating
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {history.slice(0, 5).map((batch) => (
                        <div key={batch.id} className="p-5 flex flex-wrap justify-between items-center gap-4">
                          <div>
                            <p className="font-semibold text-[#102746]">Validation batch</p>
                            <p className="text-xs text-slate-400 mt-1">{formatDate(batch.date)}</p>
                          </div>
                          <div className="flex items-center gap-4 text-sm">
                            <span>{batch.total} total</span>
                            <span className="text-emerald-700 font-semibold">{batch.valid} valid</span>
                            <button onClick={() => openBatch(batch)} className="text-blue-700 font-semibold">
                              View →
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-[#102746] rounded-2xl p-7 text-white">
                  <p className="text-xs text-blue-200 font-bold tracking-widest">QUICK ACTION</p>
                  <h3 className="text-2xl font-bold mt-5">Verify your company identifiers</h3>
                  <p className="text-sm text-blue-100 mt-4 leading-relaxed">
                    Enter multiple CINs and LLPINs and get structured format validation results.
                  </p>
                  <button onClick={() => { handleClear(); setPage("checker"); }} className="mt-7 w-full bg-white text-[#102746] rounded-xl py-3 font-semibold text-sm hover:bg-blue-50">
                    Open CIN Checker →
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* CIN CHECKER */}
          {page === "checker" && (
            <section>
              <div className="mb-9">
                <p className="text-xs font-bold tracking-widest text-blue-700 uppercase mb-3">
                  Company Intelligence
                </p>
                <h1 className="text-3xl md:text-4xl font-bold text-[#102746]">
                  Company Verification
                </h1>
                <p className="text-slate-500 mt-3 max-w-2xl leading-relaxed">
                  Validate Indian companies and LLPs in bulk. Extract identification details and identify invalid or duplicate records.
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm">
                <div className="px-6 md:px-8 py-6 border-b border-slate-100 flex flex-wrap justify-between items-center gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-[#102746]">Bulk Validation</h3>
                    <p className="text-sm text-slate-500 mt-1">Enter multiple company identification numbers.</p>
                  </div>
                  <button onClick={handleSample} className="text-sm font-semibold text-blue-700 hover:text-blue-900">
                    Load sample data →
                  </button>
                </div>

                <div className="p-6 md:p-8">
                  <div className="flex justify-between items-center mb-3">
                    <label className="text-sm font-semibold text-slate-700">CIN / LLPIN identifiers</label>
                    <span className="text-xs text-slate-400">One identifier per line</span>
                  </div>

                  <textarea
                    value={input}
                    onChange={(e) => { setInput(e.target.value); setResults(null); }}
                    placeholder={"Paste your identifiers here...\n\nU72900MH2020PTC123456\nAAA-1234"}
                    className="w-full min-h-[190px] bg-[#F8FAFC] border border-slate-200 rounded-xl p-5 text-sm font-mono leading-7 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 focus:bg-white transition resize-y"
                  />

                  <div className="flex flex-col sm:flex-row justify-between items-center gap-5 mt-5">
                    <span className="text-sm text-slate-500">
                      <strong className="text-slate-800">{identifiersCount}</strong> identifiers entered
                    </span>
                    <div className="flex gap-3 w-full sm:w-auto">
                      <button onClick={handleClear} disabled={!input && !results} className="flex-1 sm:flex-none px-6 py-3 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40">
                        Clear All
                      </button>
                      <button onClick={handleValidate} className="flex-1 sm:flex-none px-7 py-3 rounded-xl bg-[#102746] text-white text-sm font-semibold hover:bg-[#1B3D68]">
                        Validate Identifiers →
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {results && (
                <section className="mt-10">
                  <div className="flex flex-wrap justify-between items-end gap-4 mb-6">
                    <div>
                      <p className="text-xs font-bold tracking-widest text-blue-700 uppercase mb-2">Analysis Overview</p>
                      <h2 className="text-2xl font-bold text-[#102746]">Validation Results</h2>
                    </div>
                    <span className="text-sm text-slate-500">{results.length} records processed</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-7">
                    <StatCard title="Total Checked" value={results.length} subtitle="Submitted records" icon="#" color="navy" />
                    <StatCard title="Valid Formats" value={validCount} subtitle="Structurally valid" icon="✓" color="green" />
                    <StatCard title="Invalid Formats" value={invalidCount} subtitle="Require attention" icon="!" color="red" />
                    <StatCard title="Duplicates" value={duplicateCount} subtitle="Repeated identifiers" icon="↻" color="amber" />
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-slate-100">
                      <div className="flex flex-wrap justify-between items-center gap-3">
                        <div>
                          <h3 className="text-lg font-bold text-[#102746]">Identifier Details</h3>
                          <p className="text-sm text-slate-500 mt-1">Search, filter and export validation results.</p>
                        </div>

                        <button
                          onClick={handleExportCSV}
                          disabled={filteredResults.length === 0}
                          className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white px-5 py-3 rounded-xl text-sm font-semibold transition"
                        >
                          <span>↓</span>
                          Export CSV ({filteredResults.length})
                        </button>
                      </div>

                      <div className="mt-5 flex flex-col md:flex-row gap-3">
                        <input
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search CIN or LLPIN..."
                          className="flex-1 border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-blue-500"
                        />

                        <div className="flex flex-wrap gap-2">
                          {filters.map((item) => (
                            <button
                              key={item.id}
                              onClick={() => setFilter(item.id)}
                              className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                                filter === item.id
                                  ? "bg-[#102746] text-white"
                                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                              }`}
                            >
                              {item.label} ({item.count})
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[1000px] text-left">
                        <thead className="bg-[#F4F7FB] text-slate-600">
                          <tr>
                            {["#", "Identifier", "Type", "Validation", "Company Type", "Listing", "State", "Year"].map((heading) => (
                              <th key={heading} className="px-5 py-4 text-xs font-bold uppercase tracking-wider">{heading}</th>
                            ))}
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                          {filteredResults.map((result, index) => (
                            <tr key={`${result.identifier}-${index}`} className="hover:bg-blue-50/40">
                              <td className="px-5 py-5 text-sm text-slate-400">{index + 1}</td>
                              <td className="px-5 py-5 font-mono text-xs font-semibold text-[#102746]">{result.identifier}</td>
                              <td className="px-5 py-5 text-sm">{result.type}</td>
                              <td className="px-5 py-5">
                                <div className="flex flex-col items-start gap-2">
                                  <span className={`px-3 py-1.5 rounded-full text-xs font-semibold ${result.valid ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                                    {result.valid ? "✓ Valid format" : "✕ Invalid"}
                                  </span>
                                  {result.isDuplicate && (
                                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">Duplicate</span>
                                  )}
                                  {!result.valid && <p className="text-xs text-red-600 max-w-52">{result.message}</p>}
                                </div>
                              </td>
                              <td className="px-5 py-5 text-sm">
                                {result.companyType || "—"}
                                {result.warning && <p className="text-xs text-amber-700 mt-1">{result.warning}</p>}
                              </td>
                              <td className="px-5 py-5 text-sm">{result.listingStatus || "—"}</td>
                              <td className="px-5 py-5 text-sm">{result.state || "—"}</td>
                              <td className="px-5 py-5 text-sm">{result.incorporationYear || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {filteredResults.length === 0 && (
                      <div className="p-10 text-center text-sm text-slate-500">No matching records found.</div>
                    )}

                    <div className="px-6 py-4 bg-slate-50 border-t border-slate-100">
                      <p className="text-xs text-slate-500">
                        Showing {filteredResults.length} of {results.length} records.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 p-4 bg-blue-50 border border-blue-100 rounded-xl">
                    <p className="text-xs text-blue-900 leading-relaxed">
                      Results validate identifier structure only. They do not independently confirm MCA registration, company existence or active status.
                    </p>
                  </div>
                </section>
              )}
            </section>
          )}

          {/* VALIDATION HISTORY */}
          {page === "history" && (
            <section>
              <p className="text-xs font-bold tracking-widest text-blue-700 uppercase mb-3">Records Management</p>
              <h1 className="text-3xl md:text-4xl font-bold text-[#102746]">Validation History</h1>
              <p className="text-slate-500 mt-3">Review and reopen your previous validation batches.</p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mt-9 mb-8">
                <StatCard title="Total Batches" value={history.length} subtitle="Saved validation sessions" icon="▤" color="navy" />
                <StatCard title="Identifiers Checked" value={totalIdentifiers} subtitle="Across saved batches" icon="#" color="green" />
                <StatCard title="Invalid Records" value={totalInvalid} subtitle="Across saved batches" icon="!" color="red" />
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="p-6 border-b border-slate-100">
                  <h3 className="text-lg font-bold text-[#102746]">Previous Validation Batches</h3>
                  <p className="text-sm text-slate-500 mt-1">Your validation records are stored in this browser.</p>
                </div>

                {history.length === 0 ? (
                  <div className="p-14 text-center">
                    <h3 className="font-semibold text-slate-700">No history available</h3>
                    <p className="text-sm text-slate-400 mt-2">Your completed validation batches will appear here.</p>
                    <button onClick={() => setPage("checker")} className="mt-5 bg-[#102746] text-white px-6 py-3 rounded-xl text-sm font-semibold">
                      Start validation →
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[700px] text-left">
                      <thead className="bg-slate-50 text-slate-500">
                        <tr>
                          {["Date", "Total", "Valid", "Invalid", "Duplicates", "Actions"].map((heading) => (
                            <th key={heading} className="px-6 py-4 text-xs uppercase font-bold">{heading}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {history.map((batch) => (
                          <tr key={batch.id} className="hover:bg-slate-50">
                            <td className="px-6 py-5 text-sm text-slate-600">{formatDate(batch.date)}</td>
                            <td className="px-6 py-5 font-semibold">{batch.total}</td>
                            <td className="px-6 py-5 text-emerald-700 font-semibold">{batch.valid}</td>
                            <td className="px-6 py-5 text-red-600 font-semibold">{batch.invalid}</td>
                            <td className="px-6 py-5 text-amber-600 font-semibold">{batch.duplicates}</td>
                            <td className="px-6 py-5">
                              <div className="flex items-center gap-4">
                                <button onClick={() => openBatch(batch)} className="text-sm text-blue-700 font-semibold hover:text-blue-900">View results</button>
                                <button onClick={() => deleteBatch(batch.id)} className="text-sm text-red-500 hover:text-red-700">Delete</button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <p className="text-xs text-slate-400 mt-5">
                History is stored locally in this browser and is not synchronized between devices.
              </p>
            </section>
          )}

        </main>

        <footer className="border-t border-slate-200 bg-white px-5 md:px-9 py-6 mt-12">
          <div className="max-w-[1500px] mx-auto flex flex-wrap justify-between items-center gap-3">
            <div>
              <p className="font-bold text-[#102746]">FileSure</p>
              <p className="text-xs text-slate-400 mt-1">Company Intelligence Platform</p>
            </div>
            <p className="text-xs text-slate-400">
              © {new Date().getFullYear()} FileSure. All rights reserved.
            </p>
          </div>
        </footer>

      </div>
    </div>
  );
}

export default App;
