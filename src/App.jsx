import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Camera,
  ChevronLeft,
  Trash2,
  Download,
  Copy,
  Printer,
  Check,
  X,
  Plus,
  Sparkles,
  RotateCcw,
  Upload,
  AlertCircle
} from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';

const AGE_GROUPS = ['0-3', '3-5', '6-9', '9-12', '12-17'];
const VALUE_BRACKETS = ['$5-15', '$15-25', '$25-35', '$35-50', '$50+'];
const STORAGE_KEY = 'share_toybank_local_log_v2';

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return `${m}/${d}/${y}`;
}

function formatLongDate(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
}

function defaultPriceForBracket(bracket) {
  switch (bracket) {
    case '$5-15':
      return 10.0;
    case '$15-25':
      return 20.0;
    case '$25-35':
      return 30.0;
    case '$35-50':
      return 42.0;
    case '$50+':
      return 55.0;
    default:
      return 15.0;
  }
}

export default function App() {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [screen, setScreen] = useState('capture'); // 'capture' | 'log'
  const [logTab, setLogTab] = useState('live'); // 'live' | 'report'
  const [selectedDay, setSelectedDay] = useState(getTodayKey);

  // Camera & AI states
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState('');

  // Draft confirmation modal
  const [draft, setDraft] = useState(null);
  const [copied, setCopied] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors if localStorage is full
    }
  }, [items]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    setCameraError('');
    setAiError('');
    setCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 1280 }
        },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      setCameraError(
        err?.message || 'Camera access unavailable. Use Upload Photo or Manual Entry below.'
      );
    }
  };

  const compressDataUrl = (sourceCanvasOrImg, maxDim = 640, quality = 0.75) => {
    const canvas = document.createElement('canvas');
    const w = sourceCanvasOrImg.videoWidth || sourceCanvasOrImg.width;
    const h = sourceCanvasOrImg.videoHeight || sourceCanvasOrImg.height;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(sourceCanvasOrImg, 0, 0, canvas.width, canvas.height);
    const fullDataUrl = canvas.toDataURL('image/jpeg', quality);

    // Small thumbnail for localStorage efficiency
    const thumbCanvas = document.createElement('canvas');
    const tScale = Math.min(1, 140 / Math.max(w, h));
    thumbCanvas.width = Math.round(w * tScale);
    thumbCanvas.height = Math.round(h * tScale);
    thumbCanvas.getContext('2d').drawImage(sourceCanvasOrImg, 0, 0, thumbCanvas.width, thumbCanvas.height);
    const thumbnail = thumbCanvas.toDataURL('image/jpeg', 0.65);

    return {
      base64: fullDataUrl.split(',')[1],
      thumbnail
    };
  };

  const analyzeImagePayload = async (base64, thumbnail) => {
    setAnalyzing(true);
    setAiError('');
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: 'image/jpeg'
        })
      });

      if (!res.ok) {
        throw new Error(`AI proxy returned ${res.status}`);
      }

      const data = await res.json();
      const validAge = AGE_GROUPS.includes(data.ageGroup) ? data.ageGroup : '6-9';
      const validBracket = VALUE_BRACKETS.includes(data.valueBracket)
        ? data.valueBracket
        : '$15-25';
      const qty = Math.max(1, parseInt(data.quantity, 10) || 1);
      const price =
        typeof data.estimatedPrice === 'number' && data.estimatedPrice > 0
          ? data.estimatedPrice
          : defaultPriceForBracket(validBracket);

      setDraft({
        description: (data.description || 'Holiday Gift').slice(0, 50),
        quantity: qty,
        ageGroup: validAge,
        valueBracket: validBracket,
        estimatedPrice: price,
        thumbnail
      });
    } catch {
      setAiError('Auto-ID unavailable — enter details manually below.');
      setDraft({
        description: '',
        quantity: 1,
        ageGroup: '6-9',
        valueBracket: '$15-25',
        estimatedPrice: 20.0,
        thumbnail
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCaptureFrame = async () => {
    if (!videoRef.current) return;
    const { base64, thumbnail } = compressDataUrl(videoRef.current);
    stopCamera();
    await analyzeImagePayload(base64, thumbnail);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = async () => {
      const { base64, thumbnail } = compressDataUrl(img);
      URL.revokeObjectURL(url);
      stopCamera();
      await analyzeImagePayload(base64, thumbnail);
    };
    img.src = url;
    e.target.value = '';
  };

  const openManualEntry = () => {
    setAiError('');
    setDraft({
      description: '',
      quantity: 1,
      ageGroup: '6-9',
      valueBracket: '$15-25',
      estimatedPrice: 20.0,
      thumbnail: null
    });
  };

  const saveDraft = (openNext = false) => {
    if (!draft) return;
    const now = new Date();
    const todayKey = getTodayKey();
    const newEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      dateKey: todayKey,
      timeStr: now.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit'
      }),
      description: draft.description.trim() || 'Holiday Toy',
      quantity: Math.max(1, parseInt(draft.quantity, 10) || 1),
      ageGroup: draft.ageGroup,
      valueBracket: draft.valueBracket,
      estimatedPrice: parseFloat(draft.estimatedPrice) || defaultPriceForBracket(draft.valueBracket),
      thumbnail: draft.thumbnail || null
    };

    setItems((prev) => [newEntry, ...prev]);
    setSelectedDay(todayKey);
    setDraft(null);
    if (openNext) {
      startCamera();
    }
  };

  const deleteItem = (id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const clearSelectedDay = () => {
    setItems((prev) => prev.filter((item) => item.dateKey !== selectedDay));
  };

  const availableDays = useMemo(() => {
    const set = new Set([getTodayKey(), ...items.map((i) => i.dateKey)]);
    return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
  }, [items]);

  const dayItems = useMemo(
    () => items.filter((i) => i.dateKey === selectedDay),
    [items, selectedDay]
  );

  const todayCount = useMemo(() => {
    const today = getTodayKey();
    return items
      .filter((i) => i.dateKey === today)
      .reduce((acc, i) => acc + (i.quantity || 1), 0);
  }, [items]);

  const stats = useMemo(() => {
    const ageCounts = Object.fromEntries(AGE_GROUPS.map((g) => [g, 0]));
    const valueCounts = Object.fromEntries(VALUE_BRACKETS.map((v) => [v, 0]));
    let totalGifts = 0;
    let totalValue = 0;

    dayItems.forEach((item) => {
      const qty = item.quantity || 1;
      totalGifts += qty;
      totalValue += (item.estimatedPrice || 0) * qty;
      if (ageCounts[item.ageGroup] !== undefined) {
        ageCounts[item.ageGroup] += qty;
      }
      if (valueCounts[item.valueBracket] !== undefined) {
        valueCounts[item.valueBracket] += qty;
      }
    });

    const maxAge = Math.max(1, ...Object.values(ageCounts));
    const maxVal = Math.max(1, ...Object.values(valueCounts));

    return {
      totalGifts,
      entries: dayItems.length,
      totalValue,
      ageCounts,
      valueCounts,
      maxAge,
      maxVal
    };
  }, [dayItems]);

  const downloadCsv = () => {
    const headers = [
      'Date',
      'Time',
      'Gift Description',
      'Qty',
      '0-3',
      '3-5',
      '6-9',
      '9-12',
      '12-17',
      '$5-15',
      '$15-25',
      '$25-35',
      '$35-50',
      '$50+',
      'Est. Unit Value'
    ];

    const rows = dayItems.map((item) => {
      const qty = item.quantity || 1;
      const safeDesc = `"${String(item.description).replace(/"/g, '""')}"`;
      return [
        formatDisplayDate(item.dateKey),
        `"${item.timeStr}"`,
        safeDesc,
        qty,
        ...AGE_GROUPS.map((g) => (item.ageGroup === g ? qty : '')),
        ...VALUE_BRACKETS.map((v) => (item.valueBracket === v ? qty : '')),
        (item.estimatedPrice || 0).toFixed(2)
      ].join(',');
    });

    const totalsRow = [
      '',
      '',
      '"Page totals"',
      stats.totalGifts,
      ...AGE_GROUPS.map((g) => stats.ageCounts[g]),
      ...VALUE_BRACKETS.map((v) => stats.valueCounts[v]),
      stats.totalValue.toFixed(2)
    ].join(',');

    const csvContent = [headers.join(','), ...rows, totalsRow].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SHARE-ToyBank-${selectedDay}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const copySummary = async () => {
    const lines = [
      `SHARE ToyBank Kiosk Log — ${formatDisplayDate(selectedDay)}`,
      `Total Gifts: ${stats.totalGifts} | Entries: ${stats.entries} | Est. Value: $${stats.totalValue.toFixed(2)}`,
      '',
      'Age Group Totals: ' + AGE_GROUPS.map((g) => `${g}: ${stats.ageCounts[g]}`).join(', '),
      'Value Totals: ' + VALUE_BRACKETS.map((v) => `${v}: ${stats.valueCounts[v]}`).join(', '),
      '',
      ...dayItems.map(
        (i) =>
          `• ${i.description}${i.quantity > 1 ? ` (x${i.quantity})` : ''} — Ages ${i.ageGroup} — ${i.valueBracket}`
      )
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="min-h-screen bg-[#181213] text-[#F5EFEF] flex flex-col max-w-md mx-auto relative overflow-x-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* CAPTURE SCREEN */}
      {screen === 'capture' && (
        <div className="flex-1 flex flex-col justify-between px-5 pt-5 pb-8">
          {/* Top Bar */}
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#2D6A4F] ring-2 ring-[#F2D0A9]/40" />
              <span className="text-base font-semibold tracking-tight text-[#F5EFEF]">
                SHARE ToyBank
              </span>
            </div>
            <button
              onClick={() => setScreen('log')}
              className="text-sm font-medium text-[#E8A8B3] hover:text-[#F2D0A9] transition-colors py-1 px-2"
            >
              Today’s log
            </button>
          </header>

          {/* Centerpiece Capture Action */}
          <main className="flex flex-col items-center text-center my-auto py-8">
            <button
              onClick={startCamera}
              disabled={analyzing}
              aria-label="Snap a gift to log it"
              className="group relative w-60 h-60 rounded-full bg-[#4A141D] flex items-center justify-center shadow-[0_0_60px_rgba(126,30,43,0.45)] active:scale-95 transition-transform focus:outline-none"
            >
              {/* Subtle festive pine & gold halo */}
              <span className="absolute inset-1.5 rounded-full border border-[#F2D0A9]/20 pointer-events-none" />
              <div className="w-40 h-40 rounded-[36px] bg-[#7E1E2B] group-hover:bg-[#912332] flex items-center justify-center shadow-inner transition-colors">
                <Camera className="w-14 h-14 text-[#3D0D14] stroke-[2.2]" />
              </div>
            </button>

            <h1 className="mt-8 text-[28px] leading-tight font-semibold tracking-tight text-[#F5EFEF]">
              Snap a gift to log
              <br />
              it
            </h1>

            <p className="mt-3 max-w-[270px] text-sm leading-relaxed text-[#B8A8AA]">
              AI names it and suggests the age group and value. You check, then save.
            </p>

            <button
              onClick={() => setScreen('log')}
              className="mt-6 text-sm font-medium text-[#D6C6C8] hover:text-white transition-colors"
            >
              {todayCount} {todayCount === 1 ? 'gift' : 'gifts'} logged today
            </button>
          </main>

          {/* Subtle Bottom Quick Actions */}
          <footer className="flex items-center justify-center gap-6 text-xs text-[#9E8B8E]">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 hover:text-[#F2D0A9] transition-colors py-2"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload photo
            </button>
            <span className="text-[#3A2B2D]">•</span>
            <button
              onClick={openManualEntry}
              className="flex items-center gap-1.5 hover:text-[#F2D0A9] transition-colors py-2"
            >
              <Plus className="w-3.5 h-3.5" />
              Manual entry
            </button>
          </footer>
        </div>
      )}

      {/* LOG & END-OF-DAY REPORT SCREEN */}
      {screen === 'log' && (
        <div className="flex-1 flex flex-col px-4 pt-4 pb-10">
          {/* Header Row */}
          <div className="flex items-center justify-between no-print">
            <button
              onClick={() => setScreen('capture')}
              className="flex items-center gap-1 text-sm font-medium text-[#E8A8B3] hover:text-white py-1"
            >
              <ChevronLeft className="w-4 h-4" />
              Capture
            </button>
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#74C69D]">
              <span className="w-2 h-2 rounded-full bg-[#40916C] animate-pulse" />
              Local Device
            </div>
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#F5EFEF]">Today’s log</h1>

          {/* Segmented Switcher */}
          <div className="mt-4 grid grid-cols-2 rounded-full border border-[#3A2A2D] bg-[#21181A] p-0.5 no-print">
            <button
              onClick={() => setLogTab('live')}
              className={`py-2 text-xs font-semibold rounded-full transition-colors ${
                logTab === 'live'
                  ? 'bg-[#7E1E2B] text-white shadow'
                  : 'text-[#CBBEC0] hover:text-white'
              }`}
            >
              Live log
            </button>
            <button
              onClick={() => setLogTab('report')}
              className={`py-2 text-xs font-semibold rounded-full transition-colors ${
                logTab === 'report'
                  ? 'bg-[#7E1E2B] text-white shadow'
                  : 'text-[#CBBEC0] hover:text-white'
              }`}
            >
              End-of-day report
            </button>
          </div>

          {/* Day Selector & CSV Button */}
          <div className="mt-4 flex items-center justify-between gap-2 no-print">
            <div className="flex items-center gap-2.5">
              <label htmlFor="day-select" className="text-xs text-[#B8A8AA]">
                Day
              </label>
              <select
                id="day-select"
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                className="bg-[#261C1E] border border-[#3B2B2E] text-[#F5EFEF] text-xs font-medium rounded-lg px-3 py-1.5 focus:outline-none focus:border-[#E8A8B3]"
              >
                {availableDays.map((day) => (
                  <option key={day} value={day}>
                    {formatDisplayDate(day)}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={downloadCsv}
              disabled={dayItems.length === 0}
              className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-[#1B4332] text-[#D8F3DC] hover:bg-[#2D6A4F] disabled:opacity-40 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
          </div>

          {/* TAB 1: LIVE LOG */}
          {logTab === 'live' && (
            <div className="mt-4 flex-1 flex flex-col">
              {dayItems.length === 0 ? (
                <div className="my-auto py-16 text-center">
                  <p className="text-sm text-[#9E8B8E]">No gifts logged for this day yet.</p>
                  <button
                    onClick={() => setScreen('capture')}
                    className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#7E1E2B] text-xs font-semibold text-white"
                  >
                    <Camera className="w-4 h-4" />
                    Snap first gift
                  </button>
                </div>
              ) : (
                <>
                  <div className="divide-y divide-[#2B2022]">
                    {dayItems.map((item) => (
                      <div key={item.id} className="py-3.5 flex items-center gap-3">
                        {item.thumbnail ? (
                          <img
                            src={item.thumbnail}
                            alt={item.description}
                            className="w-11 h-11 rounded-full object-cover bg-[#2A1F21] shrink-0 border border-[#3D2D30]"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-[#2A1F21] border border-[#3D2D30] flex items-center justify-center shrink-0 text-xs font-semibold text-[#F2D0A9]">
                            {item.quantity > 1 ? `x${item.quantity}` : '🎁'}
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#F5EFEF] truncate">
                            {item.description}
                            {item.quantity > 1 ? ` (x${item.quantity})` : ''}
                          </p>
                          <p className="text-xs text-[#A59496] mt-0.5">
                            Ages {item.ageGroup} · {item.timeStr}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-medium text-[#D6C6C8]">
                            {item.valueBracket}
                          </span>
                          <button
                            onClick={() => deleteItem(item.id)}
                            aria-label="Delete item"
                            className="p-1.5 text-[#8E7B7E] hover:text-[#E8A8B3] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 flex justify-end">
                    <button
                      onClick={clearSelectedDay}
                      className="text-xs text-[#9E8B8E] hover:text-[#E8A8B3] transition-colors"
                    >
                      Clear day ({dayItems.length})
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 2: END-OF-DAY REPORT */}
          {logTab === 'report' && (
            <div className="mt-4 space-y-6">
              <p className="text-xs text-[#B8A8AA]">{formatLongDate(selectedDay)}</p>

              {/* 3 Summary Stat Cards */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-[#271D1F] border border-[#36282B] p-3">
                  <div className="text-2xl font-bold text-[#F5EFEF]">{stats.totalGifts}</div>
                  <div className="text-[11px] text-[#A59496] mt-1">Total gifts</div>
                </div>
                <div className="rounded-xl bg-[#271D1F] border border-[#36282B] p-3">
                  <div className="text-2xl font-bold text-[#F5EFEF]">{stats.entries}</div>
                  <div className="text-[11px] text-[#A59496] mt-1">Log entries</div>
                </div>
                <div className="rounded-xl bg-[#271D1F] border border-[#36282B] p-3">
                  <div className="text-2xl font-bold text-[#F2D0A9]">
                    ${stats.totalValue.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-[#A59496] mt-1">Est. value</div>
                </div>
              </div>

              {/* By Age Group Bars */}
              <div>
                <h2 className="text-sm font-semibold text-[#F5EFEF] mb-2.5">By age group</h2>
                <div className="space-y-2.5">
                  {AGE_GROUPS.map((group) => {
                    const count = stats.ageCounts[group];
                    const pct = count > 0 ? Math.max(8, (count / stats.maxAge) * 100) : 0;
                    return (
                      <div key={group} className="flex items-center gap-3 text-xs">
                        <span className="w-11 text-[#CBBEC0] font-medium">{group}</span>
                        <div className="flex-1 h-2.5 rounded-full bg-[#2B2022] overflow-hidden">
                          {pct > 0 && (
                            <div
                              className="h-full rounded-full bg-[#E8A8B3]"
                              style={{ width: `${pct}%` }}
                            />
                          )}
                        </div>
                        <span className="w-5 text-right font-semibold text-[#F5EFEF]">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* By Estimated Value Bars */}
              <div>
                <h2 className="text-sm font-semibold text-[#F5EFEF] mb-2.5">By estimated value</h2>
                <div className="space-y-2.5">
                  {VALUE_BRACKETS.map((bracket) => {
                    const count = stats.valueCounts[bracket];
                    const pct = count > 0 ? Math.max(8, (count / stats.maxVal) * 100) : 0;
                    return (
                      <div key={bracket} className="flex items-center gap-3 text-xs">
                        <span className="w-12 text-[#CBBEC0] font-medium">{bracket}</span>
                        <div className="flex-1 h-2.5 rounded-full bg-[#2B2022] overflow-hidden">
                          {pct > 0 && (
                            <div
                              className="h-full rounded-full bg-[#E8A8B3]"
                              style={{ width: `${pct}%` }}
                            />
                          )}
                        </div>
                        <span className="w-5 text-right font-semibold text-[#F5EFEF]">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Binder Matrix Table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-sm font-semibold text-[#F5EFEF]">Kiosk log sheet</h2>
                  <div className="flex items-center gap-2 no-print">
                    <button
                      onClick={copySummary}
                      className="flex items-center gap-1 text-[11px] px-2.5 py-1 rounded bg-[#271D1F] border border-[#3A2A2D] text-[#D6C6C8]"
                    >
                      {copied ? <Check className="w-3 h-3 text-[#74C69D]" /> : <Copy className="w-3 h-3" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      onClick={() => window.print()}
                      className="flex items-center gap-1 text-[11px] px-2.5 py-1 rounded bg-[#271D1F] border border-[#3A2A2D] text-[#D6C6C8]"
                    >
                      <Printer className="w-3 h-3" />
                      Print
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[#332528] bg-[#21181A]">
                  <table className="w-full text-[11px] text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#332528] text-[#B8A8AA]">
                        <th className="py-2 px-2.5 font-medium">Gift description</th>
                        <th className="py-2 px-1.5 text-center font-medium">Qty</th>
                        {AGE_GROUPS.map((g) => (
                          <th key={g} className="py-2 px-1.5 text-center font-medium whitespace-nowrap">
                            {g}
                          </th>
                        ))}
                        {VALUE_BRACKETS.map((v) => (
                          <th key={v} className="py-2 px-1.5 text-center font-medium whitespace-nowrap">
                            {v}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2B2022]">
                      {dayItems.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2 px-2.5 text-[#F5EFEF] max-w-[130px] truncate">
                            {item.description}
                          </td>
                          <td className="py-2 px-1.5 text-center text-[#D6C6C8]">{item.quantity}</td>
                          {AGE_GROUPS.map((g) => (
                            <td key={g} className="py-2 px-1.5 text-center text-[#E8A8B3]">
                              {item.ageGroup === g ? '✓' : ''}
                            </td>
                          ))}
                          {VALUE_BRACKETS.map((v) => (
                            <td key={v} className="py-2 px-1.5 text-center text-[#74C69D]">
                              {item.valueBracket === v ? '✓' : ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-[#3E2D30] bg-[#271D1F] font-semibold text-[#F2D0A9]">
                        <td className="py-2 px-2.5">Page totals</td>
                        <td className="py-2 px-1.5 text-center">{stats.totalGifts}</td>
                        {AGE_GROUPS.map((g) => (
                          <td key={g} className="py-2 px-1.5 text-center">
                            {stats.ageCounts[g]}
                          </td>
                        ))}
                        {VALUE_BRACKETS.map((v) => (
                          <td key={v} className="py-2 px-1.5 text-center">
                            {stats.valueCounts[v]}
                          </td>
                        ))}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* LIVE CAMERA VIEWFINDER OVERLAY */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col justify-between">
          <div className="flex items-center justify-between p-4 bg-gradient-to-b from-black/80 to-transparent z-10">
            <button
              onClick={stopCamera}
              className="px-3 py-1.5 rounded-full bg-white/15 text-white text-xs font-medium"
            >
              Cancel
            </button>
            <span className="text-xs font-medium text-[#F2D0A9]">Center gift in frame</span>
            <button
              onClick={() => {
                stopCamera();
                fileInputRef.current?.click();
              }}
              className="px-3 py-1.5 rounded-full bg-white/15 text-white text-xs font-medium"
            >
              Gallery
            </button>
          </div>

          <div className="relative flex-1 flex items-center justify-center overflow-hidden">
            {cameraError ? (
              <div className="px-6 text-center space-y-4">
                <AlertCircle className="w-10 h-10 text-[#E8A8B3] mx-auto" />
                <p className="text-sm text-white/90">{cameraError}</p>
                <button
                  onClick={() => {
                    stopCamera();
                    fileInputRef.current?.click();
                  }}
                  className="px-4 py-2 rounded-full bg-[#7E1E2B] text-white text-xs font-semibold"
                >
                  Choose Photo Instead
                </button>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute w-64 h-64 rounded-3xl border-2 border-[#F2D0A9]/60 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              </>
            )}
          </div>

          <div className="p-8 bg-gradient-to-t from-black/90 to-transparent flex items-center justify-center">
            <button
              onClick={handleCaptureFrame}
              disabled={!!cameraError}
              aria-label="Take photo"
              className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center active:scale-90 transition-transform disabled:opacity-40"
            >
              <span className="w-16 h-16 rounded-full bg-[#7E1E2B]" />
            </button>
          </div>
        </div>
      )}

      {/* ANALYZING SPINNER OVERLAY */}
      {analyzing && (
        <div className="fixed inset-0 z-50 bg-[#181213]/90 backdrop-blur-sm flex flex-col items-center justify-center px-6 text-center">
          <div className="w-16 h-16 rounded-full bg-[#7E1E2B]/30 border border-[#E8A8B3]/40 flex items-center justify-center animate-pulse">
            <Sparkles className="w-8 h-8 text-[#F2D0A9]" />
          </div>
          <p className="mt-4 text-base font-semibold text-[#F5EFEF]">Identifying gift…</p>
          <p className="mt-1 text-xs text-[#B8A8AA]">Estimating age group and value</p>
        </div>
      )}

      {/* CONFIRMATION MODAL */}
      {draft && !analyzing && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md rounded-3xl bg-[#22181A] border border-[#3B2B2E] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {draft.thumbnail && (
                  <img
                    src={draft.thumbnail}
                    alt="Captured gift"
                    className="w-11 h-11 rounded-xl object-cover border border-[#3D2D30]"
                  />
                )}
                <div>
                  <h2 className="text-base font-bold text-[#F5EFEF]">Confirm gift</h2>
                  <p className="text-[11px] text-[#A59496]">Check details before logging</p>
                </div>
              </div>
              <button
                onClick={() => setDraft(null)}
                className="p-1.5 rounded-full bg-[#2E2123] text-[#CBBEC0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {aiError && (
              <div className="text-xs text-[#F2D0A9] bg-[#36241D] border border-[#5C3D2E] rounded-xl px-3 py-2">
                {aiError}
              </div>
            )}

            {/* Description & Qty */}
            <div className="grid grid-cols-4 gap-2">
              <div className="col-span-3">
                <label className="block text-[11px] text-[#B8A8AA] mb-1">Gift description</label>
                <input
                  type="text"
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  placeholder="e.g., Lego City Fire Truck"
                  className="w-full rounded-xl bg-[#181213] border border-[#3B2B2E] px-3 py-2 text-sm text-[#F5EFEF] focus:outline-none focus:border-[#E8A8B3]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8A8AA] mb-1">Qty</label>
                <input
                  type="number"
                  min="1"
                  max="99"
                  value={draft.quantity}
                  onChange={(e) => setDraft({ ...draft, quantity: e.target.value })}
                  className="w-full rounded-xl bg-[#181213] border border-[#3B2B2E] px-2.5 py-2 text-sm text-center text-[#F5EFEF] focus:outline-none focus:border-[#E8A8B3]"
                />
              </div>
            </div>

            {/* Age Group Pills */}
            <div>
              <label className="block text-[11px] text-[#B8A8AA] mb-1.5">Age group</label>
              <div className="grid grid-cols-5 gap-1.5">
                {AGE_GROUPS.map((group) => (
                  <button
                    key={group}
                    type="button"
                    onClick={() => setDraft({ ...draft, ageGroup: group })}
                    className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                      draft.ageGroup === group
                        ? 'bg-[#7E1E2B] border-[#E8A8B3] text-white'
                        : 'bg-[#181213] border-[#332528] text-[#CBBEC0]'
                    }`}
                  >
                    {group}
                  </button>
                ))}
              </div>
            </div>

            {/* Estimated Value Pills */}
            <div>
              <label className="block text-[11px] text-[#B8A8AA] mb-1.5">Estimated value</label>
              <div className="grid grid-cols-5 gap-1.5">
                {VALUE_BRACKETS.map((bracket) => (
                  <button
                    key={bracket}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        valueBracket: bracket,
                        estimatedPrice: defaultPriceForBracket(bracket)
                      })
                    }
                    className={`py-2 rounded-xl text-[11px] font-semibold border transition-colors ${
                      draft.valueBracket === bracket
                        ? 'bg-[#1B4332] border-[#74C69D] text-white'
                        : 'bg-[#181213] border-[#332528] text-[#CBBEC0]'
                    }`}
                  >
                    {bracket}
                  </button>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  startCamera();
                }}
                className="px-3.5 py-2.5 rounded-xl bg-[#2E2123] text-xs font-medium text-[#D6C6C8] flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retake
              </button>
              <button
                type="button"
                onClick={() => saveDraft(true)}
                className="flex-1 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-xs font-semibold text-white"
              >
                Save &amp; Next
              </button>
              <button
                type="button"
                onClick={() => saveDraft(false)}
                className="flex-1 py-2.5 rounded-xl bg-[#7E1E2B] hover:bg-[#962433] text-xs font-semibold text-white"
              >
                Save to Log
              </button>
            </div>
          </div>
        </div>
      )}
      <Analytics />
    </div>
  );
}