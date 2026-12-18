'use client';

import { useState } from 'react';
import Link from 'next/link';
import MonthSummaryCard from '@/components/summary/MonthSummaryCard';
import ReadingBreakdown from '@/components/summary/ReadingBreakdown';
import {
  ArrowLeft,
  Award,
  Calendar,
  CalendarRange,
  Loader,
  Search,
} from 'lucide-react';

interface BreakdownItem {
  _id: {
    type: string;
    name: string;
  };
  totalCount: number;
  nameArabic?: string;
}

interface RangeEntry {
  _id?: string;
  type: string;
  name: string;
  nameArabic?: string;
  count: number;
  notes?: string;
}

interface RangeDayLog {
  _id?: string;
  date: string;
  hijriDay?: number;
  hijriMonthName?: string;
  hijriYear?: number;
  isDayComplete?: boolean;
  entries: RangeEntry[];
}

interface RangeSummaryResponse {
  from: string;
  to: string;
  breakdown: BreakdownItem[];
  stats: {
    daysLogged: number;
    totalEntries: number;
    completeDays: number;
  };
  logs: RangeDayLog[];
}

function getTodayStr(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
      new Date()
    );
  } catch {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}

function getTypeEmoji(type: string): string {
  switch (type) {
    case 'Surah':
    case 'Quran Pages':
    case 'Juz':
      return '📖';
    case 'Dhikr':
      return '📿';
    case 'Dua':
      return '🤲';
    case 'Salah':
      return '🕌';
    case 'Tahajjud':
      return '✨';
    default:
      return '✍️';
  }
}

function formatDateLabel(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  return dateObj
    .toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
    .toLowerCase();
}

