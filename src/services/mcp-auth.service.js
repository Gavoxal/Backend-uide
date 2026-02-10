import { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import { sendEmail } from "./email.service.js";

const prisma = new PrismaClient();

/**
 * Genera un código aleatorio de 6 caracteres (A-Z, 0-9)
 * @returns {string} Código de 6 caracteres
 */
const generarCodigoAleatorio = () => {
    const caracteres = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let codigo = "";
    const bytes = crypto.randomBytes(6);

    for (let i = 0; i < 6; i++) {
        codigo += caracteres[bytes[i] % caracteres.length];
    }

    return codigo;
};

/**
 * Solicita un código de verificación para acceso MCP
 * @param {string} correoInstitucional - Email del usuario
 * @param {string} ipOrigen - IP desde donde se solicita (opcional)
 * @returns {Promise<Object>} Resultado de la operación
 */
export const solicitarCodigoMcp = async (correoInstitucional, ipOrigen = null) => {
    try {
        // 1. Validar que el correo existe en la base de datos
        const usuario = await prisma.usuario.findUnique({
            where: { correoInstitucional },
            select: { id: true, nombres: true, apellidos: true }
        });

        if (!usuario) {
            return {
                success: false,
                message: "El correo institucional no está registrado en el sistema"
            };
        }

        // 2. Invalidar códigos anteriores pendientes del mismo correo
        await prisma.codigoVerificacionMcp.updateMany({
            where: {
                correoInstitucional,
                estado: "PENDIENTE"
            },
            data: {
                estado: "EXPIRADO"
            }
        });

        // 3. Generar nuevo código
        const codigo = generarCodigoAleatorio();
        const fechaExpiracion = new Date(Date.now() + 10 * 60 * 1000); // +10 minutos

        // 4. Guardar en base de datos
        await prisma.codigoVerificacionMcp.create({
            data: {
                codigo,
                correoInstitucional,
                usuarioId: usuario.id,
                fechaExpiracion,
                ipOrigen,
                estado: "PENDIENTE"
            }
        });

        // 5. Enviar código por correo
        const subject = "Código de Verificación MCP - Sistema de Titulación UIDE";
        const text = `
Hola ${usuario.nombres} ${usuario.apellidos},

Has solicitado acceso al sistema MCP. Tu código de verificación es:

    ${codigo}

Este código es válido por 10 minutos.

Si no solicitaste este código, ignora este mensaje.

---
Sistema de Titulación UIDE
        `.trim();

        const emailResult = await sendEmail(correoInstitucional, subject, text);

        if (!emailResult.success) {
            // Si falla el envío, marcar el código como expirado
            await prisma.codigoVerificacionMcp.updateMany({
                where: { codigo },
                data: { estado: "EXPIRADO" }
            });

            return {
                success: false,
                message: "Error al enviar el correo electrónico"
            };
        }

        console.log(`✅ Código MCP enviado a ${correoInstitucional}: ${codigo}`);

        return {
            success: true,
            message: `Código de verificación enviado a ${correoInstitucional}. Válido por 10 minutos.`
        };

    } catch (error) {
        console.error("Error al solicitar código MCP:", error);
        return {
            success: false,
            message: "Error interno al generar código de verificación",
            error: error.message
        };
    }
};

/**
 * Valida un código de verificación MCP
 * @param {string} correoInstitucional - Email del usuario
 * @param {string} codigo - Código a validar
 * @returns {Promise<Object>} Resultado de la validación con datos del usuario si es exitosa
 */
export const validarCodigoMcp = async (correoInstitucional, codigo) => {
    try {
        // 1. Buscar código pendiente
        const codigoDb = await prisma.codigoVerificacionMcp.findFirst({
            where: {
                correoInstitucional,
                codigo,
                estado: "PENDIENTE"
            },
            include: {
                usuario: {
                    select: {
                        id: true,
                        cedula: true,
                        nombres: true,
                        apellidos: true,
                        correoInstitucional: true,
                        rol: true
                    }
                }
            }
        });

        if (!codigoDb) {
            // Intentar encontrar el código para incrementar intentos fallidos
            const codigoExistente = await prisma.codigoVerificacionMcp.findFirst({
                where: {
                    correoInstitucional,
                    estado: "PENDIENTE"
                },
                orderBy: {
                    fechaCreacion: "desc"
                }
            });

            if (codigoExistente) {
                const nuevosIntentos = codigoExistente.intentosFallidos + 1;

                // Si supera 3 intentos, bloquear
                if (nuevosIntentos >= 3) {
                    await prisma.codigoVerificacionMcp.update({
                        where: { id: codigoExistente.id },
                        data: {
                            estado: "BLOQUEADO",
                            intentosFallidos: nuevosIntentos
                        }
                    });

                    return {
                        success: false,
                        message: "Código bloqueado por exceso de intentos fallidos. Solicita un nuevo código."
                    };
                } else {
                    await prisma.codigoVerificacionMcp.update({
                        where: { id: codigoExistente.id },
                        data: {
                            intentosFallidos: nuevosIntentos
                        }
                    });
                }
            }

            return {
                success: false,
                message: "Código inválido o expirado"
            };
        }

        // 2. Verificar si está expirado
        if (new Date() > codigoDb.fechaExpiracion) {
            await prisma.codigoVerificacionMcp.update({
                where: { id: codigoDb.id },
                data: { estado: "EXPIRADO" }
            });

            return {
                success: false,
                message: "El código ha expirado. Solicita un nuevo código."
            };
        }

        // 3. Código válido - marcar como usado
        await prisma.codigoVerificacionMcp.update({
            where: { id: codigoDb.id },
            data: {
                estado: "USADO",
                fechaUso: new Date()
            }
        });

        console.log(`✅ Código MCP validado exitosamente para ${correoInstitucional}`);

        // 4. Retornar datos del usuario para crear sesión/token
        return {
            success: true,
            message: "Código validado exitosamente",
            usuario: codigoDb.usuario
        };

    } catch (error) {
        console.error("Error al validar código MCP:", error);
        return {
            success: false,
            message: "Error interno al validar código",
            error: error.message
        };
    }
};

/**
 * Limpia códigos antiguos (para ejecutar periódicamente)
 * Elimina códigos usados/expirados/bloqueados con más de 24 horas
 */
export const limpiarCodigosAntiguos = async () => {
    try {
        const hace24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

        const resultado = await prisma.codigoVerificacionMcp.deleteMany({
            where: {
                fechaCreacion: { lt: hace24h },
                estado: { in: ["USADO", "EXPIRADO", "BLOQUEADO"] }
            }
        });

        console.log(`🧹 Limpieza MCP: ${resultado.count} códigos antiguos eliminados`);

        return {
            success: true,
            eliminados: resultado.count
        };

    } catch (error) {
        console.error("Error al limpiar códigos antiguos:", error);
        return {
            success: false,
            error: error.message
        };
    }
};
