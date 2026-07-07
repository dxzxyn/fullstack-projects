import { AuthService } from './authService';

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(() => {
    authService = new AuthService();
  });

  test('should register a new user', async () => {
    const result = await authService.register('testuser', 'password123');
    expect(result).toBe(true);
  });

  test('should login with correct credentials', async () => {
    await authService.register('testuser', 'password123');
    const token = await authService.login('testuser', 'password123');
    expect(token).toBeDefined();
    expect(typeof token).toBe('string');
  });

  test('should verify valid token', async () => {
    await authService.register('testuser', 'password123');
    const token = await authService.login('testuser', 'password123');
    const isValid = await authService.verifyToken(token);
    expect(isValid).toBe(true);
  });
});