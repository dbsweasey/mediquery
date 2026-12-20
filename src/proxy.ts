import { NextResponse, type NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
    const password = process.env.APP_PASSWORD;

    if (!password) {
        if (process.env.NODE_ENV === 'development') return NextResponse.next();
        return new Response('APP_PASSWORD is not set', {
            status: 500
        });
    }

    const encoded = request.headers.get('authorization')?.replace('Basic ', '') ?? '';
    const decoded = Buffer.from(encoded, 'base64').toString();
    const givenPassword = decoded.slice(decoded.indexOf(':') + 1);

    if (givenPassword === password) return NextResponse.next();

    return new Response('Password required', {
        status: 401,
        headers: { 'WWW-Authenticate': 'Basic realm="MediQuery"'},
    });
}

export const config = {
    matcher: '/((?!_next/static|_next/image|favicon.ico).*)',
};