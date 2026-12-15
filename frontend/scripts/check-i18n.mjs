import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localesDir = path.resolve(__dirname, '..', 'src', 'i18n', 'locales');

function findDuplicateKeys(rawJson, fileName) {
  const duplicates = [];
  const stack = [];
  const tokenRegex = /"([^"\\]*(?:\\.[^"\\]*)*)"\s*:|([{}[\]])/g;
  let match;
  while ((match = tokenRegex.exec(rawJson)) !== null) {
    if (match[2] === '{') {
      stack.push(new Set());
    } else if (match[2] === '}') {
      stack.pop();
    } else if (match[1] !== undefined && stack.length > 0) {
      const current = stack[stack.length - 1];
      if (current.has(match[1])) {
        duplicates.push(`${fileName}: duplicate key "${match[1]}"`);
      } else {
        current.add(match[1]);
      }
    }
  }
  return duplicates;
}

function flattenKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

function flattenStrings(obj, prefix = '', entries = {}) {
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flattenStrings(value, fullKey, entries);
    } else {
      entries[fullKey] = value;
    }
  }
  return entries;
}

export function validateLocales(dir = localesDir) {
  const errors = [];
  const parsed = {};
  const keySets = {};
  const fileNames = fs.readdirSync(dir).filter((file) => file.endsWith('.json')).sort();
  const files = ['en.json', ...fileNames.filter((file) => file !== 'en.json')];

  for (const file of files) {
    const lang = file.replace(/\.json$/, '');
    const fullPath = path.join(dir, file);
    if (!fs.existsSync(fullPath)) {
      errors.push(`Missing locale file: ${file}`);
      continue;
    }
    const raw = fs.readFileSync(fullPath, 'utf8');
    errors.push(...findDuplicateKeys(raw, file));
    parsed[lang] = JSON.parse(raw);
    keySets[lang] = new Set(flattenKeys(parsed[lang]));
  }

  if (keySets.en) {
    for (const lang of Object.keys(keySets).filter((code) => code !== 'en')) {
      if (!keySets[lang]) continue;
      for (const k of keySets.en) {
        if (!keySets[lang].has(k)) {
          errors.push(`Missing key in ${lang}.json: ${k}`);
        }
      }
      for (const k of keySets[lang]) {
        if (!keySets.en.has(k)) {
          errors.push(`Unused extra key in ${lang}.json: ${k}`);
        }
      }

      const sourceEntries = flattenStrings(parsed.en);
      const translatedEntries = flattenStrings(parsed[lang]);
      for (const [key, source] of Object.entries(sourceEntries)) {
        const translated = translatedEntries[key];
        if (typeof source !== 'string' || typeof translated !== 'string') continue;
        const sourcePlaceholders = [...source.matchAll(/\{\{([^}]+)\}\}/g)]
          .map((match) => match[1].trim())
          .sort();
        const translatedPlaceholders = [...translated.matchAll(/\{\{([^}]+)\}\}/g)]
          .map((match) => match[1].trim())
          .sort();
        if (JSON.stringify(sourcePlaceholders) !== JSON.stringify(translatedPlaceholders)) {
          errors.push(`Placeholder mismatch in ${lang}.json: ${key}`);
        }
      }
    }
  }

  return errors;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const errs = validateLocales();
  if (errs.length > 0) {
    console.error('i18n check failed:\n' + errs.join('\n'));
    process.exit(1);
  }
  console.log(`i18n check passed: ${fs.readdirSync(localesDir).filter((file) => file.endsWith('.json')).length} locales have matching keys and placeholders.`);
}
