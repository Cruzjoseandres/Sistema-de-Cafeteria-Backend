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
  UploadedFiles,
  ParseIntPipe,
  BadRequestException,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ProductoService } from './producto.service';
import { CreateProductoDto } from './dto/create-producto.dto';
import { UpdateProductoDto } from './dto/update-producto.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

interface ImageFileFilterCallback {
  (error: Error): void;
  (error: null, acceptFile: boolean): void;
}

const imageUploadOptions = {
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (
    _req: unknown,
    file: Express.Multer.File,
    callback: ImageFileFilterCallback,
  ) => {
    const allowed = new Map([
      ['image/jpeg', ['.jpg', '.jpeg']],
      ['image/png', ['.png']],
      ['image/webp', ['.webp']],
      ['image/gif', ['.gif']],
    ]);
    const extensions = allowed.get(file.mimetype);
    const extension = file.originalname.toLowerCase().match(/\.[^.]+$/)?.[0];
    if (!extensions || !extension || !extensions.includes(extension)) {
      callback(
        new BadRequestException(
          'Solo se permiten imágenes JPEG, PNG, WebP o GIF',
        ),
      );
      return;
    }
    callback(null, true);
  },
};

@Controller('producto')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProductoController {
  constructor(private readonly productoService: ProductoService) {}

  @Post()
  @Roles('ADMINISTRADOR')
  @UseInterceptors(FilesInterceptor('imagenes', 10, imageUploadOptions))
  async create(
    @Body() createProductoDto: CreateProductoDto,
    @UploadedFiles() imagenes: Express.Multer.File[],
  ) {
    return await this.productoService.create(createProductoDto, imagenes);
  }

  @Get()
  @Roles('ADMINISTRADOR', 'MESERO')
  async findAll() {
    return await this.productoService.findAll();
  }

  @Get(':id')
  @Roles('ADMINISTRADOR', 'MESERO')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return await this.productoService.findOne(id);
  }

  @Patch(':id')
  @Roles('ADMINISTRADOR')
  @UseInterceptors(FilesInterceptor('imagenes', 10, imageUploadOptions))
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateProductoDto: UpdateProductoDto,
    @UploadedFiles() imagenes: Express.Multer.File[],
  ) {
    return await this.productoService.update(id, updateProductoDto, imagenes);
  }

  @Delete(':id/imagen')
  @Roles('ADMINISTRADOR')
  async removeImage(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { imageUrl: string },
  ) {
    return await this.productoService.removeImage(id, body.imageUrl);
  }

  @Delete(':id')
  @Roles('ADMINISTRADOR')
  async remove(@Param('id', ParseIntPipe) id: number) {
    return await this.productoService.remove(id);
  }
}
