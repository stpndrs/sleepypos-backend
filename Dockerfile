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

RUN chown -R node:node /app
USER node

EXPOSE 3000

CMD ["sh", "-c", "npx prisma generate && npx prisma migrate deploy && npm run start:dev"]
