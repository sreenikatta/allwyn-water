import React, { useSyncExternalStore } from "react";
import { AlertCircle, AlertTriangle, Check, Info, Loader2 } from "lucide-react";
import { toast, type ToastItem } from "../helpers/toast";
import styles from "./Toaster.module.css";

// Renders every notice raised with `toast(...)` as a capsule at the top of the
// screen (newest first). Tap a notice to dismiss it. Hovering or pressing one
// holds its timer so an Undo/Retry button is not snatched away.
// Simplified for the Android build: no Dynamic Island mode and no swipe physics.

const EMPTY: ToastItem[] = [];

const toneIcon = (item: ToastItem): React.ReactNode => {
  if (item.icon) return item.icon;
  switch (item.tone) {
    case "success":
      return <Check size={12} strokeWidth={3} />;
    case "error":
      return <AlertCircle size={13} strokeWidth={2.5} />;
    case "warning":
      return <AlertTriangle size={12} strokeWidth={2.5} />;
    case "info":
      return <Info size={13} strokeWidth={2.5} />;
    case "loading":
      return <Loader2 size={13} className={styles.spin} />;
    default:
      return null;
  }
};

export const Toaster = () => {
  const items = useSyncExternalStore(toast._store.subscribe, toast._store.getSnapshot, () => EMPTY);
  const shown = items.slice(-4).reverse();

  return (
    <div className={styles.region} aria-live="polite">
      {shown.map((item) => {
        const icon = toneIcon(item);
        return (
          <div
            key={`${item.id}:${item.version}`}
            role={item.tone === "error" ? "alert" : "status"}
            className={[
              styles.toast,
              styles[`tone_${item.tone}`] ?? "",
              item.description ? styles.twoLine : "",
              item.action ? "" : styles.noAction,
              icon ? "" : styles.noIcon,
            ].join(" ")}
            title="Dismiss"
            onPointerEnter={() => toast._store.pause(item.id)}
            onPointerLeave={() => toast._store.resume(item.id)}
            onClick={() => toast.dismiss(item.id)}
          >
            {icon && <span className={styles.icon}>{icon}</span>}
            <span className={styles.text}>
              <span className={styles.title}>{item.title}</span>
              {item.description && <span className={styles.description}>{item.description}</span>}
            </span>
            {item.action && (
              <>
                <span className={styles.divider} />
                <button
                  type="button"
                  className={styles.action}
                  onClick={(e) => {
                    e.stopPropagation();
                    item.action?.onClick();
                    toast.dismiss(item.id);
                  }}
                >
                  {item.action.label}
                </button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};
