import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import * as Handlebars from 'handlebars';
import {
  LoadedTemplate,
  PlaceholderDefinition,
  PlaceholderType,
  TemplateDefinitionFile,
  TemplateSummary,
} from './template.types';

const VALID_TYPES: PlaceholderType[] = ['text', 'textarea', 'email', 'number'];

@Injectable()
export class TemplatesService implements OnModuleInit {
  private readonly logger = new Logger(TemplatesService.name);
  private readonly templatesDir: string;
  private readonly templates = new Map<string, LoadedTemplate>();

  constructor(private readonly config: ConfigService) {
    this.templatesDir =
      this.config.get<string>('TEMPLATES_DIR') ||
      path.join(process.cwd(), 'templates');
  }

  onModuleInit(): void {
    this.loadAll();
  }

  /** Reads and validates every *.json definition in the templates directory. */
  private loadAll(): void {
    this.templates.clear();

    if (!fs.existsSync(this.templatesDir)) {
      this.logger.warn(`Templates directory not found: ${this.templatesDir}`);
      return;
    }

    const jsonFiles = fs
      .readdirSync(this.templatesDir)
      .filter((f) => f.toLowerCase().endsWith('.json'));

    for (const file of jsonFiles) {
      const fullPath = path.join(this.templatesDir, file);
      try {
        const loaded = this.loadOne(fullPath);
        if (this.templates.has(loaded.id)) {
          throw new Error(`Duplicate template id "${loaded.id}"`);
        }
        this.templates.set(loaded.id, loaded);
        this.logger.log(`Loaded template "${loaded.id}" (${file})`);
      } catch (err) {
        this.logger.error(
          `Failed to load template ${file}: ${(err as Error).message}`,
        );
      }
    }

    this.logger.log(`${this.templates.size} template(s) available`);
  }

  private loadOne(jsonPath: string): LoadedTemplate {
    const raw = fs.readFileSync(jsonPath, 'utf-8');
    const def = JSON.parse(raw) as TemplateDefinitionFile;

    this.validateDefinition(def, jsonPath);

    const hbsPath = path.join(this.templatesDir, def.template);
    if (!fs.existsSync(hbsPath)) {
      throw new Error(`HBS file "${def.template}" not found (${hbsPath})`);
    }
    const hbsSource = fs.readFileSync(hbsPath, 'utf-8');

    const renderBody = Handlebars.compile(hbsSource, { noEscape: false });
    const renderSubject = Handlebars.compile(def.subject, { noEscape: true });

    return {
      id: def.id,
      name: def.name,
      subject: def.subject,
      placeholders: def.placeholders,
      renderBody,
      renderSubject,
    };
  }

  private validateDefinition(
    def: TemplateDefinitionFile,
    jsonPath: string,
  ): void {
    const where = path.basename(jsonPath);
    if (!def.id || typeof def.id !== 'string') {
      throw new Error(`${where}: missing "id"`);
    }
    if (!def.name || typeof def.name !== 'string') {
      throw new Error(`${where}: missing "name"`);
    }
    if (!def.template || typeof def.template !== 'string') {
      throw new Error(`${where}: missing "template"`);
    }
    if (typeof def.subject !== 'string') {
      throw new Error(`${where}: missing "subject"`);
    }
    if (!Array.isArray(def.placeholders)) {
      throw new Error(`${where}: "placeholders" must be an array`);
    }
    const seen = new Set<string>();
    for (const p of def.placeholders) {
      this.validatePlaceholder(p, where);
      if (seen.has(p.key)) {
        throw new Error(`${where}: duplicate placeholder key "${p.key}"`);
      }
      seen.add(p.key);
    }
  }

  private validatePlaceholder(p: PlaceholderDefinition, where: string): void {
    if (!p || typeof p.key !== 'string' || !p.key) {
      throw new Error(`${where}: placeholder missing "key"`);
    }
    if (typeof p.label !== 'string' || !p.label) {
      throw new Error(`${where}: placeholder "${p.key}" missing "label"`);
    }
    if (!VALID_TYPES.includes(p.type)) {
      throw new Error(
        `${where}: placeholder "${p.key}" has invalid type "${p.type}" ` +
          `(allowed: ${VALID_TYPES.join(', ')})`,
      );
    }
    if (typeof p.required !== 'boolean') {
      throw new Error(
        `${where}: placeholder "${p.key}" missing boolean "required"`,
      );
    }
  }

  /** All templates as lightweight summaries for the frontend. */
  findAll(): TemplateSummary[] {
    return Array.from(this.templates.values()).map((t) => ({
      id: t.id,
      name: t.name,
      subject: t.subject,
      placeholders: t.placeholders,
    }));
  }

  /** Full loaded template (with renderers) or throws 404. */
  getOrThrow(id: string): LoadedTemplate {
    const tpl = this.templates.get(id);
    if (!tpl) {
      throw new NotFoundException(`Template "${id}" not found`);
    }
    return tpl;
  }
}
