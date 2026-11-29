import React, { useState, useRef, useEffect, useMemo } from 'react';
import { INDIAN_LANGUAGES, useLanguage } from '../../context/LanguageContext';
import { GlobeIcon, CheckCircleIcon } from '../common/VayuIcons';

export default function LanguageToggle() {
  const {
    language,
    activeLanguageObj,
    isTranslated,
    translating,
    selectLanguage,
    resetToEnglish
  } = useLanguage();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
      setTimeout(() => {
        if (searchRef.current) searchRef.current.focus();
      }, 30);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INDIAN_LANGUAGES;
    return INDIAN_LANGUAGES.filter(
      (lang) =>
        lang.name.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.short.toLowerCase().includes(q)
    );
  }, [query]);

  function handleSelect(code) {
    setOpen(false);
    setQuery('');
    if (code !== language) {
      selectLanguage(code);
    }
  }

  return (
    <div className="language-toggle-wrapper notranslate" translate="no" ref={wrapperRef}>
      <button
        type="button"
        className={`language-toggle-btn ${isTranslated ? 'is-active' : ''}`}
        aria-label={`Translate page language, current: ${activeLanguageObj.name}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Translate to Indian languages"
        onClick={() => setOpen((prev) => !prev)}
      >
        <GlobeIcon size={15} />
        <span className="language-toggle-code">
          {translating ? '...' : activeLanguageObj.short}
        </span>
      </button>

      {open && (
        <div
          className="language-dropdown-panel"
          role="dialog"
          aria-label="Select Indian language for translation"
        >
          <div className="language-panel-header">
            <div>
              <div className="language-panel-title">Indian Languages</div>
              <div className="language-panel-sub">Translate all page text</div>
            </div>
            {isTranslated && (
              <button
                type="button"
                className="language-reset-btn"
                onClick={() => {
                  setOpen(false);
                  setQuery('');
                  resetToEnglish();
                }}
              >
                English
              </button>
            )}
          </div>

          <div className="language-search-box">
            <input
              ref={searchRef}
              type="text"
              className="form-input language-search-input"
              placeholder="Search Hindi, Tamil, Telugu, Bengali..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search languages"
            />
          </div>

          <div className="language-grid" role="listbox" aria-label="Available languages">
            {filteredLanguages.length === 0 ? (
              <div className="language-empty">No matching language found.</div>
            ) : (
              filteredLanguages.map((lang) => {
                const active = lang.code === language;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={`language-option ${active ? 'active' : ''}`}
                    onClick={() => handleSelect(lang.code)}
                  >
                    <span className="language-option-text">
                      <span className="language-option-native">{lang.nativeName}</span>
                      <span className="language-option-name">{lang.name}</span>
                    </span>
                    {active && <CheckCircleIcon size={14} />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
