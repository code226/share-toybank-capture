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
  AlertCircle,
  Sun,
  Moon,
  Monitor,
  ImageOff,
  Pencil,
  MessageSquare,
  Smile,
  Meh,
  Frown,
  Settings,
  Minus
} from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';
import {
  FONT_SCALES,
  FONT_SCALE_STORAGE_KEY,
  DEFAULT_FONT_SCALE,
  resolveFontScale,
  getFontScaleOption,
  getFontScalePercent,
  stepFontScale,
  canDecreaseFontScale,
  canIncreaseFontScale,
  isDefaultFontScale
} from './fontScale.js';
import {
  LEGACY_LOG_KEY,
  SHARED_CACHE_KEY,
  OUTBOX_KEY,
  IMPORT_COMPLETE_KEY,
  readJson,
  writeJson,
  createOperationId,
  mergePendingEntries,
  fetchSharedEntries,
  sendGiftLogAction
} from './giftLog.js';

const AGE_GROUPS = ['0-3', '3-5', '6-9', '9-12', '12-17'];
const VALUE_BRACKETS = ['$5-15', '$15-25', '$25-35', '$35-50', '$50+'];
const STORAGE_KEY = 'share_toybank_local_log_v2';
const THEME_STORAGE_KEY = 'share_toybank_theme_v1';
const VALID_THEMES = ['system', 'light', 'dark'];
const FEEDBACK_MAX_COMMENT = 500;

const FEEDBACK_OPTIONS = [
  { value: 'happy', label: 'Happy', Icon: Smile },
  { value: 'meh', label: 'Meh', Icon: Meh },
  { value: 'sad', label: 'Sad', Icon: Frown }
];

const THEME_OPTIONS = [
  { value: 'system', label: 'Auto', ariaLabel: 'Use system theme', Icon: Monitor },
  { value: 'light', label: 'Light', ariaLabel: 'Use light theme', Icon: Sun },
  { value: 'dark', label: 'Dark', ariaLabel: 'Use dark theme', Icon: Moon }
];

function getInitialThemePreference() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return VALID_THEMES.includes(saved) ? saved : 'system';
  } catch {
    return 'system';
  }
}

function getInitialFontScale() {
  try {
    return resolveFontScale(localStorage.getItem(FONT_SCALE_STORAGE_KEY));
  } catch {
    return DEFAULT_FONT_SCALE;
  }
}

function getSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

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

function getFocusableElements(container) {
  if (!container) return [];
  const candidates = Array.from(
    container.querySelectorAll(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [href], [tabindex]:not([tabindex="-1"])'
    )
  );
  return candidates.sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
  );
}

function persistItemsSafely(nextItems) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextItems));
  } catch {
    // Strip larger preview photos from oldest entries first if storage quota is exceeded
    const fallbackItems = nextItems.map((item) => ({ ...item }));
    for (let i = fallbackItems.length - 1; i >= 0; i--) {
      if (fallbackItems[i].photo) {
        delete fallbackItems[i].photo;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(fallbackItems));
          return;
        } catch {
          // Continue stripping older photos until storage succeeds
        }
      }
    }
  }
}

