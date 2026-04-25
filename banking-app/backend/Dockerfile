# ── Stage 1: Install production dependencies ──
FROM node:20-alpine AS deps
WORKDIR /app
# Copy manifests → npm ci layer cached unless package.json changes
COPY package*.json ./
RUN npm ci --omit=dev

# ── Stage 2: Production image ─────────────────
FROM node:20-alpine AS production

# Install dumb-init (tiny PID-1 that forwards signals properly)
RUN apk add --no-cache dumb-init

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs \
 && adduser  -S nodeapp -u 1001 -G nodejs

WORKDIR /app

# Copy only prod node_modules from stage 1 (devDeps never included)
COPY --from=deps --chown=nodeapp:nodejs /app/node_modules ./node_modules

# Copy application source
COPY --chown=nodeapp:nodejs . .

# Drop from root to nodeapp
USER nodeapp

EXPOSE 5000

# Healthcheck — Docker Compose waits for this before starting dependents
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "require('http').get('http://localhost:5000/api/health', \
    function(r){ process.exit(r.statusCode === 200 ? 0 : 1) })"

# dumb-init wraps CMD so SIGTERM is forwarded cleanly (no 10s kill wait)
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "src/server.js"]
