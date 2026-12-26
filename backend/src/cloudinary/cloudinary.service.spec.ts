import { ConfigService } from '@nestjs/config';
import { CloudinaryService } from './cloudinary.service';
import { v2 as cloudinary } from 'cloudinary';

describe('CloudinaryService', () => {
  let service: CloudinaryService;

  beforeEach(() => {
    const configService = {
      get: jest.fn((key: string) =>
        key === 'CLOUDINARY_QR_FOLDER' ? undefined : 'test',
      ),
    } as unknown as ConfigService;
    service = new CloudinaryService(configService);
  });

  afterEach(() => jest.restoreAllMocks());

  it('uses the production QR folder by default when searching', async () => {
    const execute = jest.fn().mockResolvedValue({ resources: [] });
    const expression = jest
      .spyOn(cloudinary.search, 'expression')
      .mockReturnValue({
        sort_by: jest.fn().mockReturnThis(),
        max_results: jest.fn().mockReturnThis(),
        execute,
      } as any);

    expect(service.getQrFolder()).toBe('cafeteria_qr');
    await expect(service.getLatestQRUrl()).resolves.toBeNull();
    expect(expression).toHaveBeenCalledWith('folder:cafeteria_qr');
  });

  it.each(['', '   '])('defaults an empty QR folder setting %j', (folder) => {
    const configService = {
      get: jest.fn((key: string) =>
        key === 'CLOUDINARY_QR_FOLDER' ? folder : 'test',
      ),
    } as unknown as ConfigService;
    expect(new CloudinaryService(configService).getQrFolder()).toBe(
      'cafeteria_qr',
    );
  });

  it('uses a custom QR folder for searching and preserves QR proportions on upload', async () => {
    const configService = {
      get: jest.fn((key: string) =>
        key === 'CLOUDINARY_QR_FOLDER' ? 'cafeteria_qr_dev' : 'test',
      ),
    } as unknown as ConfigService;
    service = new CloudinaryService(configService);
    const expression = jest
      .spyOn(cloudinary.search, 'expression')
      .mockReturnValue({
        sort_by: jest.fn().mockReturnThis(),
        max_results: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ resources: [] }),
      } as any);
    const upload = jest
      .spyOn(cloudinary.uploader, 'upload_stream')
      .mockImplementation(
        ((
          _options: unknown,
          callback: (error: null, result: unknown) => void,
        ) =>
          ({
            end: () => callback(null, { public_id: 'cafeteria_qr_dev/qr' }),
          }) as any) as any,
      );
    jest.spyOn(cloudinary, 'url').mockReturnValue('https://example.com/qr');

    expect(service.getQrFolder()).toBe('cafeteria_qr_dev');
    await expect(service.getLatestQRUrl()).resolves.toBeNull();
    expect(expression).toHaveBeenCalledWith('folder:cafeteria_qr_dev');
    await expect(
      service.uploadImage(Buffer.from('qr'), 'cafeteria_qr_dev'),
    ).resolves.toBe('https://example.com/qr');
    expect(upload).toHaveBeenCalledWith(
      expect.objectContaining({
        folder: 'cafeteria_qr_dev',
        transformation: [{ width: 800, height: 800, crop: 'limit' }],
      }),
      expect.any(Function),
    );
  });

  it.each([
    'bad folder',
    'bad"folder',
    'foo OR bar',
    '/folder',
    'folder//child',
  ])('rejects unsafe QR folder configuration %s at startup', (folder) => {
    const configService = {
      get: jest.fn((key: string) =>
        key === 'CLOUDINARY_QR_FOLDER' ? folder : 'test',
      ),
    } as unknown as ConfigService;
    expect(() => new CloudinaryService(configService)).toThrow(
      'Invalid CLOUDINARY_QR_FOLDER',
    );
  });

  it('distinguishes confirmed empty QR searches from operational failures', async () => {
    const execute = jest
      .fn()
      .mockResolvedValueOnce({ resources: [] })
      .mockRejectedValueOnce(new Error('Network failure'))
      .mockResolvedValueOnce({});
    jest.spyOn(cloudinary.search, 'expression').mockReturnValue({
      sort_by: jest.fn().mockReturnThis(),
      max_results: jest.fn().mockReturnThis(),
      execute,
    } as any);
    await expect(service.getLatestQRUrl()).resolves.toBeNull();
    await expect(service.getLatestQRUrl()).rejects.toThrow('Network failure');
    await expect(service.getLatestQRUrl()).rejects.toThrow(
      'Invalid Cloudinary QR search response',
    );
  });

  it('extracts public_id cleanly from transformed Cloudinary URLs', () => {
    expect(
      service.extractPublicId(
        'https://res.cloudinary.com/dljj3x2yj/image/upload/f_auto,q_auto/v1/cafeteria_menu/example?_a=BAMAPqiu0',
      ),
    ).toBe('cafeteria_menu/example');

    expect(
      service.extractPublicId(
        'https://res.cloudinary.com/demo/image/upload/v123456/cafeteria_menu/abc123.jpg',
      ),
    ).toBe('cafeteria_menu/abc123');

    expect(
      service.extractPublicId(
        'https://res.cloudinary.com/demo/image/upload/c_fill,w_400/f_auto,q_auto/v1/cafeteria_qr/qr_pago.png',
      ),
    ).toBe('cafeteria_qr/qr_pago');
  });
});
