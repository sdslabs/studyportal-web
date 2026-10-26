/// A tiny app-level host context for global overlays: the report bottom
/// sheet, success dialogs and the logout dialog — the showModalBottomSheet /
/// showDialog calls scattered through the Flutter app.
import { createContext, useContext } from "react";
import type { SPFile } from "../types";

export interface SuccessSpec {
  title: string;
  message: string;
  /** Request page's dialog routes to the Activity page via this flag. */
  checkStatus?: boolean;
}

export interface UIHostValue {
  openReportSheet(file: SPFile): void;
  openPreview(file: SPFile): void;
  openSaveToProject(file: SPFile): void;
  showSuccess(spec: SuccessSpec): void;
  showLogoutDialog(onConfirm: () => void): void;
}

export const UIHostContext = createContext<UIHostValue>({
  openReportSheet: () => {},
  openPreview: () => {},
  openSaveToProject: () => {},
  showSuccess: () => {},
  showLogoutDialog: () => {},
});

export function useUIHost(): UIHostValue {
  return useContext(UIHostContext);
}
