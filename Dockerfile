FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json ./
RUN npm install

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

# Mount /app/data as a persistent volume so schachwerk.db survives every update
VOLUME ["/app/data"]

CMD ["node", "server.ts"]