function ThemeSwitcher({ preference, onChange }) {
  const legacyEntries = readJson(LEGACY_LOG_KEY, []);
  const legacyEntriesCount = Array.isArray(legacyEntries) ? legacyEntries.length : 0;
  const importComplete = readJson(IMPORT_COMPLETE_KEY, null);

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-0.5 no-print"
    >
      {THEME_OPTIONS.map(({ value, label, ariaLabel, Icon }) => {
        const active = preference === value;
        return (
          <button
            key={value}
            type="button"
            onClick={() => onChange(value)}
            aria-pressed={active}
            aria-label={ariaLabel}
            title={ariaLabel}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[0.6875rem] font-semibold transition-colors cursor-pointer ${
              active
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-strong)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function App() {
  const [items, setItems] = useState(() => {
    return readJson(SHARED_CACHE_KEY, []);
  });
  const [outbox, setOutbox] = useState(() => readJson(OUTBOX_KEY, []));
  const [syncStatus, setSyncStatus] = useState(() => navigator.onLine ? 'syncing' : 'offline');
  const [syncError, setSyncError] = useState('');
  const [importStatus, setImportStatus] = useState('');
  const [importBusy, setImportBusy] = useState(false);

  const [themePreference, setThemePreference] = useState(getInitialThemePreference);
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);
  const resolvedTheme = themePreference === 'system' ? systemTheme : themePreference;
  const [fontScale, setFontScale] = useState(getInitialFontScale);
  const currentFontScaleOption = getFontScaleOption(fontScale);

  const [screen, setScreen] = useState('capture'); // 'capture' | 'log' | 'settings'
  const [previousScreen, setPreviousScreen] = useState('capture');
  const [logTab, setLogTab] = useState('live'); // 'live' | 'report'
  const [selectedDay, setSelectedDay] = useState(getTodayKey);

  // Camera & AI states
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState('');

  // Draft confirmation modal
  const [draft, setDraft] = useState(null);
  // Gift detail & edit dialog
  const [editingItem, setEditingItem] = useState(null);
  // User feedback dialog (strictly in-memory; never written to device storage)
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackSentiment, setFeedbackSentiment] = useState('');
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [copied, setCopied] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const descriptionInputRef = useRef(null);
  const editDialogRef = useRef(null);
  const editTriggerRef = useRef(null);
  const feedbackDialogRef = useRef(null);
  const feedbackFirstOptionRef = useRef(null);
  const feedbackDoneButtonRef = useRef(null);
  const feedbackTriggerRef = useRef(null);

  // Listen for OS color-scheme changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e) => setSystemTheme(e.matches ? 'dark' : 'light');
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  // Apply and persist active theme
  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themePreference);
    } catch {
      // Ignore storage errors
    }
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    root.style.colorScheme = resolvedTheme;

    const themeColorMeta = document.getElementById('theme-color-meta');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', resolvedTheme === 'dark' ? '#181213' : '#FAF6F4');
    }
  }, [themePreference, resolvedTheme]);

  // Apply and persist active font scale
  useEffect(() => {
    try {
      localStorage.setItem(FONT_SCALE_STORAGE_KEY, fontScale);
    } catch {
      // Ignore storage errors
    }
    const root = document.documentElement;
    root.dataset.fontScale = fontScale;
    root.style.fontSize = getFontScalePercent(fontScale);
  }, [fontScale]);

  const openSettings = () => {
    if (screen !== 'settings') {
      setPreviousScreen(screen);
    }
    setScreen('settings');
  };

  const closeSettings = () => {
    setScreen(previousScreen || 'capture');
  };

  useEffect(() => {
    writeJson(SHARED_CACHE_KEY, items);
  }, [items]);

  useEffect(() => {
    try {
      writeJson(OUTBOX_KEY, outbox);
    } catch {
      setSyncError('Pending changes could not be retained locally');
    }
  }, [outbox]);

  const refreshSharedLog = async (reconcile = true) => {
    if (!navigator.onLine) {
      setSyncStatus('offline');
      setSyncError('');
      return;
    }
    setSyncStatus('syncing');
    setSyncError('');
    try {
      let queued = readJson(OUTBOX_KEY, []);
      if (reconcile && queued.length) {
        const remaining = [];
        for (const operation of queued) {
          try {
            await sendGiftLogAction(operation);
          } catch (error) {
            remaining.push(operation);
            setSyncError(error.message);
          }
        }
        queued = remaining;
        if (queued.length !== outbox.length) {
          setOutbox(queued);
          try {
            writeJson(OUTBOX_KEY, queued);
          } catch {
            setSyncError('Pending changes could not be retained locally');
          }
        }
      }
      const canonical = await fetchSharedEntries();
      setItems(canonical);
      writeJson(SHARED_CACHE_KEY, canonical);
      setSyncStatus(queued.length ? 'pending' : 'shared');
    } catch (error) {
      setSyncStatus(navigator.onLine ? 'error' : 'offline');
      setSyncError(error.message);
    }
  };

  useEffect(() => {
    refreshSharedLog(true);
    const onOnline = () => refreshSharedLog(true);
    const onOffline = () => {
      setSyncStatus('offline');
      setSyncError('');
    };
    const onFocus = () => refreshSharedLog(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('focus', onFocus);
    const interval = window.setInterval(() => {
      if (screen === 'log' && !document.hidden) refreshSharedLog(true);
    }, 15000);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(interval);
    };
  }, [screen]);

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

  const closeEditDialog = () => {
    setEditingItem(null);
    requestAnimationFrame(() => {
      editTriggerRef.current?.focus();
    });
  };

  const openFeedbackDialog = (triggerEl) => {
    feedbackTriggerRef.current = triggerEl || null;
    setFeedbackSentiment('');
    setFeedbackComment('');
    setFeedbackSubmitting(false);
    setFeedbackSubmitted(false);
    setFeedbackError('');
    setFeedbackOpen(true);
  };

  const closeFeedbackDialog = () => {
    setFeedbackOpen(false);
    setFeedbackSentiment('');
    setFeedbackComment('');
    setFeedbackSubmitting(false);
    setFeedbackSubmitted(false);
    setFeedbackError('');
    requestAnimationFrame(() => {
      feedbackTriggerRef.current?.focus();
    });
  };

  const submitFeedback = async (e) => {
    if (e) e.preventDefault();
    if (!feedbackSentiment || feedbackSubmitting) return;
    setFeedbackSubmitting(true);
    setFeedbackError('');
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentiment: feedbackSentiment,
          comment: feedbackComment.trim(),
          screen
        })
      });

      if (!res.ok) {
        throw new Error(`Feedback endpoint returned ${res.status}`);
      }

      setFeedbackSubmitted(true);
    } catch {
      setFeedbackError("Couldn't send feedback right now. Please try again.");
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  // Keyboard Escape support for overlays/dialogs
  useEffect(() => {
    if (!cameraOpen && !draft && !editingItem && !feedbackOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (feedbackOpen) {
          if (!feedbackSubmitting) closeFeedbackDialog();
        } else if (editingItem) {
          closeEditDialog();
        } else if (draft && !analyzing) {
          setDraft(null);
        } else if (cameraOpen) {
          stopCamera();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cameraOpen, draft, analyzing, editingItem, feedbackOpen, feedbackSubmitting]);

  // Focus management for User Feedback dialog
  useEffect(() => {
    if (!feedbackOpen) return;
    if (feedbackSubmitted) {
      feedbackDoneButtonRef.current?.focus();
    } else {
      feedbackFirstOptionRef.current?.focus();
    }
  }, [feedbackOpen, feedbackSubmitted]);

  const handleFeedbackDialogKeyDown = (e) => {
    if (e.key !== 'Tab' || !feedbackDialogRef.current) return;
    const focusable = getFocusableElements(feedbackDialogRef.current);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  // Move focus into the confirmation modal when it opens
  const isConfirmModalOpen = Boolean(draft && !analyzing);
  useEffect(() => {
    if (isConfirmModalOpen) {
      descriptionInputRef.current?.focus();
    }
  }, [isConfirmModalOpen]);

  // Focus management for Gift Detail & Edit dialog (focus container, not text input, to avoid mobile keyboard jump)
  const isEditDialogOpen = Boolean(editingItem);
  useEffect(() => {
    if (!isEditDialogOpen) return;
    editDialogRef.current?.focus({ preventScroll: true });
  }, [isEditDialogOpen]);

  const handleEditDialogKeyDown = (e) => {
    if (e.key !== 'Tab' || !editDialogRef.current) return;
    const focusable = getFocusableElements(editDialogRef.current);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (
      e.shiftKey &&
      (document.activeElement === first || document.activeElement === editDialogRef.current)
    ) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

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

    // Medium-resolution preview for expanded photo view in Gift Detail dialog
    const photoCanvas = document.createElement('canvas');
    const pScale = Math.min(1, 480 / Math.max(w, h));
    photoCanvas.width = Math.round(w * pScale);
    photoCanvas.height = Math.round(h * pScale);
    photoCanvas
      .getContext('2d')
      .drawImage(sourceCanvasOrImg, 0, 0, photoCanvas.width, photoCanvas.height);
    const photo = photoCanvas.toDataURL('image/jpeg', 0.7);

    // Small thumbnail for Today's Log list rows & localStorage efficiency
    const thumbCanvas = document.createElement('canvas');
    const tScale = Math.min(1, 140 / Math.max(w, h));
    thumbCanvas.width = Math.round(w * tScale);
    thumbCanvas.height = Math.round(h * tScale);
    thumbCanvas.getContext('2d').drawImage(sourceCanvasOrImg, 0, 0, thumbCanvas.width, thumbCanvas.height);
    const thumbnail = thumbCanvas.toDataURL('image/jpeg', 0.65);

    return {
      base64: fullDataUrl.split(',')[1],
      photo,
      thumbnail
    };
  };

  const analyzeImagePayload = async (base64, thumbnail, photo = null) => {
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
        photo,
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
        photo,
        thumbnail
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCaptureFrame = async () => {
    if (!videoRef.current) return;
    const { base64, photo, thumbnail } = compressDataUrl(videoRef.current);
    stopCamera();
    await analyzeImagePayload(base64, thumbnail, photo);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = async () => {
      const { base64, photo, thumbnail } = compressDataUrl(img);
      URL.revokeObjectURL(url);
      stopCamera();
      await analyzeImagePayload(base64, thumbnail, photo);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      stopCamera();
      setAiError("Couldn't read that photo — enter details manually below.");
      setDraft({
        description: '',
        quantity: 1,
        ageGroup: '6-9',
        valueBracket: '$15-25',
        estimatedPrice: 20.0,
        photo: null,
        thumbnail: null
      });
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
      photo: null,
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
      photo: draft.photo || null,
      thumbnail: draft.thumbnail || null
    };

    const queueCreate = () => {
      const operation = { action: 'create', entry: { ...newEntry, photo: null } };
      try {
        const nextOutbox = [...readJson(OUTBOX_KEY, []), operation];
        writeJson(OUTBOX_KEY, nextOutbox);
        setOutbox(nextOutbox);
        setItems((prev) => mergePendingEntries(prev, [operation]));
        setSyncStatus(navigator.onLine ? 'pending' : 'offline');
        sendGiftLogAction(operation)
          .then(() => refreshSharedLog(true))
          .catch((error) => {
            setSyncError(error.message);
            setSyncStatus(navigator.onLine ? 'pending' : 'offline');
          });
      } catch {
        setSyncError('Entry was not saved because local storage is unavailable');
        setSyncStatus('error');
      }
    };

    if (!navigator.onLine) {
      queueCreate();
    } else {
      queueCreate();
    }
    setSelectedDay(todayKey);
    setDraft(null);
    if (openNext) {
      startCamera();
    }
  };

  const openEditDialog = (item, triggerEl) => {
    editTriggerRef.current = triggerEl || null;
    setEditingItem({
      id: item.id,
      description: item.description || '',
      quantity: item.quantity || 1,
      ageGroup: AGE_GROUPS.includes(item.ageGroup) ? item.ageGroup : '6-9',
      valueBracket: VALUE_BRACKETS.includes(item.valueBracket) ? item.valueBracket : '$15-25',
      estimatedPrice: item.estimatedPrice,
      dateKey: item.dateKey,
      timeStr: item.timeStr,
      photo: item.photo || null,
      thumbnail: item.thumbnail || null
    });
  };

  const originalEditingItem = useMemo(
    () => (editingItem ? items.find((i) => i.id === editingItem.id) || null : null),
    [editingItem, items]
  );

  const isEditDescriptionEmpty = Boolean(editingItem && editingItem.description.trim().length === 0);

  const hasUnsavedChanges = Boolean(
    editingItem &&
      originalEditingItem &&
      (editingItem.description.trim() !== (originalEditingItem.description || '') ||
        Math.max(1, parseInt(editingItem.quantity, 10) || 1) !== (originalEditingItem.quantity || 1) ||
        editingItem.ageGroup !== originalEditingItem.ageGroup ||
        editingItem.valueBracket !== originalEditingItem.valueBracket)
  );

  const saveEditingItem = (e) => {
    if (e) e.preventDefault();
    if (!editingItem || !originalEditingItem) return;
    const trimmedDesc = editingItem.description.trim();
    if (!trimmedDesc) return;

    const nextQty = Math.max(1, parseInt(editingItem.quantity, 10) || 1);
    const nextPrice =
      editingItem.valueBracket !== originalEditingItem.valueBracket
        ? defaultPriceForBracket(editingItem.valueBracket)
        : originalEditingItem.estimatedPrice ?? defaultPriceForBracket(editingItem.valueBracket);

    setItems((prev) =>
      prev.map((item) =>
        item.id === editingItem.id
          ? {
              ...item,
              description: trimmedDesc.slice(0, 50),
              quantity: nextQty,
              ageGroup: editingItem.ageGroup,
              valueBracket: editingItem.valueBracket,
              estimatedPrice: nextPrice
            }
          : item
      )
    );
    closeEditDialog();
  };

  const deleteItem = (id) => {
    const operation = { action: 'delete', id };
    try {
      const nextOutbox = [...readJson(OUTBOX_KEY, []), operation];
      writeJson(OUTBOX_KEY, nextOutbox);
      setOutbox(nextOutbox);
      setItems((prev) => prev.filter((item) => item.id !== id));
      if (navigator.onLine) {
        sendGiftLogAction(operation)
          .then(() => refreshSharedLog(true))
          .catch((error) => {
            setSyncError(error.message);
            setSyncStatus('pending');
          });
      } else {
        setSyncStatus('offline');
      }
    } catch {
      setSyncError('Deletion could not be retained locally');
      setSyncStatus('error');
    }
    if (editingItem?.id === id) {
      setEditingItem(null);
    }
  };

  const clearSelectedDay = () => {
    const operation = {
      action: 'clear-day',
      dateKey: selectedDay,
      operationId: createOperationId('clear')
    };
    try {
      const nextOutbox = [...readJson(OUTBOX_KEY, []), operation];
      writeJson(OUTBOX_KEY, nextOutbox);
      setOutbox(nextOutbox);
      setItems((prev) => prev.filter((item) => item.dateKey !== selectedDay));
      if (navigator.onLine) {
        sendGiftLogAction(operation)
          .then(() => refreshSharedLog(true))
          .catch((error) => {
            setSyncError(error.message);
            setSyncStatus('pending');
          });
      } else {
        setSyncStatus('offline');
      }
    } catch {
      setSyncError('Clear-day action could not be retained locally');
      setSyncStatus('error');
    }
  };

  const importLegacyEntries = async () => {
    if (importBusy) return;
    setImportBusy(true);
    setImportStatus('');
    const legacyEntries = readJson(LEGACY_LOG_KEY, []);
    if (!Array.isArray(legacyEntries) || legacyEntries.length === 0) {
      setImportStatus('No legacy entries found.');
      setImportBusy(false);
      return;
    }
    if (!navigator.onLine) {
      setImportStatus('Cannot import while offline. Your local entries remain unchanged.');
      setImportBusy(false);
      return;
    }
    const failures = [];
    let imported = 0;
    for (const entry of legacyEntries) {
      try {
        await sendGiftLogAction({
          action: 'create',
          entry: { ...entry, photo: null }
        });
        imported += 1;
      } catch {
        failures.push(entry.id);
      }
    }
    if (failures.length === 0) {
      writeJson(IMPORT_COMPLETE_KEY, { importedAt: new Date().toISOString(), count: imported });
      setImportStatus(`Imported ${imported} legacy ${imported === 1 ? 'entry' : 'entries'}.`);
    } else {
      setImportStatus(`Imported ${imported}; ${failures.length} could not be imported. Retry is available.`);
    }
    setImportBusy(false);
    await refreshSharedLog(false);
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
    <div
      className={`min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] flex flex-col mx-auto relative overflow-x-hidden transition-colors duration-150 ${
        screen === 'log' ? 'max-w-md md:max-w-2xl' : 'max-w-md'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        aria-label="Upload gift photo"
        className="hidden"
      />

      {/* CAPTURE SCREEN */}
      {screen === 'capture' && (
        <div className="flex-1 flex flex-col justify-between px-5 pt-5 pb-8">
          {/* Top Bar */}
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                aria-hidden="true"
                className="inline-block w-2.5 h-2.5 rounded-full bg-[var(--accent-green-dot)] ring-2 ring-[var(--accent-gold-ring)] shrink-0"
              />
              <span className="text-base font-semibold tracking-tight text-[var(--text-primary)] truncate">
                SHARE ToyBank
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={openSettings}
                aria-label="Open settings"
                title="Settings"
                className="p-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer no-print"
              >
                <Settings className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setScreen('log')}
                className="text-sm font-semibold text-[var(--accent-link)] hover:text-[var(--accent-link-hover)] underline-offset-4 hover:underline transition-colors py-1 px-2 rounded-lg cursor-pointer"
              >
                Today’s log
              </button>
            </div>
          </header>

          {/* Centerpiece Capture Action */}
          <main className="flex flex-col items-center text-center my-auto py-8">
            <button
              type="button"
              onClick={startCamera}
              disabled={analyzing}
              aria-label="Snap a gift"
              style={{ boxShadow: '0 0 60px var(--accent-primary-glow)' }}
              className="group relative w-60 h-60 max-w-[72vw] max-h-[72vw] rounded-full bg-[var(--accent-primary-soft)] flex items-center justify-center active:scale-95 transition-transform cursor-pointer disabled:opacity-60"
            >
              {/* Subtle festive halo */}
              <span
                aria-hidden="true"
                className="absolute inset-1.5 rounded-full border border-[var(--accent-primary-ring)] pointer-events-none"
              />
              <div className="w-40 h-40 max-w-[48vw] max-h-[48vw] rounded-[36px] bg-[var(--accent-primary)] group-hover:bg-[var(--accent-primary-hover)] flex items-center justify-center shadow-inner transition-colors">
                <Camera
                  className="w-14 h-14 text-[var(--accent-on-primary)] stroke-[2.2]"
                  aria-hidden="true"
                />
              </div>
            </button>

            <h1 className="mt-8 text-[1.75rem] leading-tight font-semibold tracking-tight text-[var(--text-primary)]">
              Snap a gift
            </h1>

            <p className="mt-3 max-w-[270px] text-sm leading-relaxed text-[var(--text-muted)]">
              AI names it and suggests the age group and value. You check, then save.
            </p>

            <button
              type="button"
              onClick={() => setScreen('log')}
              className="mt-6 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline-offset-4 hover:underline transition-colors px-3 py-1.5 rounded-lg cursor-pointer"
            >
              {todayCount} {todayCount === 1 ? 'gift' : 'gifts'} logged today
            </button>
          </main>

          {/* Subtle Bottom Quick Actions */}
          <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-medium text-[var(--text-muted)] no-print">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 hover:text-[var(--accent-link)] transition-colors py-2 px-2 rounded-lg cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Upload photo
            </button>
            <span aria-hidden="true" className="text-[var(--border-strong)]">
              •
            </span>
            <button
              type="button"
              onClick={openManualEntry}
              className="flex items-center gap-1.5 hover:text-[var(--accent-link)] transition-colors py-2 px-2 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Manual entry
            </button>
            <span aria-hidden="true" className="text-[var(--border-strong)]">
              •
            </span>
            <button
              type="button"
              onClick={(e) => openFeedbackDialog(e.currentTarget)}
              className="flex items-center gap-1.5 hover:text-[var(--accent-link)] transition-colors py-2 px-2 rounded-lg cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              Feedback
            </button>
          </footer>
        </div>
      )}

      {/* LOG & END-OF-DAY REPORT SCREEN */}
      {screen === 'log' && (
        <div className="flex-1 flex flex-col px-4 pt-4 pb-10">
          {/* Header Row */}
          <header className="flex flex-wrap items-center justify-between gap-2 no-print">
            <button
              type="button"
              onClick={() => setScreen('capture')}
              className="flex items-center gap-1 text-sm font-semibold text-[var(--accent-link)] hover:text-[var(--accent-link-hover)] py-1 px-1.5 rounded-lg cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              Capture
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openSettings}
                aria-label="Open settings"
                title="Settings"
                className="p-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4" aria-hidden="true" />
              </button>
              <div
                role="status"
                className={`flex items-center gap-1.5 text-xs font-semibold ${
                  syncStatus === 'shared'
                    ? 'text-[var(--accent-green-text)]'
                    : syncStatus === 'error'
                      ? 'text-[var(--alert-text)]'
                      : 'text-[var(--text-muted)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full ${
                    syncStatus === 'shared'
                      ? 'bg-[var(--accent-green-dot)]'
                      : syncStatus === 'offline'
                        ? 'bg-[var(--text-muted)]'
                        : 'bg-[var(--alert-dot)] animate-pulse'
                  }`}
                />
                <span>
                  {syncStatus === 'shared'
                    ? 'Shared log'
                    : syncStatus === 'offline'
                      ? 'Offline - cached'
                      : syncStatus === 'pending'
                        ? 'Pending changes'
                        : syncStatus === 'error'
                          ? 'Shared log error'
                          : 'Syncing'}
                </span>
              </div>
            </div>
          </header>

          <main className="flex-1 flex flex-col">
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Today’s log
            </h1>
            {(syncError || legacyEntriesCount > 0) && (
              <div className="mt-3 space-y-2 no-print">
                {syncError && (
                  <p role="alert" className="rounded-lg border border-[var(--alert-border)] bg-[var(--alert-bg)] px-3 py-2 text-xs text-[var(--alert-text)]">
                    {syncError}
                  </p>
                )}
                {legacyEntriesCount > 0 && !importComplete && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2">
                    <span className="text-xs text-[var(--text-secondary)]">
                      {legacyEntriesCount} entries remain on this device
                    </span>
                    <button
                      type="button"
                      onClick={importLegacyEntries}
                      disabled={importBusy}
                      className="shrink-0 text-xs font-semibold text-[var(--accent-link)] disabled:opacity-50"
                    >
                      {importBusy ? 'Importing...' : 'Import to shared log'}
                    </button>
                  </div>
                )}
                {importStatus && (
                  <p role="status" className="text-xs text-[var(--text-secondary)]">
                    {importStatus}
                  </p>
                )}
              </div>
            )}

            {/* Segmented Switcher */}
            <div
              role="tablist"
              aria-label="Log views"
              className="mt-4 grid grid-cols-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-0.5 no-print"
            >
              <button
                type="button"
                role="tab"
                id="tab-live"
                aria-selected={logTab === 'live'}
                aria-controls="panel-live"
                onClick={() => setLogTab('live')}
                className={`py-2 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                  logTab === 'live'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Live log
              </button>
              <button
                type="button"
                role="tab"
                id="tab-report"
                aria-selected={logTab === 'report'}
                aria-controls="panel-report"
                onClick={() => setLogTab('report')}
                className={`py-2 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                  logTab === 'report'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                End-of-day report
              </button>
            </div>

            {/* Day Selector & CSV Button */}
            <div className="mt-4 flex items-center justify-between gap-2 no-print">
              <div className="flex items-center gap-2.5">
                <label htmlFor="day-select" className="text-xs font-medium text-[var(--text-muted)]">
                  Day
                </label>
                <select
                  id="day-select"
                  value={selectedDay}
                  onChange={(e) => setSelectedDay(e.target.value)}
                  className="bg-[var(--bg-input)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-medium rounded-lg px-3 py-1.5"
                >
                  {availableDays.map((day) => (
                    <option key={day} value={day}>
                      {formatDisplayDate(day)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={downloadCsv}
                disabled={dayItems.length === 0}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[var(--accent-green)] text-[var(--accent-green-on)] hover:bg-[var(--accent-green-hover)] disabled:opacity-45 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download CSV
              </button>
            </div>

            {/* TAB 1: LIVE LOG */}
            {logTab === 'live' && (
              <div
                id="panel-live"
                role="tabpanel"
                aria-labelledby="tab-live"
                className="mt-4 flex-1 flex flex-col"
              >
                {dayItems.length === 0 ? (
                  <div className="my-auto py-16 text-center">
                    <p className="text-sm text-[var(--text-muted)]">
                      No gifts logged for this day yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => setScreen('capture')}
                      className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-xs font-semibold text-[var(--accent-on-primary)] transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" aria-hidden="true" />
                      Snap first gift
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="divide-y divide-[var(--border-subtle)]">
                      {dayItems.map((item) => (
                        <div key={item.id} className="py-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => openEditDialog(item, e.currentTarget)}
                            aria-label={`View and edit ${item.description}, Ages ${item.ageGroup}, ${item.valueBracket}`}
                            className="flex-1 min-w-0 flex items-center gap-3 text-left rounded-xl p-1.5 -ml-1.5 hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer"
                          >
                            {item.thumbnail ? (
                              <img
                                src={item.thumbnail}
                                alt=""
                                aria-hidden="true"
                                className="w-11 h-11 rounded-full object-cover bg-[var(--bg-surface-subtle)] shrink-0 border border-[var(--border-subtle)]"
                              />
                            ) : (
                              <div
                                aria-hidden="true"
                                className="w-11 h-11 rounded-full bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0 text-xs font-semibold text-[var(--accent-gold-text)]"
                              >
                                {item.quantity > 1 ? `x${item.quantity}` : '🎁'}
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                                {item.description}
                                {item.quantity > 1 ? ` (x${item.quantity})` : ''}
                              </p>
                              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                                Ages {item.ageGroup} · {item.timeStr}
                                {item.pending ? ' · Pending sync' : ''}
                              </p>
                            </div>

                            <span className="text-xs font-semibold text-[var(--text-secondary)] shrink-0">
                              {item.valueBracket}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteItem(item.id)}
                            aria-label={`Delete ${item.description}`}
                            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-link)] hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="mt-6 flex justify-end">
                      <button
                        type="button"
                        onClick={clearSelectedDay}
                        className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent-link)] underline-offset-4 hover:underline transition-colors py-1 px-2 rounded-lg cursor-pointer"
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
              <div
                id="panel-report"
                role="tabpanel"
                aria-labelledby="tab-report"
                className="mt-4 space-y-6"
              >
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  {formatLongDate(selectedDay)}
                </p>

                {/* 3 Summary Stat Cards */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 shadow-2xs">
                    <div className="text-2xl font-bold text-[var(--text-primary)]">
                      {stats.totalGifts}
                    </div>
                    <div className="text-[0.6875rem] font-medium text-[var(--text-muted)] mt-1">
                      Total gifts
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 shadow-2xs">
                    <div className="text-2xl font-bold text-[var(--text-primary)]">
                      {stats.entries}
                    </div>
                    <div className="text-[0.6875rem] font-medium text-[var(--text-muted)] mt-1">
                      Log entries
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 shadow-2xs">
                    <div className="text-2xl font-bold text-[var(--accent-gold-text)]">
                      ${stats.totalValue.toFixed(2)}
                    </div>
                    <div className="text-[0.6875rem] font-medium text-[var(--text-muted)] mt-1">
                      Est. value
                    </div>
                  </div>
                </div>

                {/* By Age Group Bars */}
                <section aria-labelledby="heading-age-group">
                  <h2
                    id="heading-age-group"
                    className="text-sm font-semibold text-[var(--text-primary)] mb-2.5"
                  >
                    By age group
                  </h2>
                  <div className="space-y-2.5">
                    {AGE_GROUPS.map((group) => {
                      const count = stats.ageCounts[group];
                      const pct = count > 0 ? Math.max(8, (count / stats.maxAge) * 100) : 0;
                      return (
                        <div key={group} className="flex items-center gap-3 text-xs">
                          <span className="w-11 text-[var(--text-secondary)] font-medium">
                            {group}
                          </span>
                          <div
                            role="progressbar"
                            aria-label={`Age group ${group}: ${count} gifts`}
                            aria-valuenow={count}
                            aria-valuemin={0}
                            aria-valuemax={stats.maxAge}
                            className="flex-1 h-2.5 rounded-full bg-[var(--bar-track)] overflow-hidden"
                          >
                            {pct > 0 && (
                              <div
                                className="h-full rounded-full bg-[var(--bar-age)]"
                                style={{ width: `${pct}%` }}
                              />
                            )}
                          </div>
                          <span className="w-5 text-right font-semibold text-[var(--text-primary)]">
                            {count}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* By Estimated Value Bars */}
                <section aria-labelledby="heading-value-bracket">
                  <h2
                    id="heading-value-bracket"
                    className="text-sm font-semibold text-[var(--text-primary)] mb-2.5"
                  >
                    By estimated value
                  </h2>
                  <div className="space-y-2.5">
                    {VALUE_BRACKETS.map((bracket) => {
                      const count = stats.valueCounts[bracket];
                      const pct = count > 0 ? Math.max(8, (count / stats.maxVal) * 100) : 0;
                      return (
                        <div key={bracket} className="flex items-center gap-3 text-xs">
                          <span className="w-12 text-[var(--text-secondary)] font-medium">
                            {bracket}
                          </span>
                          <div
                            role="progressbar"
                            aria-label={`Value bracket ${bracket}: ${count} gifts`}
                            aria-valuenow={count}
                            aria-valuemin={0}
                            aria-valuemax={stats.maxVal}
                            className="flex-1 h-2.5 rounded-full bg-[var(--bar-track)] overflow-hidden"
                          >
                            {pct > 0 && (
                              <div
                                className="h-full rounded-full bg-[var(--bar-value)]"
                                style={{ width: `${pct}%` }}
                              />
                            )}
                          </div>
                          <span className="w-5 text-right font-semibold text-[var(--text-primary)]">
                            {count}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Binder Matrix Table */}
                <section aria-labelledby="heading-kiosk-sheet">
                  <div className="flex items-center justify-between mb-2">
                    <h2
                      id="heading-kiosk-sheet"
                      className="text-sm font-semibold text-[var(--text-primary)]"
                    >
                      Kiosk log sheet
                    </h2>
                    <div className="flex items-center gap-2 no-print">
                      <button
                        type="button"
                        onClick={copySummary}
                        className="flex items-center gap-1 text-[0.6875rem] font-semibold px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] border border-[var(--border-strong)] text-[var(--text-secondary)] transition-colors cursor-pointer"
                      >
                        {copied ? (
                          <Check
                            className="w-3 h-3 text-[var(--accent-green-text)]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Copy className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="flex items-center gap-1 text-[0.6875rem] font-semibold px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] border border-[var(--border-strong)] text-[var(--text-secondary)] transition-colors cursor-pointer"
                      >
                        <Printer className="w-3 h-3" aria-hidden="true" />
                        Print
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xs">
                    <table className="w-full text-[0.6875rem] text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]">
                          <th scope="col" className="py-2 px-2.5 font-semibold">
                            Gift description
                          </th>
                          <th scope="col" className="py-2 px-1.5 text-center font-semibold">
                            Qty
                          </th>
                          {AGE_GROUPS.map((g) => (
                            <th
                              scope="col"
                              key={g}
                              className="py-2 px-1.5 text-center font-semibold whitespace-nowrap"
                            >
                              {g}
                            </th>
                          ))}
                          {VALUE_BRACKETS.map((v) => (
                            <th
                              scope="col"
                              key={v}
                              className="py-2 px-1.5 text-center font-semibold whitespace-nowrap"
                            >
                              {v}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {dayItems.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2 px-2.5 text-[var(--text-primary)] max-w-[130px] md:max-w-[200px] truncate">
                              {item.description}
                            </td>
                            <td className="py-2 px-1.5 text-center text-[var(--text-secondary)]">
                              {item.quantity}
                            </td>
                            {AGE_GROUPS.map((g) => (
                              <td
                                key={g}
                                className="py-2 px-1.5 text-center font-bold text-[var(--accent-link)]"
                              >
                                {item.ageGroup === g ? (
                                  <span aria-label={`Age ${g}`}>✓</span>
                                ) : (
                                  ''
                                )}
                              </td>
                            ))}
                            {VALUE_BRACKETS.map((v) => (
                              <td
                                key={v}
                                className="py-2 px-1.5 text-center font-bold text-[var(--accent-green-text)]"
                              >
                                {item.valueBracket === v ? (
                                  <span aria-label={`Value ${v}`}>✓</span>
                                ) : (
                                  ''
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] font-semibold text-[var(--accent-gold-text)]">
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
                </section>
              </div>
            )}
          </main>

          <footer className="mt-8 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-center no-print">
            <button
              type="button"
              onClick={(e) => openFeedbackDialog(e.currentTarget)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent-link)] transition-colors py-1.5 px-3 rounded-lg cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              Share feedback
            </button>
          </footer>
        </div>
      )}

      {/* SETTINGS SCREEN */}
      {screen === 'settings' && (
        <div className="flex-1 flex flex-col px-4 pt-4 pb-10">
          <header className="flex items-center justify-between gap-2 no-print">
            <button
              type="button"
              onClick={closeSettings}
              className="flex items-center gap-1 text-sm font-semibold text-[var(--accent-link)] hover:text-[var(--accent-link-hover)] py-1 px-1.5 rounded-lg cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              {previousScreen === 'log' ? 'Today’s log' : 'Capture'}
            </button>
          </header>

          <main className="mt-2 space-y-5 flex-1">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                Settings
              </h1>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Customize display options for this device.
              </p>
            </div>

            {/* Text Size Card */}
            <section
              aria-labelledby="settings-text-size-heading"
              className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-4 shadow-2xs"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2
                    id="settings-text-size-heading"
                    className="text-base font-semibold text-[var(--text-primary)]"
                  >
                    Text size
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Adjust text across navigation, forms, and logs.
                  </p>
                </div>
                <span
                  role="status"
                  aria-live="polite"
                  className="text-xs font-semibold text-[var(--accent-link)]"
                >
                  {currentFontScaleOption.percent} · {currentFontScaleOption.label}
                </span>
              </div>

              {/* Decrease / Increase Controls */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFontScale((prev) => stepFontScale(prev, -1))}
                  disabled={!canDecreaseFontScale(fontScale)}
                  aria-label="Decrease text size"
                  className="min-h-[44px] py-2.5 px-3 rounded-xl bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-strong)] text-sm font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Minus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>A− Smaller</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFontScale((prev) => stepFontScale(prev, 1))}
                  disabled={!canIncreaseFontScale(fontScale)}
                  aria-label="Increase text size"
                  className="min-h-[44px] py-2.5 px-3 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-sm font-semibold text-[var(--accent-on-primary)] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>A+ Larger</span>
                </button>
              </div>

              {/* Preset Step Pills */}
              <fieldset>
                <legend className="sr-only">Text size presets</legend>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {FONT_SCALES.map((preset) => {
                    const active = fontScale === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFontScale(preset.id)}
                        className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center justify-center gap-1 cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-on-primary)] ring-2 ring-[var(--accent-primary-ring)]'
                            : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Reset Control */}
              <button
                type="button"
                onClick={() => setFontScale(DEFAULT_FONT_SCALE)}
                disabled={isDefaultFontScale(fontScale)}
                className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Reset to default (100%)
              </button>

              {/* Live Preview */}
              <div className="rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] p-3 space-y-1">
                <p className="text-[0.6875rem] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Preview
                </p>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                      Lego City Fire Truck (x2)
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">Ages 6-9 · 2:15 PM</p>
                  </div>
                  <span className="text-xs font-semibold text-[var(--text-secondary)] shrink-0">
                    $15-25
                  </span>
                </div>
              </div>
            </section>

            {/* Color Theme Card */}
            <section
              aria-labelledby="settings-theme-heading"
              className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3 shadow-2xs"
            >
              <div>
                <h2
                  id="settings-theme-heading"
                  className="text-base font-semibold text-[var(--text-primary)]"
                >
                  Color theme
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Match your device or choose Light or Dark mode.
                </p>
              </div>
              <ThemeSwitcher
                preference={themePreference}
                onChange={setThemePreference}
              />
            </section>
          </main>
        </div>
      )}

      {/* LIVE CAMERA VIEWFINDER OVERLAY */}
      {cameraOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Camera viewfinder"
          className="fixed inset-0 z-50 bg-black flex flex-col justify-between"
        >
          <div className="flex items-center justify-between p-4 bg-gradient-to-b from-black/80 to-transparent z-10">
            <button
              type="button"
              onClick={stopCamera}
              className="px-3 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <span className="text-xs font-semibold text-[#F2D0A9]">Center gift in frame</span>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                fileInputRef.current?.click();
              }}
              className="px-3 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Gallery
            </button>
          </div>

          <div className="relative flex-1 flex items-center justify-center overflow-hidden">
            {cameraError ? (
              <div role="alert" className="px-6 text-center space-y-4">
                <AlertCircle className="w-10 h-10 text-[#F0B6C0] mx-auto" aria-hidden="true" />
                <p className="text-sm text-white">{cameraError}</p>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    fileInputRef.current?.click();
                  }}
                  className="px-4 py-2 rounded-full bg-[#8F2231] hover:bg-[#A62A3B] text-white text-xs font-semibold cursor-pointer"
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
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute w-64 h-64 rounded-3xl border-2 border-[#F2D0A9]/70 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]"
                />
              </>
            )}
          </div>

          <div className="p-8 bg-gradient-to-t from-black/90 to-transparent flex items-center justify-center">
            <button
              type="button"
              onClick={handleCaptureFrame}
              disabled={!!cameraError}
              aria-label="Take photo"
              className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center active:scale-90 transition-transform disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <span className="w-16 h-16 rounded-full bg-[#8F2231]" />
            </button>
          </div>
        </div>
      )}

      {/* ANALYZING SPINNER OVERLAY */}
      {analyzing && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 bg-[var(--bg-overlay)] backdrop-blur-sm flex flex-col items-center justify-center px-6 text-center"
        >
          <div className="w-16 h-16 rounded-full bg-[var(--accent-primary-soft)] border border-[var(--accent-primary-ring)] flex items-center justify-center animate-pulse">
            <Sparkles className="w-8 h-8 text-[var(--accent-link)]" aria-hidden="true" />
          </div>
          <p className="mt-4 text-base font-semibold text-[var(--text-primary)]">
            Identifying gift…
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">Estimating age group and value</p>
        </div>
      )}

      {/* CONFIRMATION MODAL */}
      {draft && !analyzing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-gift-title"
          className="fixed inset-0 z-50 bg-[var(--bg-backdrop)] backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
        >
          <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {draft.thumbnail && (
                  <img
                    src={draft.thumbnail}
                    alt="Captured gift preview"
                    className="w-11 h-11 rounded-xl object-cover border border-[var(--border-subtle)]"
                  />
                )}
                <div>
                  <h2
                    id="confirm-gift-title"
                    className="text-base font-bold text-[var(--text-primary)]"
                  >
                    Confirm gift
                  </h2>
                  <p className="text-[0.6875rem] text-[var(--text-muted)]">
                    Check details before logging
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDraft(null)}
                aria-label="Close confirm gift dialog"
                className="p-1.5 rounded-full bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {aiError && (
              <div
                role="alert"
                className="flex items-start gap-2 text-xs font-medium text-[var(--alert-text)] bg-[var(--alert-bg)] border border-[var(--alert-border)] rounded-xl px-3 py-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{aiError}</span>
              </div>
            )}

            {/* Description & Qty */}
            <div className="grid grid-cols-4 gap-2">
              <div className="col-span-3">
                <label
                  htmlFor="gift-description"
                  className="block text-[0.6875rem] font-medium text-[var(--text-secondary)] mb-1"
                >
                  Gift description
                </label>
                <input
                  ref={descriptionInputRef}
                  id="gift-description"
                  type="text"
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  placeholder="e.g., Lego City Fire Truck"
                  className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-strong)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div>
                <label
                  htmlFor="gift-quantity"
                  className="block text-[0.6875rem] font-medium text-[var(--text-secondary)] mb-1"
                >
                  Qty
                </label>
                <input
                  id="gift-quantity"
                  type="number"
                  min="1"
                  max="99"
                  value={draft.quantity}
                  onChange={(e) => setDraft({ ...draft, quantity: e.target.value })}
                  className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-strong)] px-2.5 py-2 text-sm text-center text-[var(--text-primary)]"
                />
              </div>
            </div>

            {/* Age Group Pills */}
            <fieldset>
              <legend className="block text-[0.6875rem] font-medium text-[var(--text-secondary)] mb-1.5">
                Age group
              </legend>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {AGE_GROUPS.map((group) => {
                  const selected = draft.ageGroup === group;
                  return (
                    <button
                      key={group}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setDraft({ ...draft, ageGroup: group })}
                      className={`py-2 px-1 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center justify-center gap-0.5 cursor-pointer ${
                        selected
                          ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-on-primary)] ring-2 ring-[var(--accent-primary-ring)]'
                          : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                      <span>{group}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Estimated Value Pills */}
            <fieldset>
              <legend className="block text-[0.6875rem] font-medium text-[var(--text-secondary)] mb-1.5">
                Estimated value
              </legend>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {VALUE_BRACKETS.map((bracket) => {
                  const selected = draft.valueBracket === bracket;
                  return (
                    <button
                      key={bracket}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          valueBracket: bracket,
                          estimatedPrice: defaultPriceForBracket(bracket)
                        })
                      }
                      className={`py-2 px-0.5 rounded-xl text-[0.6875rem] font-semibold border transition-colors inline-flex items-center justify-center gap-0.5 cursor-pointer ${
                        selected
                          ? 'bg-[var(--accent-green)] border-[var(--accent-green)] text-[var(--accent-green-on)] ring-2 ring-[var(--accent-green-text)]/40'
                          : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                      <span>{bracket}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Action Buttons */}
            <div className="pt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  startCamera();
                }}
                className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Retake
              </button>
              <button
                type="button"
                onClick={() => saveDraft(true)}
                className="flex-1 py-2.5 rounded-xl bg-[var(--accent-green)] hover:bg-[var(--accent-green-hover)] text-xs font-semibold text-[var(--accent-green-on)] transition-colors cursor-pointer"
              >
                Save &amp; Next
              </button>
              <button
                type="button"
                onClick={() => saveDraft(false)}
                className="flex-1 py-2.5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-xs font-semibold text-[var(--accent-on-primary)] transition-colors cursor-pointer"
              >
                Save to Log
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GIFT DETAIL & EDIT DIALOG */}
      {editingItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gift-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeEditDialog();
          }}
          className="fixed inset-0 z-50 bg-[var(--bg-backdrop)] backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
        >
          <form
            ref={editDialogRef}
            tabIndex={-1}
            onKeyDown={handleEditDialogKeyDown}
            onSubmit={saveEditingItem}
            className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4 shadow-2xl focus:outline-none"
          >
            {/* Dialog Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2
                    id="gift-detail-title"
                    className="text-base font-bold text-[var(--text-primary)]"
                  >
                    Gift details
                  </h2>
                  {hasUnsavedChanges && (
                    <span
                      role="status"
                      aria-live="polite"
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--alert-bg)] border border-[var(--alert-border)] px-2 py-0.5 text-[0.625rem] font-semibold text-[var(--alert-text)]"
                    >
                      <Pencil className="w-2.5 h-2.5" aria-hidden="true" />
                      Unsaved changes
                    </span>
                  )}
                </div>
                <p className="text-[0.6875rem] text-[var(--text-muted)] mt-0.5">
                  Logged {formatDisplayDate(editingItem.dateKey)} · {editingItem.timeStr}
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditDialog}
                aria-label="Close gift details dialog"
                className="p-1.5 rounded-full bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Expanded Photo Preview */}
            {editingItem.photo || editingItem.thumbnail ? (
              <div className="rounded-2xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] overflow-hidden flex items-center justify-center">
                <img
                  src={editingItem.photo || editingItem.thumbnail}
                  alt={`Photo of ${editingItem.description.trim() || 'logged gift'}`}
                  className="w-full max-h-60 object-contain"
                />
              </div>
            ) : (
              <div className="rounded-2xl bg-[var(--bg-surface-subtle)] border border-dashed border-[var(--border-strong)] py-6 px-4 flex flex-col items-center justify-center text-center gap-1.5 text-[var(--text-muted)]">
                <ImageOff className="w-6 h-6" aria-hidden="true" />
                <span className="text-xs font-medium">No photo captured for this entry</span>
              </div>
            )}

            {/* Description & Qty */}
            <div className="grid grid-cols-4 gap-2">
              <div className="col-span-3">
                <label
                  htmlFor="edit-gift-description"
                  className="block text-[0.6875rem] font-medium text-[var(--text-secondary)] mb-1"
                >
                  Gift description
                </label>
                <input
                  id="edit-gift-description"
                  type="text"
                  maxLength={50}
                  value={editingItem.description}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, description: e.target.value })
                  }
                  aria-invalid={isEditDescriptionEmpty}
                  aria-describedby={isEditDescriptionEmpty ? 'edit-description-error' : undefined}
                  placeholder="e.g., Lego City Fire Truck"
                  className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-strong)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-gift-quantity"
                  className="block text-[0.6875rem] font-medium text-[var(--text-secondary)] mb-1"
                >
                  Qty
                </label>
                <input
                  id="edit-gift-quantity"
                  type="number"
                  min="1"
                  max="99"
                  value={editingItem.quantity}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, quantity: e.target.value })
                  }
                  className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-strong)] px-2.5 py-2 text-sm text-center text-[var(--text-primary)]"
                />
              </div>
            </div>

            {isEditDescriptionEmpty && (
              <div
                id="edit-description-error"
                role="alert"
                className="flex items-center gap-2 text-xs font-medium text-[var(--alert-text)] bg-[var(--alert-bg)] border border-[var(--alert-border)] rounded-xl px-3 py-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Please enter a gift description before saving.</span>
              </div>
            )}

            {/* Age Group Pills */}
            <fieldset>
              <legend className="block text-[0.6875rem] font-medium text-[var(--text-secondary)] mb-1.5">
                Age group
              </legend>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {AGE_GROUPS.map((group) => {
                  const selected = editingItem.ageGroup === group;
                  return (
                    <button
                      key={group}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setEditingItem({ ...editingItem, ageGroup: group })}
                      className={`py-2 px-1 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center justify-center gap-0.5 cursor-pointer ${
                        selected
                          ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-on-primary)] ring-2 ring-[var(--accent-primary-ring)]'
                          : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                      <span>{group}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Estimated Value Pills */}
            <fieldset>
              <legend className="block text-[0.6875rem] font-medium text-[var(--text-secondary)] mb-1.5">
                Estimated value
              </legend>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {VALUE_BRACKETS.map((bracket) => {
                  const selected = editingItem.valueBracket === bracket;
                  return (
                    <button
                      key={bracket}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setEditingItem({
                          ...editingItem,
                          valueBracket: bracket
                        })
                      }
                      className={`py-2 px-0.5 rounded-xl text-[0.6875rem] font-semibold border transition-colors inline-flex items-center justify-center gap-0.5 cursor-pointer ${
                        selected
                          ? 'bg-[var(--accent-green)] border-[var(--accent-green)] text-[var(--accent-green-on)] ring-2 ring-[var(--accent-green-text)]/40'
                          : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                      <span>{bracket}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Footer Action Buttons */}
            <div className="pt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={closeEditDialog}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                {hasUnsavedChanges ? 'Discard changes' : 'Close'}
              </button>
              <button
                type="submit"
                disabled={!hasUnsavedChanges || isEditDescriptionEmpty}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 text-xs font-semibold text-[var(--accent-on-primary)] transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                Save changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* USER FEEDBACK DIALOG */}
      {feedbackOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="feedback-dialog-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !feedbackSubmitting) {
              closeFeedbackDialog();
            }
          }}
          className="fixed inset-0 z-50 bg-[var(--bg-backdrop)] backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
        >
          <div
            ref={feedbackDialogRef}
            onKeyDown={handleFeedbackDialogKeyDown}
            className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 shadow-2xl"
          >
            {feedbackSubmitted ? (
              <div role="status" aria-live="polite" className="space-y-5">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={closeFeedbackDialog}
                    aria-label="Close feedback dialog"
                    className="p-1.5 rounded-full bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-col items-center text-center px-2 pb-1">
                  <div className="w-14 h-14 rounded-full bg-[var(--accent-green-soft)] flex items-center justify-center">
                    <Check
                      className="w-7 h-7 text-[var(--accent-green-text)] stroke-[2.5]"
                      aria-hidden="true"
                    />
                  </div>
                  <h2
                    id="feedback-dialog-title"
                    className="mt-4 text-lg font-bold text-[var(--text-primary)]"
                  >
                    Thank you!
                  </h2>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    Your feedback was received.
                  </p>
                </div>

                <button
                  ref={feedbackDoneButtonRef}
                  type="button"
                  onClick={closeFeedbackDialog}
                  className="w-full py-2.5 px-4 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-sm font-semibold text-[var(--accent-on-primary)] transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={submitFeedback} className="space-y-4">
                {/* Dialog Header */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2
                      id="feedback-dialog-title"
                      className="text-base font-bold text-[var(--text-primary)]"
                    >
                      Share feedback
                    </h2>
                    <p className="text-[0.6875rem] text-[var(--text-muted)] mt-0.5">
                      Tell us how your shift is going
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeFeedbackDialog}
                    disabled={feedbackSubmitting}
                    aria-label="Close feedback dialog"
                    className="p-1.5 rounded-full bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] transition-colors cursor-pointer disabled:opacity-45"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Happy / Meh / Sad Sentiment Selector */}
                <fieldset>
                  <legend className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
                    How was your experience?
                  </legend>
                  <div className="grid grid-cols-3 gap-2">
                    {FEEDBACK_OPTIONS.map(({ value, label, Icon }, idx) => {
                      const selected = feedbackSentiment === value;
                      return (
                        <button
                          key={value}
                          ref={idx === 0 ? feedbackFirstOptionRef : undefined}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setFeedbackSentiment(value);
                            if (feedbackError) setFeedbackError('');
                          }}
                          className={`relative min-h-[78px] py-3 px-2 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-on-primary)] ring-2 ring-[var(--accent-primary-ring)]'
                              : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]'
                          }`}
                        >
                          {selected && (
                            <span
                              aria-hidden="true"
                              className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[var(--accent-on-primary)] text-[var(--accent-primary)] flex items-center justify-center"
                            >
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          )}
                          <Icon className="w-6 h-6" aria-hidden="true" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Optional Comment Textbox */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="feedback-comment"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Comments (optional)
                    </label>
                    <span className="text-[0.6875rem] text-[var(--text-muted)]" aria-live="polite">
                      {feedbackComment.length}/{FEEDBACK_MAX_COMMENT}
                    </span>
                  </div>
                  <textarea
                    id="feedback-comment"
                    rows={3}
                    maxLength={FEEDBACK_MAX_COMMENT}
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="What worked well or could be improved? (optional)"
                    className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-strong)] px-3 py-2 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-none"
                  />
                </div>

                {/* Retryable Inline Error */}
                {feedbackError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 text-xs font-medium text-[var(--alert-text)] bg-[var(--alert-bg)] border border-[var(--alert-border)] rounded-xl px-3 py-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{feedbackError}</span>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closeFeedbackDialog}
                    disabled={feedbackSubmitting}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-45"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!feedbackSentiment || feedbackSubmitting}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 text-xs font-semibold text-[var(--accent-on-primary)] transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    {feedbackSubmitting ? 'Sending…' : 'Send feedback'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      <Analytics />
    </div>
  );
}
