import bcrypt from 'bcrypt';
import { FastifyReply, FastifyRequest } from 'fastify';
import { sendResetPasswordEmail } from '../services/email.service.js';

export const login = async (request: FastifyRequest, reply: FastifyReply) => {
    const { correo, clave } = request.body as any;

    // Trim credentials to avoid whitespace issues
    const safeCorreo = correo?.trim();
    const safeClave = clave?.trim();


    const prisma = request.server.prisma;

    try {
        // 1. Buscar credenciales en Auth
        const auth = await prisma.auth.findUnique({
            where: { username: safeCorreo },
            include: {
                usuario: {
                    include: { estudiantePerfil: true }
                }
            }
        });

        if (!auth || !auth.usuario) {
            return reply.code(401).send({ message: 'Credenciales inválidas' });
        }


        const usuario = auth.usuario as any;

        // 2. Verificar password
        const valid = await bcrypt.compare(safeClave, auth.password);
        if (!valid) {
            return reply.code(401).send({ message: 'Credenciales inválidas' });
        }

        // Manejar múltiples roles
        let userRoles = [usuario.rol];
        if (usuario.roles && Array.isArray(usuario.roles)) {
            userRoles = Array.from(new Set([usuario.rol, ...usuario.roles]));
        }

        // 3. Generar token
        const token = request.server.jwt.sign({
            id: usuario.id,
            rol: usuario.rol,
            roles: userRoles,
            nombre: `${usuario.nombres} ${usuario.apellidos}`
        });

        const responsePayload = {
            token,
            usuario: {
                id: usuario.id,
                nombres: usuario.nombres,
                apellidos: usuario.apellidos,
                correoInstitucional: usuario.correoInstitucional,
                rol: usuario.rol, // Mantener para compatibilidad
                roles: userRoles, // Lista completa
                designacion: (usuario as any).designacion,
                perfil: usuario.estudiantePerfil
            }
        };

        return responsePayload;

    } catch (error: any) {
        request.log.error(error);
        return reply.code(500).send({
            message: 'Error interno del servidor',
            ...(process.env.NODE_ENV === 'development' && { details: error.message, stack: error.stack })
        });
    }
};

// Helper para generar contraseña aleatoria
function generateRandomPassword(length = 10) {
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%";
    let password = "";
    for (let i = 0, n = charset.length; i < length; ++i) {
        password += charset.charAt(Math.floor(Math.random() * n));
    }
    return password;
}

export const forgotPassword = async (request: FastifyRequest, reply: FastifyReply) => {
    const { correo } = request.body as any;
    const prisma = request.server.prisma;

    if (!correo) {
        return reply.code(400).send({ message: 'El correo es requerido' });
    }

    try {
        // 1. Buscar usuario por correo institucional
        const usuario = await prisma.usuario.findUnique({
            where: { correoInstitucional: correo.trim() },
            include: { auth: true }
        });

        if (!usuario || !usuario.auth) {
            // Por seguridad, a veces se prefiere decir "Si el correo existe, se envió..."
            // pero en sistemas internos suele ser mejor ser claro.
            return reply.code(404).send({ message: 'No se encontró un usuario con ese correo institucional' });
        }

        // 2. Generar nueva contraseña aleatoria
        const rawPassword = generateRandomPassword();
        const hashedPassword = await bcrypt.hash(rawPassword, 10);

        // 3. Actualizar en la base de datos
        await prisma.auth.update({
            where: { id: usuario.auth.id },
            data: { password: hashedPassword }
        });

        // 4. Enviar correo (sin esperar a que bloquee para responder rápido al cliente)
        sendResetPasswordEmail(usuario.correoInstitucional, `${usuario.nombres} ${usuario.apellidos}`, rawPassword).catch((err: any) => {
            request.log.error(`Error enviando correo de reset a ${correo}: ${err.message}`);
        });

        return reply.code(200).send({ message: 'Se ha generado una nueva contraseña y se ha enviado a su correo institucional.' });

    } catch (error: any) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Error al procesar la solicitud de recuperación' });
    }
};
