FROM node:24-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# Levels and reminders are saved here, so it's the only writable folder.
RUN mkdir -p storage && chown node:node storage
USER node

# Run node directly (not npm) so it receives SIGTERM and saves before exiting.
CMD ["node", "app.ts"]
