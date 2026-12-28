import type { IClientFieldGroup, IClientFieldSchema } from "@/lib/types";

export interface ClientFieldSection {
  key: string;
  label: string;
  isNamedGroup: boolean;
  fields: IClientFieldSchema[];
}

export function groupClientFields(
  fields: IClientFieldSchema[],
  groups: IClientFieldGroup[] = []
): ClientFieldSection[] {
  const sortedGroups = [...groups].sort((a, b) => a.order - b.order);
  const sortedFields = [...fields].sort((a, b) => a.order - b.order);
  const validGroupKeys = new Set(sortedGroups.map((g) => g.key));

  const sections: ClientFieldSection[] = [];
  for (const g of sortedGroups) {
    const grpFields = sortedFields.filter((f) => f.group === g.key);
    if (grpFields.length > 0) {
      sections.push({
        key: g.key,
        label: g.label,
        isNamedGroup: true,
        fields: grpFields,
      });
    }
  }

  const ungrouped = sortedFields.filter(
    (f) => !f.group || !validGroupKeys.has(f.group)
  );
  if (ungrouped.length > 0) {
    sections.push({
      key: "__ungrouped__",
      label: sortedGroups.length > 0 ? "Other Details" : "Client Details",
      isNamedGroup: false,
      fields: ungrouped,
    });
  }

  return sections;
}
