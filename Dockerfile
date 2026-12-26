# Build the frontend
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_BB_ONLINE_URL=https://play.buggerbridge.com/
RUN npm run build

# Production — Express serves the API + static files
FROM node:20-alpine AS production
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js ./
COPY src/engine/scoring.js src/engine/roundCorrection.js ./src/engine/
COPY --from=build /app/dist ./dist
EXPOSE 3000
CMD ["node", "server.js"]
