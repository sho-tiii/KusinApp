import { useRef } from "react";
import { createPortal } from "react-dom";
import useModalFocusTrap from "../../hooks/useModalFocusTrap";

/**
 * Reusable Confirmation Modal styled to match the unified KusinApp warm kitchen palette.
 * - Traps focus, restores trigger focus on close, and closes on Escape (unless loading).
 * - Focuses the safe Cancel button first on destructive (`variant="danger"`) confirmations.
 */
export default function ConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  children,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "primary",
  isLoading = false,
  maxWidth = "max-w-[480px]",
}) {
  const confirmButtonRef = useRef(null);
  const cancelButtonRef = useRef(null);

  const containerRef = useModalFocusTrap({
    isOpen,
    onClose: () => {
      if (!isLoading && onClose) onClose();
    },
    initialFocusRef: variant === "danger" && cancelText ? cancelButtonRef : confirmButtonRef,
    closeOnEscape: !isLoading,
  });

  if (!isOpen) return null;

  const getConfirmButtonClasses = () => {
    switch (variant) {
      case "danger":
        return "bg-red-600 hover:bg-red-700 border-red-600 text-white";
      case "warning":
        return "bg-[#B45309] hover:bg-[#92400E] border-[#B45309] text-white";
      default:
        return "btn-amber border-[#F59E0B] text-[#1C1917]";
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#1C1917]/50 backdrop-blur-sm animate-fade-in"
      onClick={() => {
        if (!isLoading && onClose) onClose();
      }}
      role="presentation"
    >
      <div
        ref={containerRef}
        tabIndex={-1}
        className={`w-full ${maxWidth} bg-white border border-[#EAE4D8] rounded-[20px] shadow-modal p-6 sm:p-7 flex flex-col gap-3 motion-modal max-h-[90vh] overflow-y-auto outline-none`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="k-popup-title"
        aria-describedby={message ? "k-popup-description" : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            id="k-popup-title"
            className="text-xl font-display font-bold text-[#1C1917] tracking-tight m-0"
          >
            {title}
          </h2>
          {onClose && (
            <button
              type="button"
              className="grid place-items-center w-9 h-9 rounded-full bg-[#FAF7F2] border border-[#EAE4D8] text-[#57534E] hover:bg-[#F5EFE3] hover:text-[#1C1917] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
              onClick={onClose}
              disabled={isLoading}
              aria-label="Close dialog"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>

        {message && (
          <div
            id="k-popup-description"
            className="text-sm text-[#57534E] leading-relaxed mt-0.5"
          >
            {message}
          </div>
        )}

        {children}

        <div className="flex items-center justify-end gap-3 mt-4">
          {cancelText ? (
            <button
              ref={cancelButtonRef}
              type="button"
              className="flex-1 inline-flex items-center justify-center h-11 px-5 bg-white border border-[#D6CEC0] hover:border-[#1C1917] rounded-full text-sm font-bold text-[#1C1917] hover:bg-[#FAF7F2] press-scale disabled:opacity-50 cursor-pointer"
              onClick={onClose}
              disabled={isLoading}
            >
              {cancelText}
            </button>
          ) : null}
          <button
            ref={confirmButtonRef}
            type="button"
            className={`flex-1 inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full text-sm font-bold shadow-sm press-scale disabled:opacity-55 cursor-pointer border ${getConfirmButtonClasses()}`}
            onClick={onConfirm || onClose}
            disabled={isLoading}
          >
            {isLoading && (
              <span
                className={`w-3.5 h-3.5 border-2 rounded-full animate-spin ${
                  variant === "primary"
                    ? "border-[#1C1917]/30 border-t-[#1C1917]"
                    : "border-white/40 border-t-white"
                }`}
                aria-hidden="true"
              />
            )}
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
}
