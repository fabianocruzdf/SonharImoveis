FROM node:22-alpine AS build

WORKDIR /app

ENV NODE_OPTIONS=--experimental-sqlite

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-alpine

RUN apk add --no-cache curl

WORKDIR /app

ENV NODE_ENV=production \
    DATA_DIR=/data \
    PORT=80 \
    NODE_OPTIONS=--experimental-sqlite

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server ./server
COPY public/assets/brand ./public/assets/brand
COPY src/data/imoveis.json ./src/data/imoveis.json
COPY --from=build /app/dist ./dist

EXPOSE 80

CMD ["node", "server/index.js"]
