import { Controller, Get } from '@nestjs/common';
import { TemplatesService } from './templates.service';
import { TemplateSummary } from './template.types';

@Controller('templates')
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Get()
  findAll(): TemplateSummary[] {
    return this.templatesService.findAll();
  }
}
