import { useEffect, useRef, useState } from 'react';
import { Moon, Sun, Monitor, Globe, Check } from 'lucide-react';
import './WorkspaceTopControls.css';

const THEME_OPTIONS = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System Default', icon: Monitor }
];

const LANG_OPTIONS = [
  { id: 'en', short: 'EN', label: 'English' },
  { id: 'te', short: 'తె', label: 'తెలుగు (Telugu)' },
  { id: 'hi', short: 'हि', label: 'हिन्दी (Hindi)' }
];

export default function WorkspaceTopControls({
  themePreference,
  resolvedTheme,
  onThemeChange,
  language,
  onLanguageChange
}) {
  const [openMenu, setOpenMenu] = useState(null); // 'theme' | 'lang' | null
  const wrapRef = useRef(null);

  useEffect(() => {
    const onOutside = e => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    const onKey = e => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const activeLang = LANG_OPTIONS.find(l => l.id === language) || LANG_OPTIONS[0];

  return (
    <div className="yr-top-controls" ref={wrapRef} data-no-translate="true">
      {/* Language Switcher Pill */}
      <div className="yr-ctrl-wrap">
        <button
          type="button"
          className="yr-ctrl-btn yr-lang-btn"
          aria-label="Change language"
          aria-expanded={openMenu === 'lang'}
          title="Change dashboard language"
          onClick={() => setOpenMenu(prev => (prev === 'lang' ? null : 'lang'))}
        >
          <Globe size={16} />
          <span>{activeLang.short}</span>
        </button>

        {openMenu === 'lang' && (
          <div className="yr-lang-menu" role="menu" aria-label="Dashboard language">
            <div className="yr-menu-title">Language</div>
            {LANG_OPTIONS.map(opt => (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={language === opt.id}
                className={language === opt.id ? 'active' : ''}
                onClick={() => {
                  onLanguageChange?.(opt.id);
                  setOpenMenu(null);
                }}
              >
                <span>{opt.label}</span>
                {language === opt.id && <Check size={15} />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Theme Switcher Button (Moon / Sun / System) */}
      <div className="yr-ctrl-wrap">
        <button
          type="button"
          className="yr-ctrl-btn yr-theme-btn"
          aria-label="Change theme"
          aria-expanded={openMenu === 'theme'}
          title={`Theme: ${themePreference} (${resolvedTheme})`}
          onClick={() => setOpenMenu(prev => (prev === 'theme' ? null : 'theme'))}
        >
          {resolvedTheme === 'dark' ? <Moon size={18} /> : <Sun size={18} />}
        </button>

        {openMenu === 'theme' && (
          <div className="yr-theme-menu" role="menu" aria-label="Dashboard theme">
            <div className="yr-menu-title">Appearance</div>
            {THEME_OPTIONS.map(opt => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={themePreference === opt.id}
                  className={themePreference === opt.id ? 'active' : ''}
                  onClick={() => {
                    onThemeChange?.(opt.id);
                    setOpenMenu(null);
                  }}
                >
                  <Icon size={15} />
                  <span>{opt.label}</span>
                  {themePreference === opt.id && <Check size={15} className="yr-menu-check" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
