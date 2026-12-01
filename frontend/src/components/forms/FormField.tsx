import { ReactNode, forwardRef } from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";

export interface FormFieldProps {
  label: string;
  name: string;
  type?: "text" | "email" | "password" | "number" | "tel" | "url" | "date" | "datetime-local" | "time" | "textarea" | "select" | "checkbox" | "switch";
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  hint?: string;
  value?: any;
  onChange?: (value: any) => void;
  onBlur?: () => void;
  options?: { value: string; label: string }[];
  className?: string;
  inputClassName?: string;
  labelClassName?: string;
  children?: ReactNode;
}

export const FormField = forwardRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, FormFieldProps>(
  ({ label, name, type = "text", placeholder, required, disabled, error, hint, value, onChange, onBlur, options, className, inputClassName, labelClassName, children }, ref) => {
    const id = `form-field-${name}`;

    const renderInput = () => {
      switch (type) {
        case "textarea":
          return (
            <Textarea
              ref={ref as any}
              id={id}
              name={name}
              placeholder={placeholder}
              required={required}
              disabled={disabled}
              value={value || ""}
              onChange={e => onChange?.(e.target.value)}
              onBlur={onBlur}
              className={cn("w-full", inputClassName)}
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
            />
          );
        case "select":
          return (
            <Select
              value={value || ""}
              onValueChange={onChange}
              disabled={disabled}
              required={required}
            >
              <SelectTrigger id={id} className={cn("w-full", inputClassName)} aria-invalid={!!error}>
                <SelectValue placeholder={placeholder} />
              </SelectTrigger>
              <SelectContent>
                {options?.map(option => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          );
        case "checkbox":
          return (
            <div className="flex items-center gap-2">
              <Checkbox
                id={id}
                name={name}
                checked={value}
                onCheckedChange={onChange}
                disabled={disabled}
                required={required}
                className={inputClassName}
              />
              <Label htmlFor={id} className="cursor-pointer">{label}</Label>
            </div>
          );
        case "switch":
          return (
            <div className="flex items-center gap-2">
              <Switch
                id={id}
                name={name}
                checked={value}
                onCheckedChange={onChange}
                disabled={disabled}
                className={inputClassName}
              />
              <Label htmlFor={id} className="cursor-pointer">{label}</Label>
            </div>
          );
        default:
          return (
            <Input
              ref={ref as any}
              id={id}
              name={name}
              type={type}
              placeholder={placeholder}
              required={required}
              disabled={disabled}
              value={value || ""}
              onChange={e => onChange?.(e.target.value)}
              onBlur={onBlur}
              className={cn("w-full", inputClassName)}
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
            />
          );
      }
    };

    // For checkbox and switch, the label is part of the input
    if (type === "checkbox" || type === "switch") {
      return (
        <div className={cn("space-y-1", className)}>
          {renderInput()}
          {hint && !error && <p id={`${id}-hint`} className="text-sm text-gray-500 dark:text-gray-400">{hint}</p>}
          {error && <p id={`${id}-error`} className="text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}
        </div>
      );
    }

    return (
      <div className={cn("space-y-1", className)}>
        <Label htmlFor={id} className={cn("text-sm font-medium text-gray-700 dark:text-gray-300", labelClassName)}>
          {label} {required && <span className="text-red-500" aria-hidden="true">*</span>}
        </Label>
        {renderInput()}
        {hint && !error && <p id={`${id}-hint`} className="text-sm text-gray-500 dark:text-gray-400">{hint}</p>}
        {error && <p id={`${id}-error`} className="text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}
      </div>
    );
  }
);

FormField.displayName = "FormField";

// ============================================
// FormSection - for grouping fields
// ============================================

export interface FormSectionProps {
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

export function FormSection({ title, description, children, className }: FormSectionProps) {
  return (
    <fieldset className={cn("space-y-4 p-4 bg-gray-50 dark:bg-gray-800/30 rounded-lg border border-gray-200 dark:border-gray-700", className)}>
      {(title || description) && (
        <legend className="text-sm font-medium text-gray-900 dark:text-white">
          {title}
          {description && <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{description}</p>}
        </legend>
      )}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {children}
      </div>
    </fieldset>
  );
}

// ============================================
// FormActions - standard form footer
// ============================================

export interface FormActionsProps {
  onSubmit: () => void;
  onCancel?: () => void;
  submitLabel?: string;
  cancelLabel?: string;
  isSubmitting?: boolean;
  className?: string;
}

export function FormActions({ onSubmit, onCancel, submitLabel = "Save", cancelLabel = "Cancel", isSubmitting, className }: FormActionsProps) {
  return (
    <div className={cn("flex items-center justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700", className)}>
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
        >
          {cancelLabel}
        </button>
      )}
      <button
        type="submit"
        onClick={onSubmit}
        disabled={isSubmitting}
        className="px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isSubmitting ? "Saving..." : submitLabel}
      </button>
    </div>
  );
}