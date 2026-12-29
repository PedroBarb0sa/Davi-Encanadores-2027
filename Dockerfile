# Davi Encanadores — imagem pra Fly.io ou qualquer hospedagem com Docker.
# Dados persistentes (banco + fotos) ficam em /data — monte um volume lá.
FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY . .
ENV NODE_ENV=production
ENV DB_FILE=/data/db.json
ENV UPLOADS_DIR=/data/uploads
EXPOSE 3000
CMD ["npm", "start"]
