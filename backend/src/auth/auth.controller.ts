import { Controller, Post, Body, UnauthorizedException, Get, Request, Res, UseGuards } from '@nestjs/common';
import type { CookieOptions, Response } from 'express';
import { randomBytes } from 'crypto';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Public } from './public.decorator';
import { LoginDto } from './dto/login.dto';
import { Throttle } from '@nestjs/throttler';

const TOKEN_MAX_AGE_MS = 8 * 60 * 60 * 1000;

function getCookieOptions(httpOnly: boolean): CookieOptions {
    const isProd = process.env.NODE_ENV === 'production';
    return {
        httpOnly,
        secure: isProd,
        sameSite: isProd ? 'none' : 'lax',
        path: '/',
        maxAge: TOKEN_MAX_AGE_MS,
    };
}

@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) { }

    @Post('login')
    @Public()
    @Throttle({ default: { limit: 10, ttl: 60000 } })
    async login(@Body() loginDto: LoginDto, @Res({ passthrough: true }) res: Response) {
        const user = await this.authService.validateUser(loginDto.username, loginDto.password);
        if (!user) {
            throw new UnauthorizedException('Credenciales inválidas');
        }
        const result = await this.authService.login(user);
        const csrfToken = randomBytes(32).toString('hex');

        res.cookie('cafeteria_token', result.access_token, getCookieOptions(true));
        res.cookie('cafeteria_csrf', csrfToken, getCookieOptions(false));

        return {
            usuario: result.usuario,
            csrf_token: csrfToken,
        };
    }

    @Post('logout')
    @Public()
    logout(@Res({ passthrough: true }) res: Response) {
        const clearOpts = getCookieOptions(true);
        delete clearOpts.maxAge;
        res.clearCookie('cafeteria_token', clearOpts);
        res.clearCookie('cafeteria_csrf', { ...clearOpts, httpOnly: false });
        return { message: 'Sesión cerrada' };
    }

    @UseGuards(JwtAuthGuard)
    @Get('profile')
    getProfile(@Request() req, @Res({ passthrough: true }) res: Response) {
        let csrfToken = req.cookies?.cafeteria_csrf;
        if (!csrfToken) {
            csrfToken = randomBytes(32).toString('hex');
            res.cookie('cafeteria_csrf', csrfToken, getCookieOptions(false));
        }
        return {
            ...req.user,
            csrf_token: csrfToken,
        };
    }
}
