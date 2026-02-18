import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('Checking proposal with ID 1...');
    try {
        const proposal = await prisma.propuesta.findUnique({
            where: { id: 1 }
        });
        if (proposal) {
            console.log('Proposal found:', JSON.stringify(proposal, null, 2));
        } else {
            console.log('Proposal with ID 1 not found.');

            const totalCount = await prisma.propuesta.count();
            console.log(`Total proposals in DB: ${totalCount}`);

            const firstProposals = await prisma.propuesta.findMany({
                take: 5,
                select: { id: true, titulo: true }
            });
            console.log('First 5 proposals:', JSON.stringify(firstProposals, null, 2));
        }
    } catch (error) {
        console.error('Error checking proposal:', error);
    } finally {
        await prisma.$disconnect();
    }
}

main();
