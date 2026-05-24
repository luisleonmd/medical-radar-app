#!/bin/bash

# Script de arranque rápido para MedRadar

# Colores para salida en consola
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}==================================================${NC}"
echo -e "${GREEN}📡 Iniciando MedRadar - Actualización Médica Diaria${NC}"
echo -e "${BLUE}==================================================${NC}"

# Verificar si node y npm están instalados
if ! command -v node &> /dev/null
then
    echo -e "${RED}Error: Node.js no está instalado en tu sistema.${NC}"
    echo "Por favor instálalo desde: https://nodejs.org/"
    exit 1
fi

# Instalar dependencias si no existe node_modules
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}Instalando dependencias de MedRadar (esto puede tomar un momento)...${NC}"
    npm install
    if [ $? -ne 0 ]; then
        echo -e "${RED}Error al instalar las dependencias con npm.${NC}"
        exit 1
    fi
    echo -e "${GREEN}Dependencias instaladas con éxito.${NC}"
fi

# Arrancar el servidor en modo desarrollo
echo -e "${GREEN}Arrancando servidor de desarrollo...${NC}"
echo -e "${YELLOW}La aplicación se abrirá automáticamente en: http://localhost:3000${NC}"
echo -e "${BLUE}Presiona CTRL+C para detener el servidor.${NC}"

npm run dev
