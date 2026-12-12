import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateProductoDto } from './dto/create-producto.dto';
import { UpdateProductoDto } from './dto/update-producto.dto';
import { Producto } from './entities/producto.entity';
import { CloudinaryService } from '../cloudinary/cloudinary.service';

const CLOUDINARY_FOLDER = 'cafeteria_menu';

@Injectable()
export class ProductoService {
  constructor(
    @InjectRepository(Producto)
    private productoRepository: Repository<Producto>,
    private cloudinaryService: CloudinaryService,
  ) {}

  async create(
    createProductoDto: CreateProductoDto,
    imagenes?: Express.Multer.File[],
  ) {
    const imagePaths: string[] = [];
    const cleanupUploaded = async () => {
      if (imagePaths.length === 0) return;
      await Promise.allSettled(
        imagePaths.map((url) => {
          const publicId = this.cloudinaryService.extractPublicId(url);
          return publicId
            ? this.cloudinaryService.deleteImage(publicId)
            : Promise.resolve();
        }),
      );
    };

    try {
      if (imagenes && imagenes.length > 0) {
        for (const img of imagenes) {
          const uploadedUrl = await this.cloudinaryService.uploadImage(
            img.buffer,
            CLOUDINARY_FOLDER,
          );
          imagePaths.push(uploadedUrl);
        }
      }

      const producto = {
        nombre: createProductoDto.nombre,
        precio: Number(createProductoDto.precio),
        descripcion: createProductoDto.descripcion,
        disponible:
          createProductoDto.disponible === true ||
          (createProductoDto.disponible as any) === 'true',
        imagePaths,
        categoria: { id: Number(createProductoDto.id_categoria) } as any,
      };

      const productoCreado = await this.productoRepository.save(producto);
      return this.findOne(productoCreado.id);
    } catch (err) {
      await cleanupUploaded();
      throw err;
    }
  }

  async findAll() {
    const qb = this.productoRepository
      .createQueryBuilder('producto')
      .leftJoinAndSelect('producto.categoria', 'categoria')
      .leftJoin(
        'detalle_pedido',
        'dp',
        'dp.id_producto = producto.id AND dp."D_E_L_E_T_E_D" = false',
      )
      .where('producto.D_E_L_E_T_E_D = :deleted', { deleted: false })
      .addSelect('COALESCE(SUM(dp.cantidad), 0)', 'total_solicitado')
      .groupBy('producto.id')
      .addGroupBy('categoria.id')
      .orderBy('total_solicitado', 'DESC')
      .addOrderBy('producto.nombre', 'ASC');

    const { entities, raw } = await qb.getRawAndEntities();

    const countsMap = new Map<number, number>();
    raw.forEach((r) => {
      const pid = Number(r.producto_id || r.id);
      countsMap.set(pid, Number(r.total_solicitado || 0));
    });

    return entities.map((producto) => ({
      ...producto,
      total_solicitado: countsMap.get(producto.id) || 0,
      categoria: producto.categoria
        ? {
            id: producto.categoria.id,
            nombre: producto.categoria.nombre,
          }
        : null,
    }));
  }

  async findOne(id: number) {
    const producto = await this.productoRepository.findOne({
      where: { id, D_E_L_E_T_E_D: false },
      relations: ['categoria'],
    });
    if (!producto) {
      throw new NotFoundException(`Producto #${id} no encontrado`);
    }
    return producto;
  }

  async update(
    id: number,
    updateProductoDto: UpdateProductoDto,
    imagenes?: Express.Multer.File[],
  ) {
    const producto = await this.findOne(id);

    if (updateProductoDto.nombre) producto.nombre = updateProductoDto.nombre;
    if (updateProductoDto.precio !== undefined)
      producto.precio = Number(updateProductoDto.precio);
    if (updateProductoDto.descripcion !== undefined)
      producto.descripcion = updateProductoDto.descripcion;
    if (updateProductoDto.disponible !== undefined) {
      producto.disponible =
        updateProductoDto.disponible === true ||
        (updateProductoDto.disponible as any) === 'true';
    }
    if (updateProductoDto.id_categoria) {
      producto.categoria = {
        id: Number(updateProductoDto.id_categoria),
      } as any;
    }

    // Determinar las URLs existentes que se conservan y las que se retirarán tras guardar
    let keptPaths: string[] = producto.imagePaths || [];
    let removedUrls: string[] = [];
    if (updateProductoDto.imagePaths !== undefined) {
      let urlsToKeep: string[];
      try {
        urlsToKeep = JSON.parse(updateProductoDto.imagePaths);
      } catch {
        throw new BadRequestException(
          'imagePaths debe ser un JSON válido que contenga una lista de imágenes',
        );
      }
      if (
        !Array.isArray(urlsToKeep) ||
        !urlsToKeep.every((url): url is string => typeof url === 'string')
      ) {
        throw new BadRequestException(
          'imagePaths debe ser una lista de cadenas',
        );
      }

      removedUrls = keptPaths.filter((url) => !urlsToKeep.includes(url));
      keptPaths = urlsToKeep;
    }

    // 1. Subir primero las nuevas imágenes a Cloudinary
    const newPaths: string[] = [];
    if (imagenes && imagenes.length > 0) {
      try {
        for (const img of imagenes) {
          const uploadedUrl = await this.cloudinaryService.uploadImage(
            img.buffer,
            CLOUDINARY_FOLDER,
          );
          newPaths.push(uploadedUrl);
        }
      } catch (err) {
        // Limpiar solo las recién subidas si falla alguna subida; las antiguas siguen intactas
        await Promise.allSettled(
          newPaths.map((url) => {
            const publicId = this.cloudinaryService.extractPublicId(url);
            return publicId
              ? this.cloudinaryService.deleteImage(publicId)
              : Promise.resolve();
          }),
        );
        throw err;
      }
    }

    // 2. Guardar en BD antes de borrar las imágenes anteriores
    producto.imagePaths = [...keptPaths, ...newPaths];
    try {
      await this.productoRepository.save(producto);
    } catch (err) {
      await Promise.allSettled(
        newPaths.map((url) => {
          const publicId = this.cloudinaryService.extractPublicId(url);
          return publicId
            ? this.cloudinaryService.deleteImage(publicId)
            : Promise.resolve();
        }),
      );
      throw err;
    }

    // 3. Eliminar de Cloudinary las imágenes retiradas SOLO después de confirmar el guardado
    if (removedUrls.length > 0) {
      await Promise.allSettled(
        removedUrls.map((url) => {
          const publicId = this.cloudinaryService.extractPublicId(url);
          return publicId
            ? this.cloudinaryService.deleteImage(publicId)
            : Promise.resolve();
        }),
      );
    }

    return this.findOne(id);
  }

  async removeImage(id: number, imageUrl: string) {
    const producto = await this.findOne(id);

    if (!producto.imagePaths || !producto.imagePaths.includes(imageUrl)) {
      throw new BadRequestException('La imagen no pertenece a este producto');
    }

    producto.imagePaths = producto.imagePaths.filter((url) => url !== imageUrl);
    await this.productoRepository.save(producto);

    // Eliminar de Cloudinary solo después de confirmar el guardado en BD
    const publicId = this.cloudinaryService.extractPublicId(imageUrl);
    if (publicId) {
      await this.cloudinaryService.deleteImage(publicId).catch(() => {});
    }

    return this.findOne(id);
  }

  async remove(id: number) {
    const producto = await this.findOne(id);
    producto.D_E_L_E_T_E_D = true;
    await this.productoRepository.save(producto);
    return { message: `Producto #${id} eliminado` };
  }
}
