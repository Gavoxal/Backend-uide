
import { PrismaClient } from '@prisma/client';
import 'dotenv/config';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Sembrando usuarios de prueba (Director y Tutor)...');
    // 1. crear docente de integracion
    const tutorData = {
        cedula: '1727000801',
        nombres: 'Dario',
        apellidos: 'Valarezo',
        correoInstitucional: 'davalarezole@uide.edu.ec',
        rol: 'COORDINADOR' as const,
    };
    const passwordAuth = await bcrypt.hash('cordinador123', 10);

    const tutorUser = await prisma.usuario.upsert({
        where: { correoInstitucional: tutorData.correoInstitucional },
        update: tutorData,
        create: tutorData,
    });

    await prisma.auth.upsert({
        where: { username: tutorData.correoInstitucional },
        update: { password: passwordAuth },
        create: {
            username: tutorData.correoInstitucional,
            password: passwordAuth,
            usuarioId: tutorUser.id,
        },
    });

    // 1.2. informacion del docente de integracion
    await prisma.tutorPerfil.upsert({
        where: { usuarioId: tutorUser.id },
        update: {
            titulo: 'Magíster en Software',
            especialidad: 'Ingeniería de Software',
            departamento: 'TI'
        },
        create: {
            usuarioId: tutorUser.id,
            titulo: 'Magíster en Software',
            especialidad: 'Ingeniería de Software',
            departamento: 'TI'
        }
    });

    console.log('✅ Usuarios creados: davalarezole@uide.edu.ec/docente123');

}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
