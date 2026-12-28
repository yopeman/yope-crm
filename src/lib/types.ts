export const CLIENT_FIELD_TYPES = [
  "string",
  "text",
  "number",
  "bool",
  "enum",
  "date",
  "email",
  "phone",
  "url",
] as const;

export type ClientFieldType = (typeof CLIENT_FIELD_TYPES)[number];

export interface IClientFieldGroup {
  key: string;
  label: string;
  order: number;
}

export interface IClientFieldSchema {
  key: string;
  label: string;
  type: ClientFieldType;
  group?: string;
  defaultValue?: unknown;
  min?: number | null;
  max?: number | null;
  isRequired: boolean;
  options?: string[];
  order: number;
  showInList: boolean;
}

export interface IResourcePermission {
  view: boolean;
  edit: boolean;
  delete: boolean;
}

export interface IProjectPermissions {
  project: IResourcePermission;
  client: IResourcePermission;
  followupLog: IResourcePermission;
}
