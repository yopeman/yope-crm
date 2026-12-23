"use client";

import React, { useId } from "react";
import type { IClientFieldSchema } from "@/lib/types";

interface DynamicFieldInputProps {
  field: IClientFieldSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  error?: string;
}

export function DynamicFieldInput({
  field,
  value,
  onChange,
  error,
}: DynamicFieldInputProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const commonClasses =
    "w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none";

  if (field.type === "bool") {
    const checked = value === true || value === "true" || value === 1;
    return (
      <div className="space-y-1">
        <div className="flex items-center gap-2.5 pt-1">
          <input
            id={inputId}
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={error ? errorId : undefined}
            className="h-4 w-4 rounded border-border accent-brand cursor-pointer"
          />
          <label htmlFor={inputId} className="text-sm font-medium text-ink cursor-pointer">
            {field.label}
            {field.isRequired && <span className="text-danger ml-1">*</span>}
          </label>
        </div>
        {error && (
          <p id={errorId} className="text-xs text-danger">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-ink">
        {field.label}
        {field.isRequired && <span className="text-danger ml-1">*</span>}
      </label>

      {field.type === "text" ? (
        <textarea
          id={inputId}
          rows={3}
          value={String(value ?? "")}
          required={field.isRequired}
          minLength={field.min ?? undefined}
          maxLength={field.max ?? undefined}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? errorId : undefined}
          className={commonClasses}
        />
      ) : field.type === "enum" ? (
        <select
          id={inputId}
          value={String(value ?? "")}
          required={field.isRequired}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? errorId : undefined}
          className={commonClasses}
        >
          <option value="">Select {field.label}...</option>
          {(field.options ?? []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      ) : field.type === "number" ? (
        <input
          id={inputId}
          type="number"
          value={value === undefined || value === null ? "" : String(value)}
          required={field.isRequired}
          min={field.min ?? undefined}
          max={field.max ?? undefined}
          onChange={(e) =>
            onChange(e.target.value === "" ? "" : Number(e.target.value))
          }
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? errorId : undefined}
          className={commonClasses}
        />
      ) : field.type === "date" ? (
        <input
          id={inputId}
          type="date"
          value={
            value ? String(value).slice(0, 10) : ""
          }
          required={field.isRequired}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? errorId : undefined}
          className={commonClasses}
        />
      ) : (
        <input
          id={inputId}
          type={
            field.type === "email"
              ? "email"
              : field.type === "phone"
              ? "tel"
              : field.type === "url"
              ? "url"
              : "text"
          }
          value={String(value ?? "")}
          required={field.isRequired}
          minLength={field.min ?? undefined}
          maxLength={field.max ?? undefined}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? errorId : undefined}
          className={commonClasses}
        />
      )}

      {error && (
        <p id={errorId} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
