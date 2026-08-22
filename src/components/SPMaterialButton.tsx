/// Port of lib/core/widgets/sp_material_button/sp_material_button.dart
import type { ReactNode } from "react";

export function SPMaterialButton({
  text,
  onTap,
  icon,
  disabled = false,
}: {
  text: string;
  onTap?: (() => void) | null;
  icon?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      className="sp-material-btn"
      onClick={onTap ?? undefined}
      disabled={disabled}
    >
      {icon}
      <span className="label">{text}</span>
    </button>
  );
}
