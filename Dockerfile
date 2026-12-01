FROM node:22-alpine
RUN apk add --no-cache postgresql18-client
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server.mjs public-site.mjs gym-operations.mjs gym-export.mjs init-db.mjs reset-once.mjs sheets-backup.mjs sheets-readable.mjs schema.sql ./
COPY migrations ./migrations
COPY public ./public
USER node
EXPOSE 3000
CMD ["node","server.mjs"]
