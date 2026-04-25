# ── Stage 1: Development (hot-reload) ─────────
FROM node:20-alpine AS development
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
EXPOSE 3000
ENV CHOKIDAR_USEPOLLING=true
CMD ["npm", "start"]

# ── Stage 2: Production build ─────────────────
FROM node:20-alpine AS build
WORKDIR /app

# Copy manifests first → npm ci layer is cached
COPY package*.json ./
RUN npm ci

# Pass API URL at build time — React bakes it into the JS bundle
ARG REACT_APP_API_URL=http://localhost/api
ENV REACT_APP_API_URL=$REACT_APP_API_URL

# Disable source maps → smaller bundle, faster build, less memory
ENV GENERATE_SOURCEMAP=false

# Disable CI-mode ESLint failures (warnings won't break the build)
ENV CI=false

COPY . .
RUN npm run build

# ── Stage 3: Production image (Nginx serving static files) ──
FROM nginx:alpine AS production
# Remove default nginx config
RUN rm /etc/nginx/conf.d/default.conf
# Copy built React app
COPY --from=build /app/build /usr/share/nginx/html
# Copy our SPA routing config
COPY nginx-spa.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
