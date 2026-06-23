# Build stage
FROM node:20-alpine AS builder

WORKDIR /usr/src/app

COPY package*.json ./
RUN npm ci

COPY . .

# Set environment variables for build
ENV NEXT_PUBLIC_API_URL=http://localhost:5001/api
ENV NEXT_PUBLIC_WS_URL=ws://localhost:5001

RUN npm run build

# Production runtime stage
FROM node:20-alpine

WORKDIR /usr/src/app

COPY package*.json ./
RUN npm ci --only=production

COPY --from=builder /usr/src/app/.next ./.next
COPY --from=builder /usr/src/app/public ./public
COPY --from=builder /usr/src/app/package.json ./package.json

EXPOSE 3002

ENV NODE_ENV=production
ENV PORT=3002

CMD ["npm", "run", "start"]
