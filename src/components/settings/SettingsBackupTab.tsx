import React from "react";
import { AlertCircle, Check, Download, FileJson, Loader2, Upload } from "lucide-react";
import { SettingsLocaleText } from "./settingsLocales";

interface SettingsBackupTabProps {
  st: SettingsLocaleText;
  importStatus: { success: boolean; msg: string } | null;
  isImporting?: boolean;
  onExport: () => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const SettingsBackupTab: React.FC<SettingsBackupTabProps> = ({
  st,
  importStatus,
  isImporting = false,
  onExport,
  onFileUpload,
}) => {
  return (
    <div className="space-y-4">
      {importStatus && (
        <div
          className={`p-3.5 rounded-[9px] border flex items-start gap-2.5 text-[13px] ${
            importStatus.success
              ? "bg-accent-subtle border-border-strong text-text-primary"
              : "bg-panel border-border-strong text-text-primary"
          }`}
        >
          {importStatus.success ? (
            <Check className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          )}
          <span className="leading-[1.5]">{importStatus.msg}</span>
        </div>
      )}

      <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm space-y-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-[9px] bg-accent-subtle text-accent border border-border-strong shrink-0 mt-0.5">
            <Download className="w-4 h-4" />
          </div>
          <div className="flex-1">
            <h4 className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary">{st.exportTitle}</h4>
            <p className="text-[13px] text-text-secondary mt-0.5 leading-[1.5]">{st.exportDesc}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onExport}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-accent hover:bg-accent-hover text-accent-text font-semibold rounded-[6px] transition-colors text-[13px] shadow-sm"
        >
          <FileJson className="w-4 h-4" />
          <span>{st.exportBtn}</span>
        </button>
      </div>

      <div className="p-4 bg-panel border border-border rounded-[9px] shadow-sm space-y-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-[9px] bg-accent-subtle text-accent border border-border-strong shrink-0 mt-0.5">
            <Upload className="w-4 h-4" />
          </div>
          <div className="flex-1">
            <h4 className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary">{st.restoreTitle}</h4>
            <p className="text-[13px] text-text-secondary mt-0.5 leading-[1.5]">{st.restoreDesc}</p>
          </div>
        </div>

        <label
          className={`flex items-center justify-center gap-2 py-2.5 px-4 border border-border-strong rounded-[6px] bg-transparent text-text-primary transition-colors font-semibold text-[13px] ${
            isImporting
              ? "opacity-60 cursor-wait"
              : "hover:bg-accent-subtle cursor-pointer"
          }`}
        >
          {isImporting ? (
            <>
              <Loader2 className="w-4 h-4 text-accent animate-spin" />
              <span>Importando respaldo...</span>
            </>
          ) : (
            <>
              <Upload className="w-4 h-4 text-accent" />
              <span>{st.loadJsonBtn}</span>
            </>
          )}
          <input
            type="file"
            accept=".json"
            disabled={isImporting}
            onChange={onFileUpload}
            className="hidden"
          />
        </label>
      </div>
    </div>
  );
};
