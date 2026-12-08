FROM node:22-slim
WORKDIR /app
COPY package.json ./
COPY server ./server
COPY web/dist ./web/dist
COPY materiais ./materiais
ENV PORT=3000 DB_PATH=/data/operar-alerta.db COOKIE_SECURE=true NODE_ENV=production
VOLUME /data
EXPOSE 3000
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.mjs"]
