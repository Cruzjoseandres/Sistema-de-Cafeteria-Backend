import {
  ParseArrayPipe,
  ParseIntPipe,
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { DetallePedidoService } from './detalle-pedido.service';
import { CreateDetallePedidoDto } from './dto/create-detalle-pedido.dto';
import { UpdateDetallePedidoDto } from './dto/update-detalle-pedido.dto';
import { BulkEntregaItemDto } from './dto/bulk-entrega.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('detalle-pedido')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DetallePedidoController {
  constructor(private readonly detallePedidoService: DetallePedidoService) {}

  @Post()
  @Roles('ADMINISTRADOR', 'MESERO')
  async create(@Body() createDetallePedidoDto: CreateDetallePedidoDto) {
    return await this.detallePedidoService.create(createDetallePedidoDto);
  }

  @Post('bulk')
  @Roles('ADMINISTRADOR', 'MESERO')
  async createBulk(
    @Body(
      new ParseArrayPipe({ items: CreateDetallePedidoDto, whitelist: true }),
    )
    createDetallePedidoDtoArray: CreateDetallePedidoDto[],
  ) {
    return await this.detallePedidoService.createBulk(
      createDetallePedidoDtoArray,
    );
  }

  @Get()
  @Roles('ADMINISTRADOR', 'MESERO')
  async findAll() {
    return await this.detallePedidoService.findAll();
  }

  @Get('cuenta/:idCuenta')
  @Roles('ADMINISTRADOR', 'MESERO')
  async findByCuenta(@Param('idCuenta', ParseIntPipe) idCuenta: number) {
    return await this.detallePedidoService.findByCuenta(idCuenta);
  }

  @Get(':id')
  @Roles('ADMINISTRADOR', 'MESERO')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return await this.detallePedidoService.findOne(id);
  }

  @Patch('bulk-entrega')
  @Roles('ADMINISTRADOR', 'MESERO')
  async bulkUpdateEntrega(
    @Body(new ParseArrayPipe({ items: BulkEntregaItemDto, whitelist: true }))
    items: BulkEntregaItemDto[],
  ) {
    return await this.detallePedidoService.bulkUpdateEntrega(items);
  }

  @Patch(':id')
  @Roles('ADMINISTRADOR', 'MESERO')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDetallePedidoDto: UpdateDetallePedidoDto,
  ) {
    return await this.detallePedidoService.update(id, updateDetallePedidoDto);
  }

  @Delete(':id')
  @Roles('ADMINISTRADOR', 'MESERO')
  async remove(@Param('id', ParseIntPipe) id: number) {
    return await this.detallePedidoService.remove(id);
  }
}
