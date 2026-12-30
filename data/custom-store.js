'use strict';

const fs = require('fs');
const path = require('path');

const CUSTOM_FILE = path.join(__dirname, 'custom-content.json');

const EMPTY_CUSTOM = {
  prioritizeCustom: true,
  timelineEvents: [],
  whoInRoomPrompts: [],
  hotTakePrompts: [],
  bluffPrompts: []
};

function sanitizeString(val, maxLen = 240) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function validateDate2026(dateStr) {
  const s = sanitizeString(dateStr, 20);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return s;
}

const DANISH_MONTHS = [
  'januar', 'februar', 'marts', 'april', 'maj', 'juni',
  'juli', 'august', 'september', 'oktober', 'november', 'december'
];

function formatDisplayDate(isoDate) {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const [, month, day] = parts;
  const monthName = DANISH_MONTHS[month - 1] || '';
  return `${day}. ${monthName}`;
}

function normalizeCustomContent(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};

  const timelineEvents = Array.isArray(input.timelineEvents)
    ? input.timelineEvents
        .map((item, idx) => {
          const title = sanitizeString(item && item.title, 140);
          const date = validateDate2026(item && item.date);
          if (!title || !date) return null;
          const fact = sanitizeString(item && item.fact, 200);
          const id = sanitizeString(item && item.id, 60) || `custom_t_${Date.now()}_${idx}`;
          return {
            id,
            date,
            displayDate: formatDisplayDate(date),
            title,
            category: 'Eget minde',
            fact: fact || 'Et internt 2026-minde fra selskabet!',
            isCustom: true
          };
        })
        .filter(Boolean)
    : [];

  const cleanTextList = (arr, maxLen = 200) =>
    Array.isArray(arr)
      ? arr.map((v) => sanitizeString(v, maxLen)).filter(Boolean)
      : [];

  return {
    prioritizeCustom: input.prioritizeCustom !== false,
    timelineEvents,
    whoInRoomPrompts: cleanTextList(input.whoInRoomPrompts, 220),
    hotTakePrompts: cleanTextList(input.hotTakePrompts, 220),
    bluffPrompts: cleanTextList(input.bluffPrompts, 220)
  };
}

function loadCustomContent() {
  try {
    if (!fs.existsSync(CUSTOM_FILE)) {
      fs.writeFileSync(CUSTOM_FILE, JSON.stringify(EMPTY_CUSTOM, null, 2), 'utf8');
      return normalizeCustomContent(EMPTY_CUSTOM);
    }
    const raw = fs.readFileSync(CUSTOM_FILE, 'utf8');
    return normalizeCustomContent(JSON.parse(raw));
  } catch (err) {
    console.error('[custom-store] Kunne ikke læse custom-content.json, bruger tom standard:', err.message);
    return normalizeCustomContent(EMPTY_CUSTOM);
  }
}

function saveCustomContent(data) {
  const normalized = normalizeCustomContent(data);
  const tmpFile = `${CUSTOM_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(normalized, null, 2), 'utf8');
  fs.renameSync(tmpFile, CUSTOM_FILE);
  return normalized;
}

module.exports = {
  CUSTOM_FILE,
  EMPTY_CUSTOM,
  loadCustomContent,
  saveCustomContent,
  normalizeCustomContent,
  formatDisplayDate
};
