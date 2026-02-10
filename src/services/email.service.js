import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../.env') });

const transporter = nodemailer.createTransport({
    host: 'smtp.office365.com',
    port: 587,
    secure: false,
    auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_PASS
    },
    tls: {
        ciphers: 'SSLv3',
        rejectUnauthorized: false
    }
});

/**
 * Envía un correo electrónico de forma genérica
 * @param {string} to - Destinatario
 * @param {string} subject - Asunto
 * @param {string} text - Cuerpo del mensaje (texto plano)
 * @returns {Promise<Object>} Resultado del envío
 */
export const sendEmail = async (to, subject, text) => {
    try {
        const mailOptions = {
            from: `"Sistema de Titulación UIDE" <${process.env.GMAIL_USER}>`,
            to: to,
            subject: subject,
            text: text
        };

        const info = await transporter.sendMail(mailOptions);
        console.log(`📧 Correo enviado a ${to}: ${info.messageId}`);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error('❌ Error enviando correo:', error);
        return { success: false, message: error.message };
    }
};
