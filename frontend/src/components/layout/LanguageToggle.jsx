import React, { useState, useRef, useEffect, useMemo } from 'react';
import { AVAILABLE_LANGUAGES, useLanguage } from '../../context/LanguageContext';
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
  const [regionFilter, setRegionFilter] = useState('all');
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
    return AVAILABLE_LANGUAGES.filter((lang) => {
      if (regionFilter !== 'all' && lang.region !== regionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        lang.name.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.short.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q)
      );
    });
  }, [query, regionFilter]);

  const indianCount = useMemo(
    () => AVAILABLE_LANGUAGES.filter((lang) => lang.region === 'indian').length,
    []
  );
  const globalCount = AVAILABLE_LANGUAGES.length - indianCount;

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
        title="Choose app language"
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
          aria-label="Choose app language"
        >
          <div className="language-panel-header">
            <div>
              <div className="language-panel-title">Languages ({AVAILABLE_LANGUAGES.length})</div>
              <div className="language-panel-sub">Indian and global translations</div>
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
              placeholder="Search 100 languages..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search languages"
            />
            <div className="language-filter-tabs" role="group" aria-label="Filter languages by region">
              <button
                type="button"
                className={`language-filter-tab ${regionFilter === 'all' ? 'active' : ''}`}
                onClick={() => setRegionFilter('all')}
              >
                All ({AVAILABLE_LANGUAGES.length})
              </button>
              <button
                type="button"
                className={`language-filter-tab ${regionFilter === 'indian' ? 'active' : ''}`}
                onClick={() => setRegionFilter('indian')}
              >
                Indian ({indianCount})
              </button>
              <button
                type="button"
                className={`language-filter-tab ${regionFilter === 'global' ? 'active' : ''}`}
                onClick={() => setRegionFilter('global')}
              >
                Global ({globalCount})
              </button>
            </div>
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
