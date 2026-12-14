import { PassThrough } from 'stream';
import { PedidoService } from './pedido.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { Cuenta } from '../cuenta/entities/cuenta.entity';
import { DetallePedido } from '../detalle-pedido/entities/detalle-pedido.entity';
import { DataSource, Repository } from 'typeorm';
import { Pedido } from './entities/pedido.entity';
import { Mesa } from '../mesa/entities/mesa.entity';

jest.mock('pdfmake/js/Printer', () => ({ default: jest.fn() }));

describe('Pedido WhatsApp PDF', () => {
  it('loads cuenta relations, groups products per cuenta and uploads the PDF', async () => {
    const buffer = Buffer.from('%PDF-test');
    const createPdfKitDocument = jest.fn().mockImplementation(() => {
      const stream = new PassThrough();
      const end = stream.end.bind(stream);
      stream.end = jest.fn(() => end(buffer));
      return stream;
    });
    jest
      .requireMock<{ default: jest.Mock }>('pdfmake/js/Printer')
      .default.mockImplementation(() => ({ createPdfKitDocument }));
    const cuentas = [
      { id: 1, nombre_cliente: 'Ana' },
      { id: 2, nombre_cliente: 'Luis' },
    ];
    const detalles = [
      {
        cuenta: { id: 2 },
        producto: { nombre: 'Tea' },
        cantidad: 1,
        subtotal: 7,
      },
      {
        cuenta: { id: 1 },
        producto: { nombre: 'Coffee' },
        cantidad: 2,
        subtotal: 20,
      },
      {
        cuenta: { id: 1 },
        producto: { nombre: 'Cake' },
        cantidad: 1,
        subtotal: 12,
      },
      { producto: { nombre: 'Orphan' }, cantidad: 1, subtotal: 99 },
    ];
    const findDetalles = jest
      .fn()
      .mockImplementation((options: { relations: string[] }) =>
        Promise.resolve(
          detalles.map((detalle) => ({
            ...detalle,
            cuenta: options.relations.includes('cuenta')
              ? detalle.cuenta
              : undefined,
          })),
        ),
      );
    const uploadPdf = jest
      .fn()
      .mockResolvedValue('https://example.com/pedido.pdf');
    const service = new PedidoService(
      {} as Repository<Pedido>,
      {
        find: jest.fn().mockResolvedValue(cuentas),
      } as unknown as Repository<Cuenta>,
      { find: findDetalles } as unknown as Repository<DetallePedido>,
      {} as Repository<Mesa>,
      { uploadPdf } as unknown as CloudinaryService,
      {} as DataSource,
    );
    jest.spyOn(service, 'findOne').mockResolvedValue({ id: 42 } as Pedido);

    await expect(service.generateWhatsAppPdf(42)).resolves.toBe(
      'https://example.com/pedido.pdf',
    );

    expect(findDetalles).toHaveBeenCalledWith(
      expect.objectContaining({ relations: ['producto', 'cuenta'] }),
    );
    const definition = createPdfKitDocument.mock.calls[0][0] as {
      content: Array<{
        table?: { body: Array<Array<{ text?: string }>> };
        text?: string;
      }>;
    };
    const rows = definition.content.find((item) => item.table)?.table?.body;
    expect(rows?.map((row) => row.map((cell) => cell.text))).toEqual([
      ['Cant.', 'Producto', 'Subtotal'],
      ['Cuenta: Ana', undefined, undefined],
      ['2', 'Coffee', 'Bs. 20.00'],
      ['1', 'Cake', 'Bs. 12.00'],
      ['Subtotal Ana', undefined, 'Bs. 32.00'],
      ['Cuenta: Luis', undefined, undefined],
      ['1', 'Tea', 'Bs. 7.00'],
      ['Subtotal Luis', undefined, 'Bs. 7.00'],
    ]);
    expect(definition.content).toContainEqual(
      expect.objectContaining({ text: 'Total a Pagar: Bs. 39.00' }),
    );
    expect(uploadPdf).toHaveBeenCalledWith(
      buffer,
      expect.stringMatching(/^pedido_42_/),
    );
  });
});
