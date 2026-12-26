import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { DataSource } from 'typeorm';
import { Cuenta } from './entities/cuenta.entity';
import { CuentaService } from './cuenta.service';

describe('CuentaService', () => {
  let service: CuentaService;
  let transactionMock: jest.Mock;
  let cloudinaryMock: {
    getQrFolder: jest.Mock;
    uploadImage: jest.Mock;
    deleteImage: jest.Mock;
    extractPublicId: jest.Mock;
    getLatestQRUrl: jest.Mock;
  };

  beforeEach(async () => {
    transactionMock = jest.fn();
    cloudinaryMock = {
      getQrFolder: jest.fn().mockReturnValue('cafeteria_qr_dev'),
      uploadImage: jest.fn(),
      deleteImage: jest.fn().mockResolvedValue(undefined),
      extractPublicId: jest.fn((url: string) => `id:${url}`),
      getLatestQRUrl: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CuentaService,
        { provide: getRepositoryToken(Cuenta), useValue: {} },
        { provide: CloudinaryService, useValue: cloudinaryMock },
        { provide: DataSource, useValue: { transaction: transactionMock } },
      ],
    }).compile();

    service = module.get<CuentaService>(CuentaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('rejects a stale individual payment without changing state and accepts the confirmed total', async () => {
    const cuenta = { id: 10, total: 60, estado: { id: 1 }, monto_pagado: 0 };
    const qb = {
      select: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({ pedidoId: 99 }),
      getOne: jest.fn().mockResolvedValue({ id: 10 }),
    };
    const manager = {
      createQueryBuilder: jest.fn(() => qb),
      findOneOrFail: jest.fn().mockResolvedValue(cuenta),
      findOne: jest.fn().mockResolvedValue(cuenta),
      save: jest.fn(),
    };
    transactionMock.mockImplementation(async (cb) => cb(manager));
    const payment = {
      id_estado: 3,
      tipo_pago: 'QR',
      monto_pagado: 50,
      expected_total: 50,
    };
    await expect(service.update(10, payment)).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('Bs. 60.00'),
    });
    expect(cuenta.estado.id).toBe(1);
    expect(cuenta.monto_pagado).toBe(0);
    expect(manager.save).not.toHaveBeenCalled();
    await service.update(10, { ...payment, expected_total: 60 });
    expect(cuenta.estado.id).toBe(3);
    expect(cuenta.monto_pagado).toBe(60);
    expect(manager.save).toHaveBeenCalledWith(cuenta);
  });

  it('refreshes the QR from Cloudinary after TTL expiry and on a separate instance', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1000);
    cloudinaryMock.getLatestQRUrl
      .mockResolvedValueOnce('old')
      .mockResolvedValue('new');
    const response = { redirect: jest.fn() };
    try {
      await service.sendQRResponse(response as any);
      now.mockReturnValue(30999);
      await service.sendQRResponse(response as any);
      expect(cloudinaryMock.getLatestQRUrl).toHaveBeenCalledTimes(1);
      now.mockReturnValue(31000);
      await service.sendQRResponse(response as any);
      expect(response.redirect).toHaveBeenLastCalledWith('new');
      expect(cloudinaryMock.getLatestQRUrl).toHaveBeenCalledTimes(2);
      const second = new CuentaService(
        {} as any,
        cloudinaryMock as any,
        {} as any,
      );
      await second.sendQRResponse(response as any);
      expect(response.redirect).toHaveBeenLastCalledWith('new');
      expect(cloudinaryMock.getLatestQRUrl).toHaveBeenCalledTimes(3);
    } finally {
      now.mockRestore();
    }
  });

  it('stores a newly uploaded QR before deleting only the previous asset', async () => {
    cloudinaryMock.uploadImage
      .mockResolvedValueOnce('old')
      .mockResolvedValueOnce('new');
    const file = { buffer: Buffer.from('qr') } as Express.Multer.File;
    await service.uploadQRToCloudinary(file);
    expect(cloudinaryMock.getQrFolder).toHaveBeenCalledWith();
    expect(cloudinaryMock.uploadImage).toHaveBeenCalledWith(
      file.buffer,
      'cafeteria_qr_dev',
    );
    cloudinaryMock.deleteImage.mockImplementation(async (id) => {
      expect(id).toBe('id:old');
      const response = { redirect: jest.fn() };
      await service.sendQRResponse(response as any);
      expect(response.redirect).toHaveBeenCalledWith('new');
    });
    await service.uploadQRToCloudinary(file);
    expect(cloudinaryMock.deleteImage).toHaveBeenCalledTimes(1);
  });

  it('returns 503 on expired-cache lookup failure and retries immediately after recovery', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1000);
    cloudinaryMock.getLatestQRUrl
      .mockResolvedValueOnce('valid-qr')
      .mockRejectedValueOnce(new Error('Cloudinary unavailable'))
      .mockResolvedValueOnce('recovered-qr');
    const response = {
      redirect: jest.fn(),
      status: jest.fn().mockReturnThis(),
      send: jest.fn(),
    };
    try {
      await service.sendQRResponse(response as any);
      now.mockReturnValue(31000);
      await expect(
        service.sendQRResponse(response as any),
      ).rejects.toMatchObject({
        status: 503,
        message:
          'No se pudo verificar el QR en este momento. Intenta nuevamente.',
      });
      expect(response.status).not.toHaveBeenCalled();
      expect(response.redirect).toHaveBeenCalledTimes(1);
      expect(service['currentQrUrl']).toBe('valid-qr');
      expect(service['cachedAt']).toBe(1000);
      await service.sendQRResponse(response as any);
      expect(response.redirect).toHaveBeenLastCalledWith('recovered-qr');
      expect(cloudinaryMock.getLatestQRUrl).toHaveBeenCalledTimes(3);
    } finally {
      now.mockRestore();
    }
  });

  it('clears a previously valid QR and returns 404 for confirmed absence', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1000);
    cloudinaryMock.getLatestQRUrl
      .mockResolvedValueOnce('valid-qr')
      .mockResolvedValueOnce(null);
    const response = {
      redirect: jest.fn(),
      status: jest.fn().mockReturnThis(),
      send: jest.fn(),
    };
    try {
      await service.sendQRResponse(response as any);
      now.mockReturnValue(31000);
      await service.sendQRResponse(response as any);
      expect(response.status).toHaveBeenCalledWith(404);
      expect(response.send).toHaveBeenCalledWith('QR no configurado');
      expect(service['currentQrUrl']).toBeNull();
      expect(service['cachedAt']).toBeNull();
    } finally {
      now.mockRestore();
    }
  });

  it('retries a confirmed missing QR immediately so another instance upload is visible', async () => {
    cloudinaryMock.getLatestQRUrl
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce('new-qr');
    const response = {
      redirect: jest.fn(),
      status: jest.fn().mockReturnThis(),
      send: jest.fn(),
    };
    await service.sendQRResponse(response as any);
    expect(response.status).toHaveBeenCalledWith(404);
    expect(response.send).toHaveBeenCalledWith('QR no configurado');
    await service.sendQRResponse(response as any);
    expect(response.redirect).toHaveBeenCalledWith('new-qr');
    expect(cloudinaryMock.getLatestQRUrl).toHaveBeenCalledTimes(2);
  });

  it.each(['old-qr', null])(
    'keeps a completed upload over a suspended expired-cache lookup returning %s',
    async (staleUrl) => {
      const now = jest.spyOn(Date, 'now').mockReturnValue(1000);
      let resolveLookup!: (url: string | null) => void;
      const suspendedLookup = new Promise<string | null>((resolve) => {
        resolveLookup = resolve;
      });
      cloudinaryMock.getLatestQRUrl
        .mockResolvedValueOnce('old-qr')
        .mockReturnValueOnce(suspendedLookup);
      cloudinaryMock.uploadImage.mockResolvedValue('new-qr');
      const response = {
        redirect: jest.fn(),
        status: jest.fn().mockReturnThis(),
        send: jest.fn(),
      };
      try {
        await service.sendQRResponse(response as any);
        now.mockReturnValue(31000);
        const pending = service.sendQRResponse(response as any);
        await service.uploadQRToCloudinary({
          buffer: Buffer.from('qr'),
        } as Express.Multer.File);
        now.mockReturnValue(32000);
        resolveLookup(staleUrl);
        await pending;
        expect(response.redirect).toHaveBeenLastCalledWith('new-qr');
        expect(service['currentQrUrl']).toBe('new-qr');
        expect(service['cachedAt']).toBe(31000);
        await service.sendQRResponse(response as any);
        expect(response.redirect).toHaveBeenLastCalledWith('new-qr');
        expect(cloudinaryMock.getLatestQRUrl).toHaveBeenCalledTimes(2);
      } finally {
        now.mockRestore();
      }
    },
  );

  it('rejects modifying monto_cambio or comprobantes on an already paid cuenta', async () => {
    const mockManager = {
      createQueryBuilder: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        setLock: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue({ pedidoId: 99 }),
        getOne: jest.fn().mockResolvedValue({ id: 10 }),
      }),
      findOneOrFail: jest.fn().mockResolvedValue({ id: 10, estado: { id: 3 } }),
      save: jest.fn(),
    };
    transactionMock.mockImplementation(async (cb) => cb(mockManager));

    await expect(
      service.update(10, { monto_cambio: 5 } as any),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.update(10, {
        comprobantes: ['https://example.com/a.png'],
      } as any),
    ).rejects.toThrow(BadRequestException);
    expect(mockManager.save).not.toHaveBeenCalled();
  });

  it('rolls back cobrarTodoPedido when a mid-way save fails (no partial payment)', async () => {
    const cuentasDb = [
      { id: 1, total: 20, estado: { id: 1 } },
      { id: 2, total: 30, estado: { id: 1 } },
      { id: 3, total: 50, estado: { id: 1 } },
    ];
    const snapshot = JSON.parse(JSON.stringify(cuentasDb));
    let saveCalls = 0;

    transactionMock.mockImplementation(async (cb) => {
      const working = JSON.parse(JSON.stringify(cuentasDb));
      const mockManager = {
        createQueryBuilder: jest.fn().mockReturnValue({
          setLock: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          orderBy: jest.fn().mockReturnThis(),
          getOne: jest.fn().mockResolvedValue({ id: 99 }),
          getMany: jest.fn().mockResolvedValue(working),
        }),
        save: jest.fn().mockImplementation(async () => {
          saveCalls += 1;
          if (saveCalls === 3) {
            throw new Error('Simulated DB failure on 3rd account');
          }
        }),
        find: jest.fn(),
      };
      const res = await cb(mockManager);
      cuentasDb.splice(0, cuentasDb.length, ...working);
      return res;
    });

    await expect(
      service.cobrarTodoPedido(99, {
        tipo_pago: 'Efectivo',
        monto_pagado: 100,
        expected_total: 100,
      }),
    ).rejects.toThrow('Simulated DB failure on 3rd account');

    expect(cuentasDb).toEqual(snapshot);
    expect(cuentasDb.every((c) => c.estado.id === 1)).toBe(true);
  });

  it('rejects cobrarTodoPedido with ConflictException if expected_total mismatches locked total', async () => {
    const mockManager = {
      createQueryBuilder: jest.fn().mockReturnValue({
        setLock: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue({ id: 99 }),
        getMany: jest
          .fn()
          .mockResolvedValue([{ id: 1, total: 45, estado: { id: 1 } }]),
      }),
      save: jest.fn(),
    };
    transactionMock.mockImplementation(async (cb) => cb(mockManager));

    await expect(
      service.cobrarTodoPedido(99, {
        tipo_pago: 'Efectivo',
        monto_pagado: 40,
        expected_total: 40,
      }),
    ).rejects.toThrow(ConflictException);
    expect(mockManager.save).not.toHaveBeenCalled();
  });

  it('rejects creating a cuenta on an already closed pedido', async () => {
    const mockManager = {
      createQueryBuilder: jest.fn().mockReturnValue({
        setLock: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue({ id: 5 }),
      }),
      findOne: jest.fn().mockResolvedValue({ id: 5, estado: { id: 3 } }),
      save: jest.fn(),
    };
    transactionMock.mockImplementation(async (cb) => cb(mockManager));

    await expect(
      service.create({ id_pedido: 5, nombre_cliente: 'Cliente Tardio' }),
    ).rejects.toThrow(BadRequestException);
    expect(mockManager.save).not.toHaveBeenCalled();
  });

  it('keeps previous QR intact and does not delete it if uploading the new QR fails', async () => {
    cloudinaryMock.uploadImage
      .mockResolvedValueOnce('https://cdn.example/qr-v1.png')
      .mockRejectedValueOnce(new Error('Cloudinary upload failed'));

    const fakeFile = { buffer: Buffer.from('img') } as Express.Multer.File;
    await service.uploadQRToCloudinary(fakeFile);
    cloudinaryMock.deleteImage.mockClear();

    await expect(service.uploadQRToCloudinary(fakeFile)).rejects.toThrow(
      'Cloudinary upload failed',
    );
    expect(cloudinaryMock.deleteImage).not.toHaveBeenCalled();
  });

  it('computes net cash, total received, and change server-side on individual Mixto payment', async () => {
    const cuentaEntity: any = { id: 10, total: 100, estado: { id: 1 } };
    const mockManager = {
      createQueryBuilder: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        setLock: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue({ pedidoId: 99 }),
        getOne: jest.fn().mockResolvedValue({ id: 10 }),
      }),
      findOneOrFail: jest.fn().mockResolvedValue(cuentaEntity),
      save: jest.fn().mockImplementation(async (c) => c),
      findOne: jest.fn().mockResolvedValue(cuentaEntity),
      query: jest.fn().mockResolvedValue([]),
    };
    transactionMock.mockImplementation(async (cb) => cb(mockManager));

    await service.update(10, {
      id_estado: 3,
      tipo_pago: 'Mixto',
      monto_efectivo: 100,
      monto_qr: 50,
      monto_pagado: 1,
      monto_cambio: 999,
    });

    expect(cuentaEntity.monto_qr).toBe(50);
    expect(cuentaEntity.monto_efectivo).toBe(50);
    expect(cuentaEntity.monto_pagado).toBe(150);
    expect(cuentaEntity.monto_cambio).toBe(50);
  });

  it('cascades soft-delete to DetallePedido inside the same transaction when removing an unpaid cuenta', async () => {
    const mockManager = {
      createQueryBuilder: jest.fn().mockReturnValue({
        setLock: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue({ id: 12 }),
      }),
      findOneOrFail: jest
        .fn()
        .mockResolvedValue({ id: 12, estado: { id: 1 }, D_E_L_E_T_E_D: false }),
      update: jest.fn().mockResolvedValue({ affected: 2 }),
      save: jest.fn().mockResolvedValue({ id: 12, D_E_L_E_T_E_D: true }),
    };
    transactionMock.mockImplementation(async (cb) => cb(mockManager));

    await service.remove(12);
    expect(mockManager.update).toHaveBeenCalledTimes(1);
    expect(mockManager.save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 12, D_E_L_E_T_E_D: true }),
    );
  });
});
