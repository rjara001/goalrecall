import React from "react";
import { Check, Globe } from "lucide-react";
import { SupportedLanguage, useI18n } from "../../i18n";
import { SettingsLocaleText } from "./settingsLocales";

interface SettingsLanguageTabProps {
  st: SettingsLocaleText;
}

export const SettingsLanguageTab: React.FC<SettingsLanguageTabProps> = ({ st }) => {
  const { t, language, setLanguage, languages } = useI18n();

  return (
    <div className="space-y-4">
      <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm space-y-2">
        <div className="flex items-center gap-2.5">
          <Globe className="w-4 h-4 text-accent" />
          <h4 className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary">{t.common.selectLanguage}</h4>
        </div>
        <p className="text-[13px] text-text-secondary leading-[1.5]">{st.langDesc}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        {languages.map((lang) => {
          const isSelected = lang.code === language;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => setLanguage(lang.code as SupportedLanguage)}
              className={`p-3.5 rounded-[9px] border text-left transition-colors flex items-center justify-between group ${
                isSelected
                  ? "bg-accent-subtle border-border-strong text-text-primary shadow-sm"
                  : "bg-elevated border-border hover:border-border-strong hover:bg-accent-subtle text-text-primary"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl select-none">{lang.flag}</span>
                <div>
                  <div className="font-semibold text-[14px] text-text-primary group-hover:text-accent transition-colors">
                    {lang.nativeName}
                  </div>
                  <div className="text-[12px] text-text-secondary font-mono">
                    {lang.name} ({lang.code.toUpperCase()})
                  </div>
                </div>
              </div>

              {isSelected && (
                <div className="w-6 h-6 rounded-full bg-accent text-accent-text flex items-center justify-center font-bold">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
