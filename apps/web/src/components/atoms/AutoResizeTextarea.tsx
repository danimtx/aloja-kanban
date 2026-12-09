import {
  useEffect,
  useLayoutEffect,
  useRef,
  type Ref,
  type TextareaHTMLAttributes,
} from 'react';

interface AutoResizeTextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  minHeight?: number;
  ref?: Ref<HTMLTextAreaElement>;
}

export function AutoResizeTextarea({
  value,
  minHeight = 96,
  className = '',
  style,
  ref,
  ...props
}: AutoResizeTextareaProps) {
  const innerRef = useRef<HTMLTextAreaElement | null>(null);

  const assignRef = (node: HTMLTextAreaElement | null) => {
    innerRef.current = node;
    if (typeof ref === 'function') {
      ref(node);
    } else if (ref && 'current' in ref) {
      (ref as { current: HTMLTextAreaElement | null }).current = node;
    }
  };

  const adjustHeight = () => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.max(el.scrollHeight, minHeight);
    el.style.height = `${nextHeight}px`;
  };

  useLayoutEffect(() => {
    adjustHeight();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, minHeight]);

  // Re-measure when container width changes (e.g. resizing the side drawer)
  useEffect(() => {
    const el = innerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let lastWidth = el.clientWidth;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? lastWidth;
      if (Math.abs(width - lastWidth) > 2) {
        lastWidth = width;
        adjustHeight();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minHeight]);

  return (
    <textarea
      ref={assignRef}
      value={value}
      rows={1}
      style={{ minHeight: `${minHeight}px`, ...style }}
      className={`overflow-hidden ${className}`}
      {...props}
    />
  );
}
