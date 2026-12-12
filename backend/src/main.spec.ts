import { NestFactory } from '@nestjs/core';
import express from 'express';
import request from 'supertest';

jest.mock('./app.module', () => ({ AppModule: class {} }));

describe('Bootstrap security headers', () => {
  it('allows cross-origin image requests on QR redirects', async () => {
    const server = express();
    const app = {
      use: server.use.bind(server),
      enableCors: jest.fn(),
      useGlobalPipes: jest.fn(),
      listen: jest.fn().mockResolvedValue(undefined),
    };
    const create = jest
      .spyOn(NestFactory, 'create')
      .mockResolvedValue(app as never);

    try {
      jest.requireActual('./main');
      await Promise.resolve();
      server.get('/cuenta/qr', (_req, res) => {
        res.redirect('https://res.cloudinary.com/example/qr.png');
      });

      await request(server)
        .get('/cuenta/qr?t=123')
        .set('Origin', 'https://sistema-de-cafeteria-backend.pages.dev')
        .expect(302)
        .expect('Cross-Origin-Resource-Policy', 'cross-origin')
        .expect('X-Content-Type-Options', 'nosniff');
    } finally {
      create.mockRestore();
    }
  });
});
