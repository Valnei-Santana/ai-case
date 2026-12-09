import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import { errorResponseSchema, toOpenApiSchema } from '../common/openapi';
import { ParseIdPipe } from '../common/parse-id.pipe';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import {
  type PlantInput,
  type PlantResponse,
  plantInputSchema,
  plantResponseSchema,
} from './plants.schemas';
import { PlantsService } from './plants.service';

const plantDoc = toOpenApiSchema(plantResponseSchema);
const plantInputDoc = toOpenApiSchema(plantInputSchema, 'input');
const notFound = { description: 'Planta não encontrada', schema: errorResponseSchema };
const badRequest = { description: 'Dados ou id inválidos', schema: errorResponseSchema };

@ApiTags('Plantas')
@Controller('plants')
export class PlantsController {
  constructor(private readonly plants: PlantsService) {}

  @Get()
  @ApiOperation({ summary: 'Lista as plantas cadastradas, em ordem alfabética' })
  @ApiOkResponse({ schema: toOpenApiSchema(z.array(plantResponseSchema)) })
  findAll(): Promise<PlantResponse[]> {
    return this.plants.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Busca uma planta pelo id' })
  @ApiOkResponse({ schema: plantDoc })
  @ApiBadRequestResponse(badRequest)
  @ApiNotFoundResponse(notFound)
  findOne(@Param('id', ParseIdPipe) id: number): Promise<PlantResponse> {
    return this.plants.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Cadastra uma planta e seus parâmetros ideais' })
  @ApiBody({ schema: plantInputDoc })
  @ApiCreatedResponse({ schema: plantDoc })
  @ApiBadRequestResponse(badRequest)
  create(@Body(new ZodValidationPipe(plantInputSchema)) input: PlantInput): Promise<PlantResponse> {
    return this.plants.create(input);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Atualiza todos os dados de uma planta' })
  @ApiBody({ schema: plantInputDoc })
  @ApiOkResponse({ schema: plantDoc })
  @ApiBadRequestResponse(badRequest)
  @ApiNotFoundResponse(notFound)
  update(
    @Param('id', ParseIdPipe) id: number,
    @Body(new ZodValidationPipe(plantInputSchema)) input: PlantInput,
  ): Promise<PlantResponse> {
    return this.plants.update(id, input);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Exclui uma planta (o histórico de análises é mantido)' })
  @ApiNoContentResponse({ description: 'Planta excluída' })
  @ApiBadRequestResponse(badRequest)
  @ApiNotFoundResponse(notFound)
  remove(@Param('id', ParseIdPipe) id: number): Promise<void> {
    return this.plants.remove(id);
  }
}
