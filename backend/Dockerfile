# builder stage
FROM node:18-slim AS builder
WORKDIR /usr/src/app

# copy package files first for caching
COPY package*.json ./

# install all deps (dev + prod) for build
RUN npm ci

# copy source and build
COPY . .
# ensure NODE_OPTIONS is applied to the build step explicitly
RUN NODE_OPTIONS=--max-old-space-size=2048 npm run build

RUN mkdir -p dist/data && cp -R src/data/* dist/data/

# runtime stage
FROM node:18-slim AS runtime
WORKDIR /usr/src/app

# copy only built artifacts and package files
COPY --from=builder /usr/src/app/dist ./dist
COPY src/data ./data
COPY package*.json ./

# install only production deps
RUN npm ci --omit=dev

ENV NODE_ENV=production
EXPOSE 5100
CMD ["node", "dist/index.js"]

