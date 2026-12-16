FROM node:24-slim

WORKDIR /app

RUN apt-get update -y \
  && apt-get install -y openssl \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY . .

# Dummy URL so prisma generate can load the config during build; real value comes from compose at runtime.
ARG DATABASE_URL=postgresql://sleepypos:sleepypos@db:5432/sleepypos?schema=public
RUN DATABASE_URL=$DATABASE_URL npx prisma generate
RUN npm run build

# Prepare upload dirs; empty named volume will inherit this ownership on first mount.
RUN mkdir -p /app/uploads/products /app/uploads/payments \
  && chown -R node:node /app

USER node

EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/main"]
