import { login, forgotPassword } from '../../controllers/auth.controller.js'; // Import with .js for ESM compatibility
import { FastifyInstance } from 'fastify';

export default async function (fastify: FastifyInstance, opts: any) {
    fastify.post('/login', {
        schema: {
            description: 'Login de usuario',
            tags: ['Auth'],
            body: {
                type: 'object',
                required: ['correo', 'clave'],
                properties: {
                    correo: { type: 'string', format: 'email' },
                    clave: { type: 'string' }
                }
            },
            response: {
                200: {
                    description: 'Login exitoso',
                    type: 'object',
                    properties: {
                        token: { type: 'string' },
                        usuario: {
                            type: 'object',
                            properties: {
                                id: { type: 'integer' },
                                nombres: { type: 'string' },
                                apellidos: { type: 'string' },
                                correoInstitucional: { type: 'string' },
                                rol: { type: 'string' },
                                roles: { type: 'array', items: { type: 'string' } },
                                designacion: { type: 'string', nullable: true },
                                perfil: { type: 'object', additionalProperties: true, nullable: true }
                            }
                        }
                    }
                }
            }
        }
    }, login);

    fastify.post('/forgot-password', {
        schema: {
            description: 'Recuperar contraseña enviando una nueva aleatoria al correo',
            tags: ['Auth'],
            body: {
                type: 'object',
                required: ['correo'],
                properties: {
                    correo: { type: 'string', format: 'email' }
                }
            }
        }
    }, forgotPassword);
}
