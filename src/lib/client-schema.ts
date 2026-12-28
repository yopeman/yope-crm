import {
  CLIENT_FIELD_TYPES,
  type ClientFieldType,
  type IClientFieldGroup,
  type IClientFieldSchema,
} from "@/models/Project";

export function slugifyFieldKey(label: string, fallbackIndex: number): string {
  const base = label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return base || `field_${fallbackIndex + 1}`;
}

export interface RawGroupInput {
  key?: string;
  label: string;
  order?: number;
}

export function normalizeClientFieldGroups(
  groups: RawGroupInput[]
): { groups: IClientFieldGroup[]; error?: string } {
  const seenKeys = new Set<string>();
  const normalized: IClientFieldGroup[] = [];

  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    const label = (g.label ?? "").trim();
    if (!label) {
      return { groups: [], error: `Group #${i + 1} label is required` };
    }

    let key = (g.key ?? "").trim() || `grp_${slugifyFieldKey(label, i)}`;
    if (seenKeys.has(key)) {
      key = `${key}_${i + 1}`;
    }
    seenKeys.add(key);

    normalized.push({
      key,
      label,
      order: typeof g.order === "number" ? g.order : i,
    });
  }

  return { groups: normalized };
}

export interface RawFieldInput {
  key?: string;
  label: string;
  type: ClientFieldType;
  group?: string;
  defaultValue?: unknown;
  min?: number | null;
  max?: number | null;
  isRequired?: boolean;
  options?: string[];
  order?: number;
  showInList?: boolean;
}

export function normalizeClientSchemaDefinitions(
  fields: RawFieldInput[]
): { fields: IClientFieldSchema[]; error?: string } {
  const seenKeys = new Set<string>();
  const normalized: IClientFieldSchema[] = [];

  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    const label = (f.label ?? "").trim();
    if (!label) {
      return { fields: [], error: `Field #${i + 1} label is required` };
    }

    if (!CLIENT_FIELD_TYPES.includes(f.type)) {
      return { fields: [], error: `Field "${label}" has invalid type "${f.type}"` };
    }

    let key = (f.key ?? "").trim() || slugifyFieldKey(label, i);
    if (seenKeys.has(key)) {
      key = `${key}_${i + 1}`;
    }
    seenKeys.add(key);

    const options =
      f.type === "enum"
        ? (f.options ?? []).map((o) => o.trim()).filter(Boolean)
        : [];

    if (f.type === "enum" && options.length === 0) {
      return {
        fields: [],
        error: `Enum field "${label}" must define at least one option`,
      };
    }

    const min =
      f.min !== null && f.min !== undefined && Number.isFinite(Number(f.min))
        ? Number(f.min)
        : null;
    const max =
      f.max !== null && f.max !== undefined && Number.isFinite(Number(f.max))
        ? Number(f.max)
        : null;

    if (min !== null && max !== null && min > max) {
      return {
        fields: [],
        error: `Field "${label}" min (${min}) cannot exceed max (${max})`,
      };
    }

    normalized.push({
      key,
      label,
      type: f.type,
      group: (f.group ?? "").trim(),
      defaultValue: f.defaultValue,
      min,
      max,
      isRequired: Boolean(f.isRequired),
      options,
      order: typeof f.order === "number" ? f.order : i,
      showInList: Boolean(f.showInList),
    });
  }

  return { fields: normalized };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateAndNormalizeClientInfo(
  schemaFields: IClientFieldSchema[],
  rawInfo: Record<string, unknown> | undefined | null
): { data: Record<string, unknown>; errors: Record<string, string> } {
  const input = rawInfo ?? {};
  const data: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  for (const field of schemaFields) {
    let value = input[field.key];
    if (
      (value === undefined || value === null || value === "") &&
      field.defaultValue !== undefined &&
      field.defaultValue !== null &&
      field.defaultValue !== ""
    ) {
      value = field.defaultValue;
    }

    const isEmpty =
      value === undefined ||
      value === null ||
      (typeof value === "string" && value.trim() === "");

    if (field.type === "bool") {
      if (value === undefined || value === null || value === "") {
        if (field.isRequired) {
          errors[field.key] = `${field.label} is required`;
        } else {
          data[field.key] = false;
        }
        continue;
      }
      data[field.key] = value === true || value === "true" || value === 1;
      continue;
    }

    if (isEmpty) {
      if (field.isRequired) {
        errors[field.key] = `${field.label} is required`;
      }
      continue;
    }

    switch (field.type) {
      case "number": {
        const num = Number(value);
        if (!Number.isFinite(num)) {
          errors[field.key] = `${field.label} must be a valid number`;
          break;
        }
        if (field.min !== null && field.min !== undefined && num < field.min) {
          errors[field.key] = `${field.label} must be at least ${field.min}`;
          break;
        }
        if (field.max !== null && field.max !== undefined && num > field.max) {
          errors[field.key] = `${field.label} must be at most ${field.max}`;
          break;
        }
        data[field.key] = num;
        break;
      }

      case "enum": {
        const str = String(value).trim();
        if (!field.options?.includes(str)) {
          errors[field.key] = `${field.label} must be one of: ${field.options?.join(", ")}`;
          break;
        }
        data[field.key] = str;
        break;
      }

      case "date": {
        const parsed = new Date(String(value));
        if (Number.isNaN(parsed.getTime())) {
          errors[field.key] = `${field.label} must be a valid date`;
          break;
        }
        data[field.key] = parsed.toISOString();
        break;
      }

      case "email": {
        const str = String(value).trim();
        if (!EMAIL_RE.test(str)) {
          errors[field.key] = `${field.label} must be a valid email address`;
          break;
        }
        data[field.key] = str;
        break;
      }

      case "url": {
        const str = String(value).trim();
        try {
          new URL(str);
          data[field.key] = str;
        } catch {
          errors[field.key] = `${field.label} must be a valid URL`;
        }
        break;
      }

      case "phone":
      case "string":
      case "text":
      default: {
        const str = String(value).trim();
        if (
          field.min !== null &&
          field.min !== undefined &&
          str.length < field.min
        ) {
          errors[field.key] = `${field.label} must be at least ${field.min} characters`;
          break;
        }
        if (
          field.max !== null &&
          field.max !== undefined &&
          str.length > field.max
        ) {
          errors[field.key] = `${field.label} must be at most ${field.max} characters`;
          break;
        }
        data[field.key] = str;
        break;
      }
    }
  }

  return { data, errors };
}
