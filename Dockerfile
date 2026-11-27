FROM node:24-slim

WORKDIR /app

COPY shared ./shared
COPY server/package*.json ./server/
RUN npm --prefix server install

COPY mobile/package*.json ./mobile/
RUN npm --prefix mobile install --legacy-peer-deps

COPY server ./server
COPY mobile ./mobile

RUN npm --prefix server run build
RUN npx --prefix mobile expo export --platform web

EXPOSE 3000

CMD ["npm", "--prefix", "server", "start"]
