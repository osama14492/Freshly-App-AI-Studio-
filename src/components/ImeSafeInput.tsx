import React, { useEffect, useRef } from 'react';

interface CommonImeSafeProps {
  value: string;
  /** Optional counter/token bumped when external resets or language switches must force-sync the DOM value. */
  syncKey?: string | number;
  /** Called once when the user starts modifying the DOM value (without rewriting it). */
  onDirty?: () => void;
  /** Called on blur (after IME composition ends) with the raw unmodified string. */
  onCommit?: (nextValue: string) => void;
  /** Optional ref callback to read the live DOM value synchronously on form submit. */
  inputRef?: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
}

export interface ImeSafeInputProps
  extends Omit<
      React.InputHTMLAttributes<HTMLInputElement>,
      'value' | 'defaultValue' | 'onChange' | 'ref'
    >,
    CommonImeSafeProps {}

export interface ImeSafeTextareaProps
  extends Omit<
      React.TextareaHTMLAttributes<HTMLTextAreaElement>,
      'value' | 'defaultValue' | 'onChange' | 'ref'
    >,
    CommonImeSafeProps {}

/**
 * Uncontrolled, Android WebView / Arabic IME-safe <input>.
 *
 * React never writes `el.value` while the input is focused or mid-composition,
 * preventing duplicated characters and caret jumps to the end of the line.
 */
export const ImeSafeInput: React.FC<ImeSafeInputProps> = ({
  value,
  syncKey,
  onDirty,
  onCommit,
  onFocus,
  onBlur,
  onCompositionStart,
  onCompositionEnd,
  inputRef,
  type = 'text',
  autoComplete = 'off',
  ...rest
}) => {
  const elRef = useRef<HTMLInputElement | null>(null);
  const isFocusedRef = useRef(false);
  const isComposingRef = useRef(false);
  const dirtyReportedRef = useRef(false);
  const pendingBlurCommitRef = useRef(false);
  const lastSyncKeyRef = useRef(syncKey);

  const assignRef = (node: HTMLInputElement | null) => {
    elRef.current = node;
    if (inputRef) {
      inputRef.current = node;
    }
  };

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const syncKeyChanged = lastSyncKeyRef.current !== syncKey;
    if (syncKeyChanged) {
      lastSyncKeyRef.current = syncKey;
      dirtyReportedRef.current = false;
      pendingBlurCommitRef.current = false;
      if (!isComposingRef.current && el.value !== value) {
        el.value = value;
      }
      return;
    }
    if (!isFocusedRef.current && !isComposingRef.current && el.value !== value) {
      el.value = value;
      dirtyReportedRef.current = false;
    }
  }, [value, syncKey]);

  const commitCurrentValue = () => {
    const el = elRef.current;
    if (!el) return;
    const raw = el.value;
    if (raw !== value) {
      onCommit?.(raw);
    }
  };

  return (
    <input
      {...rest}
      ref={assignRef}
      type={type}
      autoComplete={autoComplete}
      defaultValue={value}
      onFocus={(e) => {
        isFocusedRef.current = true;
        onFocus?.(e);
      }}
      onCompositionStart={(e) => {
        isComposingRef.current = true;
        onCompositionStart?.(e);
      }}
      onCompositionEnd={(e) => {
        isComposingRef.current = false;
        onCompositionEnd?.(e);
        if (!dirtyReportedRef.current) {
          dirtyReportedRef.current = true;
          onDirty?.();
        }
        if (pendingBlurCommitRef.current) {
          pendingBlurCommitRef.current = false;
          commitCurrentValue();
        }
      }}
      onInput={() => {
        if (!dirtyReportedRef.current) {
          dirtyReportedRef.current = true;
          onDirty?.();
        }
      }}
      onBlur={(e) => {
        isFocusedRef.current = false;
        if (isComposingRef.current) {
          pendingBlurCommitRef.current = true;
        } else {
          commitCurrentValue();
        }
        onBlur?.(e);
      }}
    />
  );
};

/**
 * Uncontrolled, Android WebView / Arabic IME-safe <textarea>.
 *
 * Keeps the browser/IME in sole control of text editing and cursor selection
 * while focused; commits raw unmodified text only on blur or explicit submit.
 */
export const ImeSafeTextarea: React.FC<ImeSafeTextareaProps> = ({
  value,
  syncKey,
  onDirty,
  onCommit,
  onFocus,
  onBlur,
  onCompositionStart,
  onCompositionEnd,
  inputRef,
  autoComplete = 'off',
  ...rest
}) => {
  const elRef = useRef<HTMLTextAreaElement | null>(null);
  const isFocusedRef = useRef(false);
  const isComposingRef = useRef(false);
  const dirtyReportedRef = useRef(false);
  const pendingBlurCommitRef = useRef(false);
  const lastSyncKeyRef = useRef(syncKey);

  const assignRef = (node: HTMLTextAreaElement | null) => {
    elRef.current = node;
    if (inputRef) {
      inputRef.current = node;
    }
  };

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const syncKeyChanged = lastSyncKeyRef.current !== syncKey;
    if (syncKeyChanged) {
      lastSyncKeyRef.current = syncKey;
      dirtyReportedRef.current = false;
      pendingBlurCommitRef.current = false;
      if (!isComposingRef.current && el.value !== value) {
        el.value = value;
      }
      return;
    }
    if (!isFocusedRef.current && !isComposingRef.current && el.value !== value) {
      el.value = value;
      dirtyReportedRef.current = false;
    }
  }, [value, syncKey]);

  const commitCurrentValue = () => {
    const el = elRef.current;
    if (!el) return;
    const raw = el.value;
    if (raw !== value) {
      onCommit?.(raw);
    }
  };

  return (
    <textarea
      {...rest}
      ref={assignRef}
      autoComplete={autoComplete}
      defaultValue={value}
      onFocus={(e) => {
        isFocusedRef.current = true;
        onFocus?.(e);
      }}
      onCompositionStart={(e) => {
        isComposingRef.current = true;
        onCompositionStart?.(e);
      }}
      onCompositionEnd={(e) => {
        isComposingRef.current = false;
        onCompositionEnd?.(e);
        if (!dirtyReportedRef.current) {
          dirtyReportedRef.current = true;
          onDirty?.();
        }
        if (pendingBlurCommitRef.current) {
          pendingBlurCommitRef.current = false;
          commitCurrentValue();
        }
      }}
      onInput={() => {
        if (!dirtyReportedRef.current) {
          dirtyReportedRef.current = true;
          onDirty?.();
        }
      }}
      onBlur={(e) => {
        isFocusedRef.current = false;
        if (isComposingRef.current) {
          pendingBlurCommitRef.current = true;
        } else {
          commitCurrentValue();
        }
        onBlur?.(e);
      }}
    />
  );
};
