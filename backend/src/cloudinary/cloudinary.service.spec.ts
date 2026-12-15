import { ConfigService } from '@nestjs/config';
import { CloudinaryService } from './cloudinary.service';
import { v2 as cloudinary } from 'cloudinary';

describe('CloudinaryService', () => {
  let service: CloudinaryService;

  beforeEach(() => {
    const configService = {
      get: jest.fn().mockReturnValue('test'),
    } as unknown as ConfigService;
    service = new CloudinaryService(configService);
  });

  afterEach(() => jest.restoreAllMocks());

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
