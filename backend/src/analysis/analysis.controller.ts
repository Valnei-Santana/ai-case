import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { errorResponseSchema, toOpenApiSchema } from '../common/openapi';
import { ParseIdPipe } from '../common/parse-id.pipe';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import {
  type AnalysisInput,
  type AnalysisPage,
  type AnalysisResponse,
  type HistoryQuery,
  analysisInputSchema,
  analysisPageSchema,
  analysisResponseSchema,
  historyQuerySchema,
} from './analysis.schemas';
import { AnalysisService } from './analysis.service';

const analysisDoc = toOpenApiSchema(analysisResponseSchema);
const badRequest = { description: 'Dados inválidos', schema: errorResponseSchema };

@ApiTags('Análises')
@Controller('analyses')
export class AnalysisController {
  constructor(private readonly analyses: AnalysisService) {}

  @Post()
  @ApiOperation({
    summary: 'Registra as condições ambientais de uma planta e gera a análise com recomendações',
  })
  @ApiBody({ schema: toOpenApiSchema(analysisInputSchema, 'input') })
  @ApiCreatedResponse({ schema: analysisDoc })
  @ApiBadRequestResponse(badRequest)
  @ApiNotFoundResponse({ description: 'Planta não encontrada', schema: errorResponseSchema })
  create(
    @Body(new ZodValidationPipe(analysisInputSchema)) input: AnalysisInput,
  ): Promise<AnalysisResponse> {
    return this.analyses.create(input);
  }

  @Get()
  @ApiOperation({ summary: 'Histórico de análises, da mais recente para a mais antiga' })
  @ApiQuery({ name: 'plantId', required: false, type: Number })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiOkResponse({ schema: toOpenApiSchema(analysisPageSchema) })
  @ApiBadRequestResponse(badRequest)
  findAll(
    @Query(new ZodValidationPipe(historyQuerySchema)) query: HistoryQuery,
  ): Promise<AnalysisPage> {
    return this.analyses.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhes de uma análise' })
  @ApiOkResponse({ schema: analysisDoc })
  @ApiBadRequestResponse(badRequest)
  @ApiNotFoundResponse({ description: 'Análise não encontrada', schema: errorResponseSchema })
  findOne(@Param('id', ParseIdPipe) id: number): Promise<AnalysisResponse> {
    return this.analyses.findOne(id);
  }
}
