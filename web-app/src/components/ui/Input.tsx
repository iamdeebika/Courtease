import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '../../utils/cn';

interface FieldWrapperProps {
  id: string;
  label?: string;
  error?: string;
  helperText?: string;
  charCount?: { current: number; max: number };
  required?: boolean;
  children: ReactNode;
  className?: string;
}

function FieldWrapper({
  id,
  label,
  error,
  helperText,
  charCount,
  required,
  children,
  className,
}: FieldWrapperProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={id} className="block text-sm font-semibold text-ce-navy">
          {label}
          {required && <span className="text-ce-red ml-0.5">*</span>}
        </label>
      )}
      {children}
      {(error || helperText || charCount) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className={error ? 'text-ce-red font-medium' : 'text-ce-muted'}>
            {error || helperText || ''}
          </span>
          {charCount && (
            <span className="text-ce-muted tabular-nums shrink-0">
              {charCount.current}/{charCount.max}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

const baseFieldStyles =
  'w-full rounded-xl border bg-ce-surface-subtle px-3.5 text-sm text-ce-navy placeholder:text-ce-muted/75 transition-colors duration-150 focus:bg-white focus:outline-none focus:ring-2 disabled:opacity-60 disabled:cursor-not-allowed';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  maxChars?: number;
  containerClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      maxChars,
      required,
      value,
      className,
      containerClassName,
      id: providedId,
      ...props
    },
    ref,
  ) => {
    const autoId = useId();
    const id = providedId || autoId;
    const strVal = typeof value === 'string' ? value : '';

    return (
      <FieldWrapper
        id={id}
        label={label}
        error={error}
        helperText={helperText}
        required={required}
        charCount={maxChars ? { current: strVal.length, max: maxChars } : undefined}
        className={containerClassName}
      >
        <div className="relative flex items-center">
          {leftIcon && (
            <span className="absolute left-3.5 text-ce-muted pointer-events-none flex items-center">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={id}
            value={value}
            maxLength={maxChars ?? props.maxLength}
            aria-invalid={Boolean(error)}
            className={cn(
              baseFieldStyles,
              'h-10',
              leftIcon ? 'pl-10' : '',
              rightIcon ? 'pr-10' : '',
              error
                ? 'border-ce-red focus:border-ce-red focus:ring-ce-red/20'
                : 'border-ce-border focus:border-ce-teal focus:ring-ce-teal/20',
              className,
            )}
            {...props}
          />
          {rightIcon && (
            <span className="absolute right-3 text-ce-muted flex items-center">{rightIcon}</span>
          )}
        </div>
      </FieldWrapper>
    );
  },
);
Input.displayName = 'Input';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
  maxChars?: number;
  containerClassName?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      error,
      helperText,
      maxChars,
      required,
      value,
      rows = 4,
      className,
      containerClassName,
      id: providedId,
      ...props
    },
    ref,
  ) => {
    const autoId = useId();
    const id = providedId || autoId;
    const strVal = typeof value === 'string' ? value : '';

    return (
      <FieldWrapper
        id={id}
        label={label}
        error={error}
        helperText={helperText}
        required={required}
        charCount={maxChars ? { current: strVal.length, max: maxChars } : undefined}
        className={containerClassName}
      >
        <textarea
          ref={ref}
          id={id}
          rows={rows}
          value={value}
          maxLength={maxChars ?? props.maxLength}
          aria-invalid={Boolean(error)}
          className={cn(
            baseFieldStyles,
            'py-2.5 resize-y',
            error
              ? 'border-ce-red focus:border-ce-red focus:ring-ce-red/20'
              : 'border-ce-border focus:border-ce-teal focus:ring-ce-teal/20',
            className,
          )}
          {...props}
        />
      </FieldWrapper>
    );
  },
);
Textarea.displayName = 'Textarea';

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  options: SelectOption[];
  placeholder?: string;
  containerClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      error,
      helperText,
      options,
      placeholder,
      required,
      className,
      containerClassName,
      id: providedId,
      ...props
    },
    ref,
  ) => {
    const autoId = useId();
    const id = providedId || autoId;

    return (
      <FieldWrapper
        id={id}
        label={label}
        error={error}
        helperText={helperText}
        required={required}
        className={containerClassName}
      >
        <select
          ref={ref}
          id={id}
          aria-invalid={Boolean(error)}
          className={cn(
            baseFieldStyles,
            'h-10 pr-8',
            error
              ? 'border-ce-red focus:border-ce-red focus:ring-ce-red/20'
              : 'border-ce-border focus:border-ce-teal focus:ring-ce-teal/20',
            className,
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
      </FieldWrapper>
    );
  },
);
Select.displayName = 'Select';
