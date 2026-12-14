import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  Headers,
  ParseIntPipe,
  Query,
  ParseBoolPipe,
} from '@nestjs/common';
import { PedidoService } from './pedido.service';
import { CreatePedidoDto } from './dto/create-pedido.dto';
import { UpdatePedidoDto } from './dto/update-pedido.dto';
import { DeletePedidoDto } from './dto/delete-pedido.dto';
import { SyncDraftDto } from './dto/sync-draft.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('pedido')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PedidoController {
  constructor(private readonly pedidoService: PedidoService) {}

  @Post()
  @Roles('ADMINISTRADOR', 'MESERO')
  async create(
    @Body() createPedidoDto: CreatePedidoDto,
    @Req() req: { user: { userId: number } },
  ) {
    return await this.pedidoService.create({
      ...createPedidoDto,
      id_usuario: req.user.userId,
    });
  }

  @Get()
  @Roles('ADMINISTRADOR', 'MESERO')
  async findAll(
    @Query('soloActivos', new ParseBoolPipe({ optional: true }))
    soloActivos?: boolean,
  ) {
    return await this.pedidoService.findAll(soloActivos);
  }

  @Get('mis-pedidos')
  @Roles('MESERO')
  async findMisPedidos(@Req() req: { user: { userId: number } }) {
    return await this.pedidoService.findMisPedidos(req.user.userId);
  }

  @Get('mesa/:idMesa')
  @Roles('ADMINISTRADOR', 'MESERO')
  async findByMesa(@Param('idMesa', ParseIntPipe) idMesa: number) {
    return await this.pedidoService.findByMesa(idMesa);
  }

  @Get('mesa/:idMesa/activo')
  @Roles('ADMINISTRADOR', 'MESERO')
  async findActiveByMesa(@Param('idMesa', ParseIntPipe) idMesa: number) {
    return await this.pedidoService.findActiveByMesa(idMesa);
  }

  @Get(':id')
  @Roles('ADMINISTRADOR', 'MESERO')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return await this.pedidoService.findOne(id);
  }

  @Post(':id/sync-draft')
  @Roles('ADMINISTRADOR', 'MESERO')
  async syncDraft(
    @Param('id', ParseIntPipe) id: number,
    @Body() syncDraftDto: SyncDraftDto,
    @Req() req: { user: { userId: number; rol?: string } },
    @Headers('x-idempotency-key') xIdempotencyKey?: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return await this.pedidoService.syncDraft(
      id,
      syncDraftDto,
      req.user?.rol,
      xIdempotencyKey || idempotencyKey,
    );
  }

  @Post(':id/whatsapp-pdf')
  @Roles('ADMINISTRADOR', 'MESERO')
  async getWhatsAppPdf(@Param('id', ParseIntPipe) id: number) {
    const pdfUrl = await this.pedidoService.generateWhatsAppPdf(id);
    return { pdfUrl };
  }

  @Patch(':id')
  @Roles('ADMINISTRADOR', 'MESERO')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updatePedidoDto: UpdatePedidoDto,
  ) {
    return await this.pedidoService.update(id, updatePedidoDto);
  }

  @Delete(':id')
  @Roles('ADMINISTRADOR', 'MESERO')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Body() deletePedidoDto: DeletePedidoDto,
    @Req() req: { user: { userId: number } },
  ) {
    return await this.pedidoService.remove(
      id,
      deletePedidoDto.justificativo,
      req.user.userId,
    );
  }
}
