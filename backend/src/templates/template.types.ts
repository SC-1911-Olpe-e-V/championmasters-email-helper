export type PlaceholderType = 'text' | 'textarea' | 'email' | 'number';

export interface PlaceholderDefinition {
  /** Key used inside the HBS template, e.g. {{firstName}} */
  key: string;
  /** Human readable label shown in the frontend */
  label: string;
  /** Input type the frontend should render */
  type: PlaceholderType;
  /** Whether the field must be filled before sending */
  required: boolean;
  /** Optional default value pre-filled in the frontend */
  default?: string;
}

/** Shape of a `*.json` template definition file on disk. */
export interface TemplateDefinitionFile {
  id: string;
  name: string;
  /** File name of the .hbs template, relative to the templates dir */
  template: string;
  /** Email subject, may contain {{placeholders}} */
  subject: string;
  placeholders: PlaceholderDefinition[];
}

/** Template metadata exposed to the frontend (no raw HBS source). */
export interface TemplateSummary {
  id: string;
  name: string;
  subject: string;
  placeholders: PlaceholderDefinition[];
}

/** Fully loaded template kept in memory, including compiled HBS sources. */
export interface LoadedTemplate extends TemplateSummary {
  /** Compiled Handlebars template for the body */
  renderBody: (context: Record<string, unknown>) => string;
  /** Compiled Handlebars template for the subject */
  renderSubject: (context: Record<string, unknown>) => string;
}
