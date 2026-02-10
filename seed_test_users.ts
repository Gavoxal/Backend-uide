
import { PrismaClient } from '@prisma/client';
import 'dotenv/config';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Sembrando usuarios de prueba (Director y Tutor)...');

    const passwordHash = await bcrypt.hash('password123', 10);

    // 1. crear director
    const directorData = {
        cedula: '1720000001',
        nombres: 'Lorena ',
        apellidos: 'Conde',
        correoInstitucional: 'ferchoc1423@gmail.com',
        rol: 'DIRECTOR' as const,
    };

    const passwordAuth = await bcrypt.hash('director123', 10);

    const directorUser = await prisma.usuario.upsert({
        where: { correoInstitucional: directorData.correoInstitucional },
        update: directorData,
        create: directorData,
    });

    await prisma.auth.upsert({
        where: { username: directorData.correoInstitucional },
        update: { password: passwordAuth },
        create: {
            username: directorData.correoInstitucional,
            password: passwordAuth,
            usuarioId: directorUser.id,
        },
    });

    // 2. Crear Tutor
    const tutorData = {
        cedula: '1720000002',
        nombres: 'Charlie',
        apellidos: 'Cardenas',
        correoInstitucional: 'gavo3212@gmail.com',
        rol: 'TUTOR' as const,
    };

    const passwordTutor = await bcrypt.hash('tutor123', 10);

    const tutorUser = await prisma.usuario.upsert({
        where: { correoInstitucional: tutorData.correoInstitucional },
        update: tutorData,
        create: tutorData,
    });

    await prisma.auth.upsert({
        where: { username: tutorData.correoInstitucional },
        update: { password: passwordTutor },
        create: {
            username: tutorData.correoInstitucional,
            password: passwordTutor,
            usuarioId: tutorUser.id,
        },
    });

    // Perfil del Tutor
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

    console.log('✅ Usuarios creados: ferchoc1423@gmail.com/director123, gavo3212@gmail.com/tutor123');

}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
