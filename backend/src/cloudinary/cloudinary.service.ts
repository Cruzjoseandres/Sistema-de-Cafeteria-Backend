import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';

@Injectable()
export class CloudinaryService {
  constructor(private configService: ConfigService) {
    this.getQrFolder();
    cloudinary.config({
      cloud_name: this.configService.get<string>('CLOUDINARY_CLOUD_NAME'),
      api_key: this.configService.get<string>('CLOUDINARY_API_KEY'),
      api_secret: this.configService.get<string>('CLOUDINARY_API_SECRET'),
    });
  }

  getQrFolder(): string {
    const folder =
      this.configService.get<string>('CLOUDINARY_QR_FOLDER')?.trim() ||
      'cafeteria_qr';
    if (!/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(folder)) {
      throw new Error(
        'Invalid CLOUDINARY_QR_FOLDER: use letters, numbers, underscores, hyphens, and single slashes between folder names',
      );
    }
    return folder;
  }

  /**
   * Sube una imagen desde un Buffer a Cloudinary.
   * Recorta fotos a 800x800; conserva proporciones y bordes de QR.
   * Entrega con transformaciones f_auto/q_auto.
   * @param buffer Buffer de la imagen
   * @param folder Carpeta dentro de Cloudinary (ej. "cafeteria_menu")
   * @returns URL pública optimizada (secure_url con f_auto,q_auto)
   */
  async uploadImage(buffer: Buffer, folder: string): Promise<string> {
    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder,
            // Preserve QR corners and quiet zones; crop only product photos.
            transformation: [
              folder === this.getQrFolder()
                ? { width: 800, height: 800, crop: 'limit' }
                : { width: 800, height: 800, crop: 'fill', gravity: 'auto' },
            ],
          },
          (error, result: UploadApiResponse) => {
            if (error)
              return reject(
                new Error(error.message || 'Cloudinary upload error'),
              );
            // Construir URL con f_auto y q_auto para entrega optimizada
            const optimizedUrl = cloudinary.url(result.public_id, {
              fetch_format: 'auto',
              quality: 'auto',
              secure: true,
            });
            resolve(optimizedUrl);
          },
        )
        .end(buffer);
    });
  }

  /**
   * Elimina una imagen de Cloudinary usando su public_id.
   * @param publicId El public_id extraído de la URL de Cloudinary
   */
  async deleteImage(publicId: string): Promise<void> {
    try {
      await cloudinary.uploader.destroy(publicId);
    } catch (error) {
      // No lanzar excepción si la imagen ya no existe
      console.warn(
        `No se pudo eliminar la imagen de Cloudinary: ${publicId}`,
        error,
      );
    }
  }

  /**
   * Sube un PDF (Buffer) a Cloudinary.
   * Usamos resource_type: 'image' para que los PDFs se abran inline en el navegador
   * y no fuercen la descarga (los navegadores modernos visualizan los PDFs como web).
   * @param buffer Buffer del PDF generado
   * @param publicId Nombre público opcional (sin extensión)
   * @returns URL permanente segura del PDF
   */
  async uploadPdf(buffer: Buffer, publicId: string): Promise<string> {
    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: 'cafeteria_pedidos',
            public_id: publicId,
            resource_type: 'image', // Cambiado a 'image' para visualización en línea
            type: 'upload', // 'upload' = acceso público por defecto
            access_mode: 'public', // Fuerza acceso público sin autenticación (evita error 401)
            format: 'pdf',
            overwrite: true,
          },
          (error, result: UploadApiResponse) => {
            if (error)
              return reject(
                new Error(error.message || 'Cloudinary upload error'),
              );
            resolve(result.secure_url);
          },
        )
        .end(buffer);
    });
  }

  /**
   * Obtiene la última imagen subida a una carpeta específica.
   */
  async getLatestQRUrl(): Promise<string | null> {
    const result = await cloudinary.search
      .expression(`folder:${this.getQrFolder()}`)
      .sort_by('created_at', 'desc')
      .max_results(1)
      .execute();

    if (!result || !Array.isArray(result.resources)) {
      throw new Error('Invalid Cloudinary QR search response');
    }
    if (result.resources.length > 0) {
      // Devolver la URL segura optimizada igual que al subir
      return cloudinary.url(result.resources[0].public_id, {
        fetch_format: 'auto',
        quality: 'auto',
        secure: true,
      });
    }
    return null;
  }

  /**
   * Extrae el public_id de una URL de Cloudinary, ignorando transformaciones (ej. f_auto,q_auto) y versión (v1).
   * Ejemplo: https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1/cafeteria_menu/abc123?_a=...
   * Retorna: cafeteria_menu/abc123
   */
  extractPublicId(cloudinaryUrl: string): string | null {
    try {
      const cleanUrl = cloudinaryUrl.split(/[?#]/)[0];
      const uploadMarker = '/upload/';
      const idx = cleanUrl.indexOf(uploadMarker);
      if (idx === -1) return null;

      const segments = cleanUrl
        .slice(idx + uploadMarker.length)
        .split('/')
        .filter(Boolean);
      const transformSegment = /^([a-z]{1,3}_[^/]+)(,[a-z]{1,3}_[^/]+)*$/;
      let start = 0;
      while (start < segments.length) {
        const seg = segments[start];
        if (
          seg.includes(',') ||
          transformSegment.test(seg) ||
          /^v\d+$/.test(seg)
        ) {
          start += 1;
        } else {
          break;
        }
      }

      const publicIdWithExt = segments.slice(start).join('/');
      if (!publicIdWithExt) return null;
      return publicIdWithExt.replace(/\.[a-zA-Z0-9]{2,5}$/, '');
    } catch {
      return null;
    }
  }
}
