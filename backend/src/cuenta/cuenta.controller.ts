import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Res,
  HttpException,
  HttpStatus,
  ParseIntPipe,
  BadRequestException,
  Headers,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CuentaService } from './cuenta.service';
import { CreateCuentaDto } from './dto/create-cuenta.dto';
import { UpdateCuentaDto } from './dto/update-cuenta.dto';
import { CobrarTodoDto } from './dto/cobrar-todo.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Public } from '../auth/public.decorator';

@Controller('cuenta')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CuentaController {
  constructor(private readonly cuentaService: CuentaService) {}

  @Post()
  @Roles('ADMINISTRADOR', 'MESERO')
  async create(@Body() createCuentaDto: CreateCuentaDto) {
    return await this.cuentaService.create(createCuentaDto);
  }

  @Get()
  @Roles('ADMINISTRADOR', 'MESERO')
  async findAll() {
    return await this.cuentaService.findAll();
  }

  // ---- Endpoints para manejo del QR Oficial ----

  @Post('qr')
  @Roles('ADMINISTRADOR')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        const allowed: Record<string, string[]> = {
          'image/jpeg': ['.jpg', '.jpeg'],
          'image/png': ['.png'],
          'image/webp': ['.webp'],
          'image/gif': ['.gif'],
        };
        const extension = file.originalname
          .toLowerCase()
          .match(/\.[^.]+$/)?.[0];
        if (extension && allowed[file.mimetype]?.includes(extension)) {
          cb(null, true);
        } else {
          cb(
            new BadRequestException(
              'Solo se permiten imágenes JPEG, PNG, WebP o GIF',
            ),
            false,
          );
        }
      },
    }),
  )
  uploadQR(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new HttpException(
        'No se subió ningún archivo',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.cuentaService.uploadQRToCloudinary(file);
  }

  @Public()
  @Get('qr')
  async getQR(@Res() res: Response) {
    await this.cuentaService.sendQRResponse(res);
  }

  // ----------------------------------------------

  @Get('pedido/:idPedido')
  @Roles('ADMINISTRADOR', 'MESERO')
  async findByPedido(@Param('idPedido', ParseIntPipe) idPedido: number) {
    return await this.cuentaService.findByPedido(idPedido);
  }

  @Post('pedido/:idPedido/cobrar-todo')
  @Roles('ADMINISTRADOR', 'MESERO')
  async cobrarTodoPedido(
    @Param('idPedido', ParseIntPipe) idPedido: number,
    @Body() cobrarTodoDto: CobrarTodoDto,
    @Headers('x-idempotency-key') xIdempotencyKey?: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return await this.cuentaService.cobrarTodoPedido(
      idPedido,
      cobrarTodoDto,
      xIdempotencyKey || idempotencyKey,
    );
  }

  @Get(':id')
  @Roles('ADMINISTRADOR', 'MESERO')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return await this.cuentaService.findOne(id);
  }

  @Patch(':id')
  @Roles('ADMINISTRADOR', 'MESERO')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCuentaDto: UpdateCuentaDto,
    @Headers('x-idempotency-key') xIdempotencyKey?: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return await this.cuentaService.update(
      id,
      updateCuentaDto,
      xIdempotencyKey || idempotencyKey,
    );
  }

  @Delete(':id')
  @Roles('ADMINISTRADOR')
  async remove(@Param('id', ParseIntPipe) id: number) {
    return await this.cuentaService.remove(id);
  }
}
