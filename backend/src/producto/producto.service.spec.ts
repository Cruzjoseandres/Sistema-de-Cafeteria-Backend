import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { Producto } from './entities/producto.entity';
import { ProductoService } from './producto.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { CreateProductoDto } from './dto/create-producto.dto';
import { UpdateProductoDto } from './dto/update-producto.dto';

describe('ProductoService & DTOs', () => {
  let service: ProductoService;
  let repoMock: { findOne: jest.Mock; save: jest.Mock };
  let cloudinaryMock: {
    uploadImage: jest.Mock;
    deleteImage: jest.Mock;
    extractPublicId: jest.Mock;
  };

  beforeEach(async () => {
    repoMock = {
      findOne: jest.fn(),
      save: jest.fn(),
    };
    cloudinaryMock = {
      uploadImage: jest.fn(),
      deleteImage: jest.fn().mockResolvedValue(undefined),
      extractPublicId: jest.fn((url: string) => `id:${url}`),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductoService,
        { provide: getRepositoryToken(Producto), useValue: repoMock },
        { provide: CloudinaryService, useValue: cloudinaryMock },
      ],
    }).compile();

    service = module.get<ProductoService>(ProductoService);
  });

  it('parses FormData string "false" and "true" properly with global ValidationPipe', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    });

    const createdFalse = await pipe.transform(
      { nombre: 'Cafe', precio: '10', disponible: 'false', id_categoria: '1' },
      { type: 'body', metatype: CreateProductoDto },
    );
    expect(createdFalse.disponible).toBe(false);

    const updatedFalse = await pipe.transform(
      { disponible: 'false' },
      { type: 'body', metatype: UpdateProductoDto },
    );
    expect(updatedFalse.disponible).toBe(false);

    const updatedTrue = await pipe.transform(
      { disponible: 'true' },
      { type: 'body', metatype: UpdateProductoDto },
    );
    expect(updatedTrue.disponible).toBe(true);

    await expect(
      pipe.transform(
        { disponible: 'invalido' },
        { type: 'body', metatype: UpdateProductoDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('does not delete existing Cloudinary images if uploading a new image fails', async () => {
    repoMock.findOne.mockResolvedValue({
      id: 1,
      nombre: 'Cafe',
      precio: 10,
      disponible: true,
      imagePaths: ['https://cdn.example/old.png'],
      D_E_L_E_T_E_D: false,
    });
    cloudinaryMock.uploadImage.mockRejectedValue(new Error('Upload failed'));

    const fakeFile = { buffer: Buffer.from('img') } as Express.Multer.File;
    await expect(
      service.update(1, { imagePaths: JSON.stringify([]) }, [fakeFile]),
    ).rejects.toThrow('Upload failed');

    expect(cloudinaryMock.deleteImage).not.toHaveBeenCalled();
    expect(repoMock.save).not.toHaveBeenCalled();
  });

  it('cleans up uploaded Cloudinary images if create() fails on DB save', async () => {
    cloudinaryMock.uploadImage.mockResolvedValue('https://cdn.example/new.png');
    repoMock.save.mockRejectedValue(new Error('FK violation'));

    const fakeFile = { buffer: Buffer.from('img') } as Express.Multer.File;
    await expect(
      service.create({ nombre: 'Cafe', precio: 10, id_categoria: 999 }, [
        fakeFile,
      ]),
    ).rejects.toThrow('FK violation');

    expect(cloudinaryMock.deleteImage).toHaveBeenCalledWith(
      'id:https://cdn.example/new.png',
    );
  });
});
