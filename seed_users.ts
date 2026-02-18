
import { PrismaClient } from '@prisma/client';
import 'dotenv/config';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Sembrando usuarios de prueba (Cordinador y Tutor)...');
    // 2. Agregar nuevos tutores
    const newTutors = [
        {
            cedula: '1727890802',
            nombres: 'Milton',
            apellidos: 'Palacios Morocho',
            correoInstitucional: 'mipalaciosmo@uide.edu.ec',
            password: 'tutorM123'
        },
        {
            cedula: '1727890803',
            nombres: 'Wilson',
            apellidos: 'Valverde Jadan',
            correoInstitucional: 'wivalverdeja@uide.edu.ec',
            password: 'tutorW123'
        },
        {
            cedula: '1727890804',
            nombres: 'Charlie',
            apellidos: 'Cardenas Toledo',
            correoInstitucional: 'chcardenasto@uide.edu.ec',
            password: 'tutorC123'
        }
    ];

    for (const data of newTutors) {
        const { password, ...userData } = data;
        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await prisma.usuario.upsert({
            where: { correoInstitucional: userData.correoInstitucional },
            update: { ...userData, rol: 'TUTOR' },
            create: { ...userData, rol: 'TUTOR' },
        });

        await prisma.auth.upsert({
            where: { username: userData.correoInstitucional },
            update: { password: hashedPassword },
            create: {
                username: userData.correoInstitucional,
                password: hashedPassword,
                usuarioId: user.id,
            },
        });

        // Crear perfil básico si no existe
        await prisma.tutorPerfil.upsert({
            where: { usuarioId: user.id },
            update: {},
            create: {
                usuarioId: user.id,
                titulo: 'Tutor Académico',
                departamento: 'Docencia'
            }
        });

        console.log(`✅ Tutor creado: ${userData.correoInstitucional} - Password: ${password}`);
    }

}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
