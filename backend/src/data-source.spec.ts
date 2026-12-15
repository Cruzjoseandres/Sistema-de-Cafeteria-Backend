describe('migration TLS configuration', () => {
  const originalEnv = process.env;
  afterEach(() => {
    process.env = originalEnv;
    jest.resetModules();
  });

  it('verifies the server certificate in production', () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: 'production',
      DB_SSL: 'true',
      DB_SSL_REJECT_UNAUTHORIZED: 'true',
    };
    delete process.env.DB_SSL_CA;
    jest.isolateModules(() => {
      const source = jest.requireActual('./data-source').default;
      expect(source.options.ssl).toEqual({ rejectUnauthorized: true });
    });
  });

  it('uses an optional multiline CA while retaining verification', () => {
    process.env = {
      ...originalEnv,
      DB_SSL: 'true',
      DB_SSL_CA: 'certificate\\nchain',
    };
    jest.isolateModules(() => {
      const source = jest.requireActual('./data-source').default;
      expect(source.options.ssl).toEqual({
        rejectUnauthorized: true,
        ca: 'certificate\nchain',
      });
    });
  });
});
