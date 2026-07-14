import { IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator';

export class SendMailDto {
  /** Id of the template to render (matches templates/*.json "id"). */
  @IsString()
  @IsNotEmpty()
  templateId!: string;

  /**
   * One or more recipient email addresses, separated by ";".
   * Each address is validated individually in the MailService.
   */
  @IsString()
  @IsNotEmpty()
  to!: string;

  /** Map of placeholder key -> value. */
  @IsOptional()
  @IsObject()
  placeholders?: Record<string, string>;
}
