# Stage 1: Build
FROM node:20-alpine AS builder

WORKDIR /app

# Instalar dependencias necesarias para node-gyp y prisma
RUN apk add --no-cache python3 make g++ 

COPY package.json package-lock.json* ./
COPY prisma ./prisma/

# Instalar todas las dependencias (incluyendo dev)
RUN npm install

# Generar cliente de Prisma
RUN npx prisma generate

COPY . .

# Compilar TypeScript
RUN npm run build

# Stage 2: Production
FROM node:20-bullseye


WORKDIR /app

# Solo dependencias de producción e instalar tsx para mantenimiento
COPY package.json package-lock.json* ./
RUN npm install --omit=dev && npm install -g tsx

# Copiar archivos generados y compilados
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client
# Instalar cliente de mysql para ejecutar seeds SQL y utilidades
RUN apt-get update && apt-get install -y default-mysql-client && rm -rf /var/lib/apt/lists/*

# Copiar archivos de seed, configuración y datos para depuración
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/*.ts ./

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000
RUN mkdir -p /app/dist/uploads

# Comando para iniciar la aplicación (usando el dist compilado)
CMD ["npm", "start"]
