FROM node:18-alpine

WORKDIR /app

COPY dist/ ./

RUN npm ci --omit=dev

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "server.js"]
