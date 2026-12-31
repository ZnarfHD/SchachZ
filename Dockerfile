FROM node:22-bookworm-slim

# Native build tools for better-sqlite3
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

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