export default function HistoryRangePage() {
  const todayStr = getTodayStr();
  const monthStartStr = `${todayStr.slice(0, 7)}-01`;

  const [fromDate, setFromDate] = useState<string>(monthStartStr);
  const [toDate, setToDate] = useState<string>(todayStr);
  const [viewTab, setViewTab] = useState<'total' | 'datewise'>('total');

  const [results, setResults] = useState<RangeSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fromDate || !toDate) {
      setError('Please select both start and end dates.');
      return;
    }

    if (fromDate > toDate) {
      setError('Start date must be on or before end date.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `/api/reading-log/range?from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`
      );
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch logs');
      }

      setResults(data as RangeSummaryResponse);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to search logs.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const getPagesCount = () => {
    if (!results?.breakdown) return 0;
    return results.breakdown
      .filter(
        (item) =>
          item._id.type === 'Quran Pages' ||
          item._id.type.toLowerCase() === 'pages'
      )
      .reduce((acc, item) => acc + item.totalCount, 0);
  };

  return (
    <div className="w-full max-w-[600px] mx-auto space-y-4 pb-12 animate-fade-in">
      {/* Header with Back Link */}
      <div className="flex items-center gap-3 select-none">
        <Link
          href="/history"
          className="w-11 h-11 border border-border bg-card hover:bg-secondary flex items-center justify-center rounded-[2px] cursor-pointer"
          title="Back to History"
        >
          <ArrowLeft className="w-5 h-5 text-foreground" />
        </Link>
        <div>
          <h2 className="font-serif font-bold text-xl text-foreground capitalize tracking-wide leading-none flex items-center gap-2">
            <CalendarRange className="w-5 h-5 text-primary shrink-0" />
            date range logs
          </h2>
          <p className="text-xs text-muted-foreground mt-1 lowercase leading-none font-semibold">
            search your logs between two dates
          </p>
        </div>
      </div>

      {/* Date Range Search Form */}
      <form
        onSubmit={handleSearch}
        className="border-2 border-border bg-card p-4 rounded-card space-y-3 select-none"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="range-from-date"
              className="block text-xs font-bold text-muted-foreground mb-1 lowercase"
            >
              from date
            </label>
            <input
              id="range-from-date"
              type="date"
              required
              value={fromDate}
              max={toDate || undefined}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full border border-border bg-background px-3 py-2 text-sm rounded-[2px] focus:outline-none focus:border-primary min-h-[42px]"
            />
          </div>

          <div>
            <label
              htmlFor="range-to-date"
              className="block text-xs font-bold text-muted-foreground mb-1 lowercase"
            >
              to date
            </label>
            <input
              id="range-to-date"
              type="date"
              required
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full border border-border bg-background px-3 py-2 text-sm rounded-[2px] focus:outline-none focus:border-primary min-h-[42px]"
            />
          </div>
        </div>

        {error && (
          <div className="p-2.5 bg-red-100 border border-red-300 text-red-800 text-xs rounded-[2px]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-primary text-primary-foreground font-semibold rounded-btn hover:bg-opacity-95 flex items-center justify-center gap-2 cursor-pointer focus:outline-none min-h-[44px] capitalize"
        >
          {loading ? (
            <>
              <Loader className="w-4 h-4 animate-spin" />
              <span>searching logs...</span>
            </>
          ) : (
            <>
              <Search className="w-4 h-4 shrink-0" />
              <span>search logs</span>
            </>
          )}
        </button>
      </form>

      {/* Results Area */}
      {loading ? (
        <div className="h-[220px] w-full border-2 border-border border-dashed bg-card rounded-card flex items-center justify-center text-muted-foreground">
          <Loader className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : results ? (
        <div className="space-y-4">
          {/* Active Range Summary Bar */}
          <div className="border border-border bg-card px-3.5 py-2.5 rounded-card flex items-center justify-between text-xs select-none">
            <span className="text-muted-foreground font-semibold">showing range</span>
            <span className="font-bold text-foreground">
              {formatDateLabel(results.from)} — {formatDateLabel(results.to)}
            </span>
          </div>

          {/* Tab Switch (Total vs Date Wise) matching calendar switch */}
          <div className="grid grid-cols-2 border border-border bg-card p-1 rounded-card select-none">
            <button
              type="button"
              onClick={() => setViewTab('total')}
              className={`py-2 text-xs font-bold rounded-[2px] transition-colors duration-100 cursor-pointer focus:outline-none min-h-[40px] capitalize ${
                viewTab === 'total'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
              }`}
            >
              total
            </button>
            <button
              type="button"
              onClick={() => setViewTab('datewise')}
              className={`py-2 text-xs font-bold rounded-[2px] transition-colors duration-100 cursor-pointer focus:outline-none min-h-[40px] capitalize ${
                viewTab === 'datewise'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
              }`}
            >
              date wise ({results.logs.length})
            </button>
          </div>

          {viewTab === 'total' ? (
            <div className="space-y-4">
              {/* Stats Cards */}
              <div className="flex gap-2.5">
                <MonthSummaryCard
                  label="days logged"
                  value={results.stats.daysLogged}
                  unit="days"
                />
                <MonthSummaryCard
                  label="total entries"
                  value={results.stats.totalEntries}
                  unit="logs"
                />
                <MonthSummaryCard
                  label="pages read"
                  value={getPagesCount()}
                  unit="pages"
                />
              </div>

              {/* Aggregated Total Breakdown */}
              <div className="border-2 border-border bg-card p-4 rounded-card">
                <h3 className="text-sm font-bold text-foreground capitalize mb-4 border-b border-border pb-1.5 flex items-center gap-1.5 select-none">
                  <Award className="w-4 h-4 text-primary shrink-0" />
                  total itemized breakdown
                </h3>
                <ReadingBreakdown breakdown={results.breakdown} />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {results.logs.length === 0 ? (
                <div className="border-2 border-border bg-card p-6 rounded-card text-center text-xs text-muted-foreground select-none">
                  no logs recorded between these dates.
                </div>
              ) : (
                results.logs.map((dayLog) => (
                  <div
                    key={dayLog.date}
                    className="border-2 border-border bg-card p-4 rounded-card space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-border pb-2">
                      <div>
                        <h3 className="font-serif font-bold text-base text-foreground capitalize leading-tight flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-primary shrink-0" />
                          {formatDateLabel(dayLog.date)}
                        </h3>
                        {dayLog.hijriDay && dayLog.hijriMonthName && dayLog.hijriYear && (
                          <p className="text-[11px] text-muted-foreground font-semibold capitalize mt-0.5 pl-5">
                            {dayLog.hijriDay} {dayLog.hijriMonthName.toLowerCase()} {dayLog.hijriYear} ah
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 select-none">
                        <span
                          className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-[2px] ${
                            dayLog.isDayComplete
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-secondary text-foreground border border-border'
                          }`}
                        >
                          {dayLog.isDayComplete ? 'complete' : 'in progress'}
                        </span>
                        <Link
                          href={`/day/${dayLog.date}`}
                          className="text-xs text-primary hover:underline font-semibold"
                        >
                          open
                        </Link>
                      </div>
                    </div>

                    <ul className="space-y-2">
                      {dayLog.entries.map((entry, idx) => (
                        <li
                          key={entry._id || idx}
                          className="flex items-center justify-between gap-3 py-1 border-b border-border/40 last:border-b-0"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-base shrink-0">
                                {getTypeEmoji(entry.type)}
                              </span>
                              <span className="text-sm font-semibold text-foreground truncate capitalize">
                                {entry.name.toLowerCase()}
                              </span>
                              {entry.nameArabic && (
                                <span className="font-arabic text-primary text-xs shrink-0 font-bold">
                                  ({entry.nameArabic})
                                </span>
                              )}
                              <span className="text-[10px] text-muted-foreground border border-border px-1.5 py-0.5 rounded-[2px] capitalize shrink-0">
                                {entry.type.toLowerCase()}
                              </span>
                            </div>
                            {entry.notes && (
                              <p className="text-xs text-muted-foreground mt-0.5 pl-7 italic truncate">
                                {entry.notes.toLowerCase()}
                              </p>
                            )}
                          </div>
                          <span className="font-serif font-bold text-sm text-foreground shrink-0">
                            × {entry.count}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="border-2 border-border border-dashed bg-card p-6 rounded-card text-center text-xs text-muted-foreground select-none">
          select a start and end date above and tap <span className="font-semibold text-foreground">search logs</span> to view total and date-wise entries.
        </div>
      )}
    </div>
  );
}
